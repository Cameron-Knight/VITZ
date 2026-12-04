package com.vitz.launcher

/**
 * On-device diagnostics, shown in Setup → Diagnostics. Answers three questions about a unit we
 * can't test remotely: is the EQ attached, is the analyzer getting audio, is track info arriving?
 * Holds the latest status per subsystem plus the last [MAX_EVENTS] events. Never stores song audio.
 */
object Diag {
    const val MAX_EVENTS = 100
    private val start = System.currentTimeMillis()
    private val events = ArrayDeque<String>()
    val status = linkedMapOf<String, String>()

    @Synchronized fun log(event: String, vararg fields: Pair<String, Any?>) {
        val sb = StringBuilder("{\"t\":").append(System.currentTimeMillis() - start)
            .append(",\"event\":").append(q(event))
        fields.forEach { (k, v) -> sb.append(',').append(q(k)).append(':').append(q(v.toString())) }
        events.addLast(sb.append('}').toString())
        while (events.size > MAX_EVENTS) events.removeFirst()
        android.util.Log.i("Vitz", events.last())
    }

    @Synchronized fun set(key: String, value: Any?) { status[key] = value.toString() }

    @Synchronized fun eventsJson(): String = events.joinToString(",", "[", "]")

    @Synchronized fun statusJson(): String =
        status.entries.joinToString(",", "{", "}") { q(it.key) + ":" + q(it.value) }

    @Synchronized fun clear() { events.clear(); status.clear() }

    private fun q(s: String): String {
        val sb = StringBuilder("\"")
        for (c in s) when (c) {
            '"' -> sb.append("\\\""); '\\' -> sb.append("\\\\")
            '\n' -> sb.append("\\n"); '\r' -> sb.append("\\r"); '\t' -> sb.append("\\t")
            ' ' -> sb.append("\\u2028"); ' ' -> sb.append("\\u2029")
            else -> if (c < ' ') sb.append(String.format("\\u%04x", c.code)) else sb.append(c)
        }
        return sb.append('"').toString()
    }
}
