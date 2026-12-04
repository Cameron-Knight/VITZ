package com.vitz.launcher

import android.content.Context
import android.media.audiofx.DynamicsProcessing
import android.media.audiofx.Equalizer
import android.media.audiofx.Visualizer
import android.util.Log
import kotlin.math.log10
import kotlin.math.roundToInt

/**
 * System-wide sound for the Vitz launcher.
 * EQ: a 10-band DynamicsProcessing pre-EQ on the global output mix (session 0),
 * falling back to the classic Equalizer effect if the unit refuses it.
 * Analyzer: a Visualizer on session 0, cut into 24 log-spaced bars.
 */
object AudioFx {
    private const val TAG = "VitzFx"
    val CENTERS = floatArrayOf(31f, 63f, 125f, 250f, 500f, 1000f, 2000f, 4000f, 8000f, 16000f)
    private val CUTOFFS = floatArrayOf(44f, 88f, 177f, 354f, 707f, 1414f, 2828f, 5657f, 11314f, 20000f)

    var mode = "NONE"; private set
    var onSpectrum: ((String) -> Unit)? = null

    private var dp: DynamicsProcessing? = null
    private var eq: Equalizer? = null
    private var viz: Visualizer? = null
    private var last = FloatArray(10)
    private var lastSent = 0L

    fun init(ctx: Context) {
        if (dp != null || eq != null) return
        try {
            val cfg = DynamicsProcessing.Config.Builder(
                DynamicsProcessing.VARIANT_FAVOR_FREQUENCY_RESOLUTION,
                2, true, 10, false, 0, false, 0, true
            ).setPreferredFrameDuration(10f).build()
            dp = DynamicsProcessing(Int.MAX_VALUE, 0, cfg).also { it.enabled = true }
            mode = "DSP 10 BAND"
            Diag.log("eq_attached", "engine" to "DynamicsProcessing", "bands" to 10)
        } catch (e: Throwable) {
            Log.w(TAG, "DynamicsProcessing unavailable, trying Equalizer", e)
            Diag.log("eq_fallback", "engine" to "DynamicsProcessing", "error" to e.javaClass.simpleName + ": " + e.message)
            dp = null
            try {
                eq = Equalizer(Int.MAX_VALUE, 0).also { it.enabled = true }
                mode = "EQ ${eq!!.numberOfBands} BAND"
                Diag.log("eq_attached", "engine" to "Equalizer", "bands" to eq!!.numberOfBands)
            } catch (e2: Throwable) {
                Log.w(TAG, "No global EQ on this unit", e2)
                mode = "NONE"
                Diag.log("eq_failed", "error" to e2.javaClass.simpleName + ": " + e2.message)
            }
        }
        Diag.set("eq", mode)
        setEq(last)
    }

    /** gains in dB, one per CENTERS entry */
    fun setEq(db: FloatArray) {
        last = db.copyOf()
        dp?.let { d ->
            try {
                // leave headroom for boosts so loud tracks don't clip; the limiter catches the rest
                val boost = (db.maxOrNull() ?: 0f).coerceAtLeast(0f)
                d.setInputGainAllChannelsTo(-boost * 0.75f)
                for (ch in 0..1) for (i in 0 until 10) {
                    val b = d.getPreEqBandByChannelIndex(ch, i)
                    b.cutoffFrequency = CUTOFFS[i]
                    b.gain = db.getOrElse(i) { 0f }
                    b.isEnabled = true
                    d.setPreEqBandByChannelIndex(ch, i, b)
                }
            } catch (e: Throwable) { Log.w(TAG, "setEq dp", e); Diag.log("eq_set_failed", "error" to e.message) }
        }
        eq?.let { e ->
            try {
                val (minMb, maxMb) = e.bandLevelRange.let { it[0] to it[1] }
                for (b in 0 until e.numberOfBands) {
                    val hz = e.getCenterFreq(b.toShort()) / 1000f
                    // average the two nearest of our 10 bands
                    var best = 0
                    for (i in CENTERS.indices) if (kotlin.math.abs(log10(CENTERS[i] / hz)) < kotlin.math.abs(log10(CENTERS[best] / hz))) best = i
                    val mb = (db.getOrElse(best) { 0f } * 100).roundToInt().coerceIn(minMb.toInt(), maxMb.toInt())
                    e.setBandLevel(b.toShort(), mb.toShort())
                }
            } catch (t: Throwable) { Log.w(TAG, "setEq eq", t) }
        }
    }

    fun startVisualizer() {
        if (viz != null) return
        try {
            val v = Visualizer(0)
            v.captureSize = Visualizer.getCaptureSizeRange()[1]
            v.setDataCaptureListener(object : Visualizer.OnDataCaptureListener {
                override fun onWaveFormDataCapture(v: Visualizer?, w: ByteArray?, r: Int) {}
                override fun onFftDataCapture(v: Visualizer?, fft: ByteArray?, rate: Int) {
                    if (fft != null) send(fft, v?.samplingRate ?: 44100000)
                }
            }, Visualizer.getMaxCaptureRate(), false, true)
            v.enabled = true
            viz = v
            Diag.set("analyzer", "RUNNING")
            Diag.log("analyzer_started", "capture_size" to v.captureSize, "rate_mhz" to v.samplingRate)
        } catch (e: Throwable) {
            Log.w(TAG, "Visualizer unavailable (needs microphone permission)", e)
            viz = null
            Diag.set("analyzer", "ERROR")
            Diag.log("analyzer_failed", "error" to e.javaClass.simpleName + ": " + e.message)
        }
    }

    fun stopVisualizer() {
        if (viz != null) Diag.set("analyzer", "PAUSED")
        try { viz?.enabled = false; viz?.release() } catch (_: Throwable) {}
        viz = null
    }

    private var frames = 0L
    private var lastStatus = 0L

    private fun send(fft: ByteArray, samplingMilliHz: Int) {
        frames++
        val now = System.currentTimeMillis()
        if (now - lastStatus > 2000) { lastStatus = now; Diag.set("analyzer_frames", frames) }
        if (now - lastSent < 33) return
        lastSent = now
        onSpectrum?.invoke(SpectrumBins.levels(fft, samplingMilliHz).joinToString(",", "[", "]"))
    }
}
