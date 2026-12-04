package com.vitz.launcher

import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Before
import org.junit.Test

class DiagTest {
    @Before fun reset() = Diag.clear()

    @Test fun keepsOnlyTheNewestEvents() {
        repeat(150) { Diag.log("tick", "n" to it) }
        val events = Diag.eventsJson()
        assertEquals(Diag.MAX_EVENTS, events.split("\"event\":").size - 1)
        assertTrue(events.contains("\"n\":\"149\""))
        assertTrue(!events.contains("\"n\":\"0\""))
    }

    @Test fun escapesQuotesAndNewlinesInFields() {
        Diag.log("media", "title" to "Say \"hi\"\nnow")
        assertTrue(Diag.eventsJson().contains("Say \\\"hi\\\"\\nnow"))
    }

    @Test fun statusIsValidLookingJson() {
        Diag.status["eq"] = "DSP 10 BAND"
        val s = Diag.statusJson()
        assertTrue(s.startsWith("{") && s.endsWith("}"))
        assertTrue(s.contains("\"eq\":\"DSP 10 BAND\""))
    }
}
