package com.vitz.launcher

import org.junit.Assert.assertEquals
import org.junit.Test

class MotionMathTest {
    private val eps = 0.01f

    @Test fun drivingStraightAtSteadySpeedIsCalm() {
        val (side, fwd) = MotionMath.fromGps(10f, 90f, 0L, 10f, 90f, 1000L)
        assertEquals(0f, side, eps); assertEquals(0f, fwd, eps)
    }

    @Test fun aRightTurnIsPositiveSidewaysAccel() {
        // 10 m/s while turning 10 degrees per second: 10 * 0.1745 rad/s
        val (side, _) = MotionMath.fromGps(10f, 90f, 0L, 10f, 100f, 1000L)
        assertEquals(1.745f, side, eps)
    }

    @Test fun aLeftTurnIsNegativeSidewaysAccel() {
        val (side, _) = MotionMath.fromGps(10f, 90f, 0L, 10f, 80f, 1000L)
        assertEquals(-1.745f, side, eps)
    }

    @Test fun turningPastNorthDoesNotLookLikeASpin() {
        // 359 -> 1 degrees is a 2 degree right turn, not -358
        val (side, _) = MotionMath.fromGps(10f, 359f, 0L, 10f, 1f, 1000L)
        assertEquals(10f * 2f * (Math.PI.toFloat() / 180f), side, eps)
    }

    @Test fun brakingIsNegativeForwardAccel() {
        val (_, fwd) = MotionMath.fromGps(10f, 0f, 0L, 8f, 0f, 1000L)
        assertEquals(-2f, fwd, eps)
    }

    @Test fun noTimePassingGivesNoMotion() {
        val (side, fwd) = MotionMath.fromGps(10f, 0f, 500L, 20f, 90f, 500L)
        assertEquals(0f, side, eps); assertEquals(0f, fwd, eps)
    }

    @Test fun bearingIsIgnoredWhenNearlyStopped() {
        // GPS bearing jumps around when parked; it must not read as a sharp turn
        val (side, _) = MotionMath.fromGps(0.3f, 0f, 0L, 0.3f, 120f, 1000L)
        assertEquals(0f, side, eps)
    }

    @Test fun sensorAxesMapToCarAxes() {
        // screen faces the driver: device x = car right, device z = toward the driver (car rearward)
        val (side, fwd) = MotionMath.fromSensor(1.5f, 0f, -2f)
        assertEquals(1.5f, side, eps); assertEquals(2f, fwd, eps)
    }

    @Test fun aSensorThatNeverMovesIsTreatedAsDead() {
        assertEquals(true, MotionMath.looksDead(0.02f, 25f))
    }

    @Test fun aRealSensorIsNotDead() {
        assertEquals(false, MotionMath.looksDead(0.6f, 25f))
    }

    @Test fun aSensorIsGivenTimeBeforeBeingJudged() {
        // parked at startup, a real sensor also reads almost nothing for a while
        assertEquals(false, MotionMath.looksDead(0.02f, 5f))
    }
}
