package com.vitz.launcher

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.pm.PackageManager
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.location.Location
import android.location.LocationListener
import android.location.LocationManager
import android.os.Bundle
import android.os.Looper
import kotlin.math.abs

/** Car-frame acceleration math. No Android APIs, so it is unit tested. */
object MotionMath {
    private const val MIN_SPEED = 1.5f // m/s; below this GPS bearing is noise

    /** Sideways (right +) and forward accel in m/s² from two GPS fixes. */
    fun fromGps(v0: Float, bearing0: Float, t0: Long, v1: Float, bearing1: Float, t1: Long): Pair<Float, Float> {
        val dt = (t1 - t0) / 1000f
        if (dt <= 0f) return 0f to 0f
        var turn = bearing1 - bearing0
        if (turn > 180f) turn -= 360f
        if (turn < -180f) turn += 360f
        val v = (v0 + v1) / 2f
        val side = if (v < MIN_SPEED) 0f else v * (turn / dt) * (Math.PI.toFloat() / 180f)
        return side to (v1 - v0) / dt
    }

    /**
     * Device axes to car axes for a screen facing the driver:
     * device x points to the car's right, device z points at the driver (car rearward).
     */
    fun fromSensor(x: Float, y: Float, z: Float): Pair<Float, Float> = x to -z

    /**
     * Some head units report a G-sensor that always reads zero. Even parked, a real one picks up
     * engine vibration, so after [WATCH_SECONDS] a peak under [DEAD_BELOW] m/s² means it's a dummy.
     */
    const val WATCH_SECONDS = 20f
    private const val DEAD_BELOW = 0.08f
    fun looksDead(peak: Float, seconds: Float): Boolean = seconds >= WATCH_SECONDS && peak < DEAD_BELOW
}

/**
 * Feeds car motion to the dolphin snow globe. Uses the unit's G-sensor when it has one,
 * otherwise GPS. Runs only while the dolphin theme is on.
 */
object Motion : SensorEventListener, LocationListener {
    var onMotion: ((Float, Float) -> Unit)? = null
    /** Called when the sensor turned out to be a dummy and GPS needs location permission. */
    var onNeedLocation: (() -> Unit)? = null
    private var sensorDead = false
    private var peak = 0f
    private var sensorSince = 0L
    private var ctxRef: Context? = null
    private var sm: SensorManager? = null
    private var lm: LocationManager? = null
    private var linear = false
    private val gravity = FloatArray(3)
    private var lastSend = 0L
    private var samples = 0L
    private var last: Location? = null
    var running = false; private set

    @SuppressLint("MissingPermission")
    fun start(ctx: Context) {
        if (running) return
        running = true
        ctxRef = ctx.applicationContext
        sm = ctx.getSystemService(SensorManager::class.java)
        val s = if (sensorDead) null else sm?.getDefaultSensor(Sensor.TYPE_LINEAR_ACCELERATION) ?: sm?.getDefaultSensor(Sensor.TYPE_ACCELEROMETER)
        if (s != null) {
            peak = 0f; sensorSince = System.currentTimeMillis()
            linear = s.type == Sensor.TYPE_LINEAR_ACCELERATION
            sm?.registerListener(this, s, SensorManager.SENSOR_DELAY_GAME)
            Diag.set("motion_source", if (linear) "G-SENSOR (LINEAR)" else "G-SENSOR")
            Diag.log("motion_started", "source" to "sensor", "sensor" to s.name)
            return
        }
        val granted = ctx.checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED
        if (!granted) {
            Diag.set("motion_source", "NONE (NO LOCATION PERMISSION)")
            Diag.log("motion_unavailable", "reason" to "no working sensor and no location permission")
            running = false
            onNeedLocation?.invoke()
            return
        }
        try {
            lm = ctx.getSystemService(LocationManager::class.java)
            lm?.requestLocationUpdates(LocationManager.GPS_PROVIDER, 250L, 0f, this, Looper.getMainLooper())
            Diag.set("motion_source", "GPS")
            Diag.log("motion_started", "source" to "gps")
        } catch (e: Exception) {
            Diag.set("motion_source", "NONE")
            Diag.log("motion_unavailable", "error" to e.message)
            running = false
        }
    }

    fun stop() {
        if (!running) return
        running = false
        sm?.unregisterListener(this)
        lm?.removeUpdates(this)
        last = null
        Diag.log("motion_stopped")
    }

    private fun send(side: Float, fwd: Float) {
        samples++
        val now = System.currentTimeMillis()
        if (now - lastSend < 50) return // 20 updates a second is enough for the globe
        lastSend = now
        if (samples % 40 == 0L) Diag.set("motion_samples", samples)
        onMotion?.invoke(side, fwd)
    }

    override fun onSensorChanged(e: SensorEvent) {
        var x = e.values[0]; var y = e.values[1]; var z = e.values[2]
        if (!linear) {
            // strip gravity with a slow low-pass so a tilted dash mount doesn't read as acceleration
            gravity[0] = 0.9f * gravity[0] + 0.1f * x; x -= gravity[0]
            gravity[1] = 0.9f * gravity[1] + 0.1f * y; y -= gravity[1]
            gravity[2] = 0.9f * gravity[2] + 0.1f * z; z -= gravity[2]
        }
        val (side, fwd) = MotionMath.fromSensor(x, y, z)
        if (sensorSince > 0) {
            val secs = (System.currentTimeMillis() - sensorSince) / 1000f
            // skip the first 2 s while the gravity filter settles, or its start-up swing looks like motion
            if (secs > 2f) peak = maxOf(peak, kotlin.math.abs(side), kotlin.math.abs(fwd))
            if (MotionMath.looksDead(peak, secs)) {
                Diag.log("motion_sensor_dead", "peak" to peak, "seconds" to secs.toInt())
                sensorDead = true; sensorSince = 0
                val c = ctxRef
                stop(); if (c != null) start(c) // restarts on GPS
                return
            }
            if (secs >= MotionMath.WATCH_SECONDS) sensorSince = 0 // passed the check, stop watching
        }
        send(side, fwd)
    }

    override fun onAccuracyChanged(s: Sensor?, a: Int) {}

    override fun onLocationChanged(l: Location) {
        val p = last
        last = l
        if (p == null || !l.hasSpeed() || !p.hasSpeed()) return
        val (side, fwd) = MotionMath.fromGps(p.speed, p.bearing, p.time, l.speed, l.bearing, l.time)
        if (abs(side) > 15f || abs(fwd) > 15f) return // a GPS jump, not real driving
        send(side, fwd)
    }

    override fun onStatusChanged(p: String?, s: Int, b: Bundle?) {}
    override fun onProviderEnabled(p: String) {}
    override fun onProviderDisabled(p: String) {}
}
