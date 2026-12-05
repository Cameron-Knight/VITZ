package com.vitz.launcher

import android.Manifest
import android.app.Activity
import android.content.ComponentName
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import android.view.View
import android.webkit.JavascriptInterface
import android.webkit.WebView
import org.json.JSONArray
import org.json.JSONObject

class MainActivity : Activity() {
    private lateinit var web: WebView
    private val ui = Handler(Looper.getMainLooper())
    @Volatile private var wantAnalyzer = false
    @Volatile private var wantMotion = false
    private var resumed = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        hideBars()
        web = WebView(this)
        web.setBackgroundColor(Color.rgb(8, 40, 41))
        web.settings.javaScriptEnabled = true
        web.settings.domStorageEnabled = true
        web.settings.mediaPlaybackRequiresUserGesture = false
        web.settings.allowFileAccess = true
        web.isVerticalScrollBarEnabled = false
        web.addJavascriptInterface(Bridge(), "Vitz")
        setContentView(web)
        web.loadUrl("file:///android_asset/ui/index.html")

        Diag.log("app_started", "android" to android.os.Build.VERSION.RELEASE, "model" to android.os.Build.MODEL)
        AudioFx.init(this)
        AudioFx.onSpectrum = { bands -> js("window.onSpectrum && onSpectrum($bands)") }
        MediaHub.onChange = { json -> js("window.onMedia && onMedia($json)") }
        MediaHub.init(this)
        Motion.onMotion = { side, fwd -> js("window.onMotion && onMotion($side,$fwd)") }
        // backup camera: freeze the launcher's drawing while it's on, so the camera picture stays smooth
        Reverse.onChange = { on -> if (on) pauseWork() else if (resumed) resumeWork() }
        Reverse.start(this)
        Motion.onNeedLocation = { ui.post { requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION), 2) } }

        if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.RECORD_AUDIO), 1)
        }
    }

    private fun hideBars() {
        window.decorView.systemUiVisibility = (View.SYSTEM_UI_FLAG_FULLSCREEN
                or View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                or View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY
                or View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN
                or View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION)
    }

    override fun onWindowFocusChanged(hasFocus: Boolean) {
        super.onWindowFocusChanged(hasFocus)
        if (hasFocus) hideBars()
    }

    override fun onResume() {
        super.onResume()
        resumed = true
        if (!Reverse.active) resumeWork()
    }

    override fun onPause() {
        super.onPause()
        resumed = false
        pauseWork()
    }

    /** Stop everything that draws or senses. The EQ keeps running; it isn't part of the launcher's drawing. */
    private fun pauseWork() {
        AudioFx.stopVisualizer()
        Motion.stop()
        web.onPause()
        web.pauseTimers()
    }

    private fun resumeWork() {
        web.onResume()
        web.resumeTimers()
        if (wantAnalyzer) AudioFx.startVisualizer()
        if (wantMotion) Motion.start(this)
        MediaHub.push()
        js("window.onResumeApp && onResumeApp()")
    }

    override fun onRequestPermissionsResult(rc: Int, p: Array<out String>, r: IntArray) {
        Diag.log("permission_result", "request" to (if (rc == 2) "location" else "microphone"), "granted" to (r.firstOrNull() == PackageManager.PERMISSION_GRANTED))
        if (wantAnalyzer) AudioFx.startVisualizer()
        if (wantMotion) { Motion.stop(); Motion.start(this) }
    }

    // A launcher never closes on Back: the UI goes back one screen instead.
    @Deprecated("Deprecated in Java")
    override fun onBackPressed() { js("window.goBack && goBack()") }

    // Pressing Home while already home also returns to the home tiles.
    override fun onNewIntent(intent: Intent?) {
        super.onNewIntent(intent)
        js("window.goHome && goHome()")
    }

    // U+2028/2029 inside a song title would end the JS line on older WebViews
    fun js(code: String) = ui.post {
        web.evaluateJavascript(code.replace("\u2028", "\\u2028").replace("\u2029", "\\u2029"), null)
    }

    inner class Bridge {
        @JavascriptInterface fun media(cmd: String) = ui.post { MediaHub.command(cmd) }

        @JavascriptInterface fun setEq(levelsJson: String) {
            val a = JSONArray(levelsJson)
            AudioFx.setEq(FloatArray(a.length()) { a.getDouble(it).toFloat() })
        }

        @JavascriptInterface fun eqMode(): String = AudioFx.mode

        @JavascriptInterface fun apps(): String {
            val pm = packageManager
            val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
            val out = JSONArray()
            pm.queryIntentActivities(i, 0)
                .filter { it.activityInfo.packageName != packageName }
                .sortedBy { it.loadLabel(pm).toString().lowercase() }
                .forEach {
                    out.put(JSONObject()
                        .put("label", it.loadLabel(pm).toString())
                        .put("pkg", it.activityInfo.packageName)
                        .put("cls", it.activityInfo.name))
                }
            return out.toString()
        }

        @JavascriptInterface fun launch(pkg: String, cls: String, returnAfterMs: Int) = ui.post {
            try {
                val i = if (cls.isNotEmpty()) Intent(Intent.ACTION_MAIN).setComponent(ComponentName(pkg, cls))
                        else packageManager.getLaunchIntentForPackage(pkg)
                i?.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
                if (i != null) startActivity(i)
                if (returnAfterMs > 0) ui.postDelayed({
                    // never jump in front of the backup camera, and don't bother if we're already showing
                    if (Reverse.active || resumed) {
                        if (Reverse.active) Diag.log("return_skipped", "reason" to "backup camera on")
                        return@postDelayed
                    }
                    startActivity(Intent(this@MainActivity, MainActivity::class.java)
                        .addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT or Intent.FLAG_ACTIVITY_NEW_TASK))
                }, returnAfterMs.toLong())
            } catch (e: Exception) { js("window.toast && toast('CANNOT OPEN APP')") }
        }

        @JavascriptInterface fun openSettings() = ui.post {
            startActivity(Intent(Settings.ACTION_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }

        @JavascriptInterface fun hasMediaAccess(): Boolean {
            val s = Settings.Secure.getString(contentResolver, "enabled_notification_listeners") ?: ""
            return s.contains(packageName)
        }

        @JavascriptInterface fun openMediaAccess() = ui.post {
            startActivity(Intent("android.settings.ACTION_NOTIFICATION_LISTENER_SETTINGS")
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        }

        @JavascriptInterface fun hasMic(): Boolean =
            checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED

        @JavascriptInterface fun isNative(): Boolean = true

        /** Music volume for the deck's VOL readout, 0..max. */
        @JavascriptInterface fun volume(): String {
            val am = getSystemService(android.media.AudioManager::class.java)
            val s = android.media.AudioManager.STREAM_MUSIC
            return "[" + am.getStreamVolume(s) + "," + am.getStreamMaxVolume(s) + "]"
        }

        /** The analyzer only runs while its screen is open, to save CPU. */
        @JavascriptInterface fun analyzer(on: Boolean) = ui.post {
            wantAnalyzer = on
            if (on) AudioFx.startVisualizer() else AudioFx.stopVisualizer()
        }

        @JavascriptInterface fun refresh() = ui.post { MediaHub.push() }

        /** Car motion for the dolphin snow globe. Asks for location only if the unit has no G-sensor. */
        @JavascriptInterface fun motion(on: Boolean) = ui.post {
            wantMotion = on
            if (!on) { Motion.stop(); return@post }
            val sm = getSystemService(android.hardware.SensorManager::class.java)
            val hasSensor = sm?.getDefaultSensor(android.hardware.Sensor.TYPE_ACCELEROMETER) != null
            if (!hasSensor && checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
                requestPermissions(arrayOf(Manifest.permission.ACCESS_FINE_LOCATION), 2)
            } else Motion.start(this@MainActivity)
        }

        /** Status snapshot and recent events for Setup → Diagnostics. */
        @JavascriptInterface fun diag(): String {
            Diag.set("mic_permission", if (hasMic()) "GRANTED" else "DENIED")
            Diag.set("track_access_setting", if (hasMediaAccess()) "ON" else "OFF")
            val dm = resources.displayMetrics
            Diag.set("screen", "${dm.widthPixels}x${dm.heightPixels} @${dm.density}")
            return "{\"status\":" + Diag.statusJson() + ",\"events\":" + Diag.eventsJson() + "}"
        }

        @JavascriptInterface fun logUi(event: String, detail: String) { Diag.log("ui_" + event.take(40), "detail" to detail.take(200)) }
    }
}
