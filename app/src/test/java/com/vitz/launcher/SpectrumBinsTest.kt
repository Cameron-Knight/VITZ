package com.vitz.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test
import kotlin.math.roundToInt

class SpectrumBinsTest {
    private val rate = 44_100_000 // Visualizer reports milliHz
    private val size = 1024

    private fun toneAt(hz: Int, amp: Int = 100): ByteArray {
        val fft = ByteArray(size)
        val k = (hz * size / 44100.0).roundToInt()
        fft[2 * k] = amp.toByte()
        return fft
    }

    @Test fun silenceLightsNothing() {
        val bars = SpectrumBins.levels(ByteArray(size), rate)
        assertTrue(bars.all { it == 0 })
    }

    @Test fun returnsOneLevelPerBar() {
        assertEquals(24, SpectrumBins.levels(ByteArray(size), rate).size)
    }

    @Test fun aToneLightsTheBarThatContainsItsFrequency() {
        val bars = SpectrumBins.levels(toneAt(1000), rate)
        val loudest = bars.indices.maxByOrNull { bars[it] }!!
        val (lo, hi) = SpectrumBins.barRange(loudest)
        assertTrue("1 kHz should fall in bar $loudest ($lo-$hi Hz)", 1000f in lo..hi)
    }

    @Test fun aToneLeavesFarAwayBarsDark() {
        val bars = SpectrumBins.levels(toneAt(1000), rate)
        assertEquals(0, bars.first())
        assertEquals(0, bars.last())
    }

    @Test fun levelsNeverExceedTheRowCount() {
        val fft = ByteArray(size) { 127 }
        assertTrue(SpectrumBins.levels(fft, rate).all { it in 0..10 })
    }
}
