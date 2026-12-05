package com.vitz.launcher

import android.content.ComponentName
import android.app.Notification
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.IntentFilter
import android.media.AudioManager
import android.media.session.MediaSession
import android.service.notification.StatusBarNotification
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
    override fun onListenerConnected() {
        MediaHub.attach(this)
        try { activeNotifications?.forEach { MediaHub.onNote(this, it) } } catch (e: Exception) {}
    }
    override fun onNotificationPosted(sbn: StatusBarNotification) = MediaHub.onNote(this, sbn)
    override fun onNotificationRemoved(sbn: StatusBarNotification) = MediaHub.onNoteRemoved(sbn.packageName)
}

object MediaHub {
    var onChange: ((String) -> Unit)? = null
    private var controller: MediaController? = null
    private val main = Handler(Looper.getMainLooper())
    private var attached = false
    private var app: Context? = null
    private var note: Note? = null
    private var wasActive = false

    /** Watches whether Android is playing music at all, so the deck knows even when no player shares a session. */
    fun init(ctx: Context) {
        app = ctx.applicationContext
        val tick = object : Runnable {
            override fun run() {
                val now = musicActive()
                if (now != wasActive) { wasActive = now; Diag.set("music_active", if (now) "YES" else "NO"); push() }
                main.postDelayed(this, 2000)
            }
        }
        main.post(tick)
        listenForTrackBroadcasts(ctx.applicationContext)
    }

    /** Some players and the unit's Bluetooth (AVRCP) stack announce the song by broadcast instead of a session. */
    private const val AVRCP_TRACK = "android.bluetooth.avrcp-controller.profile.action.TRACK_EVENT"
    private const val AVRCP_META = "android.bluetooth.avrcp-controller.profile.extra.METADATA"
    private fun listenForTrackBroadcasts(ctx: Context) {
        val f = IntentFilter()
        listOf(AVRCP_TRACK, "com.android.music.metachanged", "com.android.music.playstatechanged",
            "com.htc.music.metachanged", "com.sec.android.app.music.metachanged", "fm.last.android.metachanged")
            .forEach { f.addAction(it) }
        try {
            ctx.registerReceiver(object : BroadcastReceiver() {
                override fun onReceive(c: Context, i: Intent) {
                    var title = ""; var artist = ""
                    if (i.action == AVRCP_TRACK) {
                        val md = try { i.getParcelableExtra<MediaMetadata>(AVRCP_META) } catch (e: Exception) { null }
                        title = md?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: ""
                        artist = md?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: ""
                    } else {
                        title = i.getStringExtra("track") ?: ""
                        artist = i.getStringExtra("artist") ?: ""
                    }
                    if (title.isBlank()) return
                    note = Note("", title.trim(), artist.trim())
                    Diag.set("media_broadcast", i.action ?: "")
                    push()
                }
            }, f)
        } catch (e: Exception) { Diag.log("track_broadcasts_failed", "error" to e.message) }
    }

    private fun musicActive(): Boolean =
        try { app?.getSystemService(AudioManager::class.java)?.isMusicActive == true } catch (e: Exception) { false }

    /** Players without a listed session often still post a media notification: use its session, or at least its text. */
    fun onNote(ctx: Context, sbn: StatusBarNotification) {
        val n = sbn.notification ?: return
        val token = try { n.extras?.getParcelable<MediaSession.Token>(Notification.EXTRA_MEDIA_SESSION) } catch (e: Exception) { null }
        if (!NoteRules.isPlayer(sbn.packageName, n.category, token != null)) return
        if (token != null && controller?.playbackState?.state != PlaybackState.STATE_PLAYING && controller?.sessionToken != token) {
            try { use(MediaController(ctx, token), "notification") } catch (e: Exception) {}
        }
        val title = n.extras?.getCharSequence(Notification.EXTRA_TITLE)?.toString()?.trim() ?: ""
        if (title.isEmpty()) return
        note = Note(sbn.packageName, title, n.extras?.getCharSequence(Notification.EXTRA_TEXT)?.toString()?.trim() ?: "")
        Diag.set("media_notification", sbn.packageName)
        push()
    }

    fun onNoteRemoved(pkg: String) { if (note?.pkg == pkg) { note = null; push() } }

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
        if (c == null && controller != null && list.isNullOrEmpty()) { push(); return } // keep a session found via a notification
        use(c, "sessions:" + (list?.size ?: 0))
    }

    private fun use(c: MediaController?, via: String) {
        if (c?.sessionToken == controller?.sessionToken) { push(); return }
        controller?.unregisterCallback(cb)
        controller = c
        Diag.set("media_source", c?.packageName ?: "NONE")
        Diag.log("media_source_changed", "source" to (c?.packageName ?: "none"), "via" to via)
        c?.registerCallback(cb, main)
        push()
    }

    fun push() {
        val c = controller
        val m = c?.metadata
        val s = c?.playbackState
        val (title, artist, source) = NoteRules.merge(
            m?.getString(MediaMetadata.METADATA_KEY_TITLE) ?: "", m?.getString(MediaMetadata.METADATA_KEY_ARTIST) ?: "", c?.packageName ?: "", note)
        val o = JSONObject()
            .put("title", title)
            .put("artist", artist)
            .put("album", m?.getString(MediaMetadata.METADATA_KEY_ALBUM) ?: "")
            .put("duration", m?.getLong(MediaMetadata.METADATA_KEY_DURATION) ?: 0L)
            .put("position", livePosition(s))
            .put("playing", s?.state == PlaybackState.STATE_PLAYING)
            .put("source", source)
            .put("active", musicActive())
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
