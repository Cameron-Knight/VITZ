package com.vitz.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class NoteRulesTest {
    @Test fun sessionTitleWinsOverNotification() {
        val r = NoteRules.merge("Plastic Love", "Mariya Takeuchi", "com.unit.btmusic", Note("com.unit.btmusic", "other", "x"))
        assertEquals(Triple("Plastic Love", "Mariya Takeuchi", "com.unit.btmusic"), r)
    }

    @Test fun notificationFillsInWhenTheSessionHasNoTitle() {
        val r = NoteRules.merge("", "", "com.unit.btmusic", Note("com.unit.btmusic", "Ride on Time", "Tatsuro Yamashita"))
        assertEquals(Triple("Ride on Time", "Tatsuro Yamashita", "com.unit.btmusic"), r)
    }

    @Test fun notificationGivesTheSourceWhenThereIsNoSessionAtAll() {
        val r = NoteRules.merge("", "", "", Note("com.syu.bt", "Song", "Artist"))
        assertEquals(Triple("Song", "Artist", "com.syu.bt"), r)
    }

    @Test fun aNotificationFromAnotherAppDoesNotRenameThePlayingSession() {
        val r = NoteRules.merge("", "", "com.unit.music", Note("com.syu.bt", "Song", "Artist"))
        assertEquals(Triple("", "", "com.unit.music"), r)
    }

    @Test fun recognisesPlayerNotifications() {
        assertTrue(NoteRules.isPlayer("com.syu.bt", null, false))
        assertTrue(NoteRules.isPlayer("com.anything", "transport", false))
        assertTrue(NoteRules.isPlayer("com.anything", null, true))
        assertFalse(NoteRules.isPlayer("com.android.systemui", null, false))
        assertFalse(NoteRules.isPlayer("com.vitz.launcher", "transport", true))
    }

    @Test fun trackBroadcastWithNoSenderFillsInForWhateverIsPlaying() {
        val r = NoteRules.merge("", "", "com.syu.bt", Note("", "Midnight Pretenders", "Tomoko Aran"))
        assertEquals(Triple("Midnight Pretenders", "Tomoko Aran", "com.syu.bt"), r)
    }
}
