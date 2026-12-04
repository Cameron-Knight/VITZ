package com.vitz.launcher

import kotlin.math.hypot
import kotlin.math.log10
import kotlin.math.max
import kotlin.math.pow
import kotlin.math.roundToInt

/** Turns a Visualizer FFT into log-spaced LCD bar heights. No Android APIs, so it is unit tested. */
object SpectrumBins {
    const val BARS = 24
    const val ROWS = 10
    private const val LOW = 40f
    private const val HIGH = 16000f

    /** Frequency range in Hz covered by bar [i]. */
    fun barRange(i: Int, bars: Int = BARS): Pair<Float, Float> =
        LOW * (HIGH / LOW).pow(i / bars.toFloat()) to LOW * (HIGH / LOW).pow((i + 1) / bars.toFloat())

    /** fft: Visualizer FFT bytes (re/im pairs). samplingMilliHz: Visualizer.getSamplingRate(). */
    fun levels(fft: ByteArray, samplingMilliHz: Int, bars: Int = BARS, rows: Int = ROWS): IntArray {
        val n = fft.size / 2
        val nyquist = samplingMilliHz / 2000f
        return IntArray(bars) { i ->
            val (lo, hi) = barRange(i, bars)
            val k0 = max(1, (lo / nyquist * n).toInt())
            val k1 = max(k0, (hi / nyquist * n).toInt()).coerceAtMost(n - 1)
            var m = 0f
            for (k in k0..k1) m = max(m, hypot(fft[2 * k].toFloat(), fft[2 * k + 1].toFloat()))
            val db = 20 * log10(m + 1f)
            ((db - 6f) / 36f * rows).roundToInt().coerceIn(0, rows)
        }
    }
}
