package com.vitz.launcher

import android.content.ComponentName
import android.content.Context
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.Handler
import android.os.Looper
import android.os.SystemClock
import android.service.notification.NotificationListenerService
import org.json.JSONObject

/** Exists only so Android lets the launcher read now-playing info from other apps. */
class MediaListener : NotificationListenerService() {
    override fun onListenerConnected() { MediaHub.attach(this) }
}

object MediaHub {
    var onChange: ((String) -> Unit)? = null
    private var controller: MediaController? = null
    private val main = Handler(Looper.getMainLooper())
    private var attached = false

    private val cb = object : MediaController.Callback() {
        override fun onMetadataChanged(m: MediaMetadata?) = push()
        override fun onPlaybackStateChanged(s: PlaybackState?) = push()
        override fun onSessionDestroyed() { controller = null; push() }
    }

    fun attach(ctx: Context) {
        if (attached) return
        try {
            val msm = ctx.getSystemService(MediaSessionManager::class.java)
            val cn = ComponentName(ctx, MediaListener::class.java)
            msm.addOnActiveSessionsChangedListener({ pick(it) }, cn, main)
            pick(msm.getActiveSessions(cn))
            attached = true
            Diag.set("track_access", "ON")
            Diag.log("media_listener_attached")
        } catch (e: SecurityException) {
            Diag.set("track_access", "DENIED")
            Diag.log("media_listener_denied", "error" to e.message)
        }
    }

    private fun pick(list: List<MediaController>?) {
        val c = list?.firstOrNull { it.playbackState?.state == PlaybackState.STATE_PLAYING } ?: list?.firstOrNull()
        if (c?.sessionToken == controller?.sessionToken) { push(); return }
        controller?.unregisterCallback(cb)
        controller = c
        Diag.set("media_source", c?.packageName ?: "NONE")
        Diag.log("media_source_changed", "source" to (c?.packageName ?: "none"), "sessions" to (list?.size ?: 0))
        c?.registerCallback(cb, main)
        push()
    }

    fun push() {
        val c = controller
        val m = c?.metadata
        val s = c?.playbackState
        val o = JSONObject()
            .put("title", m?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: "")
            .put("artist", m?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: "")
            .put("album", m?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: "")
            .put("duration", m?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L)
            .put("position", livePosition(s))
            .put("playing", s?.state == PlaybackState.STATE_PLAYING)
            .put("source", c?.packageName ?: "")
        Diag.set("media_has_title", if (o.getString("title").isEmpty()) "NO" else "YES")
        onChange?.invoke(o.toString())
    }

    /** Position right now, not when the player last reported it. */
    private fun livePosition(s: PlaybackState?): Long {
        if (s == null || s.position < 0) return 0L
        if (s.state != PlaybackState.STATE_PLAYING || s.lastPositionUpdateTime <= 0) return s.position
        val elapsed = SystemClock.elapsedRealtime() - s.lastPositionUpdateTime
        return s.position + (elapsed * s.playbackSpeed).toLong()
    }

    fun command(cmd: String) {
        val t = controller?.transportControls ?: return
        when (cmd) {
            "play" -> t.play()
            "pause" -> t.pause()
            "toggle" -> if (controller?.playbackState?.state == PlaybackState.STATE_PLAYING) t.pause() else t.play()
            "next" -> t.skipToNext()
            "prev" -> t.skipToPrevious()
        }
    }
}
