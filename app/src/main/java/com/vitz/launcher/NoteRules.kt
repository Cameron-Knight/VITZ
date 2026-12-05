package com.vitz.launcher

/** Now-playing text read from a player's notification, for players that don't share a media session. */
data class Note(val pkg: String, val title: String, val text: String)

object NoteRules {
    private val PLAYER = Regex("bluetooth|\\.bt|btmusic|a2dp|music|player|media|audio", RegexOption.IGNORE_CASE)

    fun isPlayer(pkg: String, category: String?, hasSession: Boolean): Boolean =
        pkg != "com.vitz.launcher" && (hasSession || category == "transport" || PLAYER.containsMatchIn(pkg))

    /** The session's own title wins; a notification from the same app (or any player, when there's no session) fills the gaps. */
    fun merge(title: String, artist: String, source: String, note: Note?): Triple<String, String, String> {
        if (title.isNotEmpty() || note == null) return Triple(title, artist, source)
        // a note with no app (from a track broadcast) applies to whatever is playing
        if (source.isNotEmpty() && note.pkg.isNotEmpty() && note.pkg != source) return Triple(title, artist, source)
        return Triple(note.title, note.text, source.ifEmpty { note.pkg })
    }
}
