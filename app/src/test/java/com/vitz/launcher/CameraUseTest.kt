package com.vitz.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class CameraUseTest {
    @Test fun nothingIsInUseAtFirst() = assertFalse(CameraUse().inUse)

    @Test fun reverseOpeningTheCameraMarksItInUse() {
        val c = CameraUse()
        assertTrue(c.opened("0"))
        assertTrue(c.inUse)
    }

    @Test fun staysInUseUntilEveryOpenCameraCloses() {
        val c = CameraUse(); c.opened("0"); c.opened("1")
        c.closed("0")
        assertTrue(c.inUse)
        c.closed("1")
        assertFalse(c.inUse)
    }

    @Test fun reportsOnlyRealChanges() {
        val c = CameraUse()
        assertTrue(c.opened("0"))
        assertFalse(c.opened("0")) // a repeat event is not a new reverse
        assertEquals(false, c.closed("9"))
    }

    @Test fun closingAnUnknownCameraIsHarmless() {
        val c = CameraUse(); c.closed("5")
        assertFalse(c.inUse)
    }
}
