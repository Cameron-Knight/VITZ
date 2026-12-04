package com.vitz.launcher

import android.content.Context
import android.hardware.camera2.CameraManager
import android.os.Handler
import android.os.Looper

/** Tracks which cameras are open. No Android APIs, so it is unit tested. Returns true only when "in use" flips. */
class CameraUse {
    private val open = mutableSetOf<String>()
    val inUse get() = open.isNotEmpty()

    fun opened(id: String): Boolean { val was = inUse; open.add(id); return inUse != was }
    fun closed(id: String): Boolean { val was = inUse; open.remove(id); return inUse != was }
}

/**
 * Notices the backup camera. When reverse is engaged the unit's camera app opens a camera; the launcher
 * then pauses its own drawing so the camera picture stays smooth, and never brings itself to the front.
 * Needs no camera permission: it only listens for other apps opening and closing cameras.
 * On units that feed the camera straight to the screen without Android, nothing fires and nothing changes.
 */
object Reverse : CameraManager.AvailabilityCallback() {
    private val use = CameraUse()
    var onChange: ((Boolean) -> Unit)? = null
    val active get() = use.inUse
    private var registered = false

    fun start(ctx: Context) {
        if (registered) return
        try {
            ctx.getSystemService(CameraManager::class.java)
                ?.registerAvailabilityCallback(this, Handler(Looper.getMainLooper()))
            registered = true
            Diag.set("backup_camera", "NOT SEEN YET")
        } catch (e: Exception) {
            Diag.set("backup_camera", "CAN'T WATCH")
            Diag.log("camera_watch_failed", "error" to e.message)
        }
    }

    override fun onCameraUnavailable(id: String) {
        if (use.opened(id)) {
            Diag.set("backup_camera", "ON")
            Diag.log("backup_camera_on", "camera" to id)
            onChange?.invoke(true)
        }
    }

    override fun onCameraAvailable(id: String) {
        if (use.closed(id)) {
            Diag.set("backup_camera", "OFF (WORKED)")
            Diag.log("backup_camera_off", "camera" to id)
            onChange?.invoke(false)
        }
    }
}
