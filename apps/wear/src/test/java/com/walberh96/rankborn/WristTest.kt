// The day as the phone sends it, and what is counted here on top. `pnpm wear:check` runs it with no watch.
package com.walberh96.rankborn

import java.time.LocalDateTime
import java.time.ZoneId
import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Assert.assertNotNull
import org.junit.Assert.assertNull
import org.junit.Assert.assertTrue
import org.junit.Test

class WristTest {
  private val zone = ZoneId.of("America/New_York")
  private val wrist: Wrist = json.decodeFromString(javaClass.getResource("/wrist.json")!!.readText())
  private fun at(day: String, time: String) = LocalDateTime.parse("${day}T$time").atZone(zone).toInstant().toEpochMilli()
  private val noon = at("2026-12-14", "12:00")
  private fun day(counts: Counts = Counts("2026-12-14"), now: Long = noon) = today(wrist, counts, now, zone)!!
  private val quests get() = day().day.quests

  @Test fun `the day the phone sent is read whole`() {
    assertEquals(14, wrist.level)
    assertEquals(7, wrist.days.size)
    val today = day()
    assertTrue(today.issued)
    assertEquals("1/4", today.tally)
    assertEquals(quests[1], today.next)
    assertEquals(quests[1].name, today.words(noon).title)
    assertEquals("${quests[1].progress.toInt()} of ${quests[1].amount}", today.progress(quests[1], noon))
    assertEquals((1 + quests[1].progress / quests[1].goal).toFloat() / 4, today.heat(noon), 1e-6f)
  }

  @Test fun `a phone with an older app is still read`() {
    val old = javaClass.getResource("/wrist.json")!!.readText().replace(Regex("\"waits\": \\w+,"), "")
    assertFalse(old.contains("waits"))
    assertEquals(wrist, json.decodeFromString<Wrist>(old))
  }

  @Test fun `the last count stands, whichever side made it`() {
    val q = quests[1] // the phone counted it at 1000
    assertEquals(q.progress, day(Counts("2026-12-14").put(q.key, 1.0, 999)).count(q, noon), 0.0)
    assertEquals(1.0, day(Counts("2026-12-14").put(q.key, 1.0, 1001)).count(q, noon), 0.0)
    assertEquals(q.goal, day(Counts("2026-12-14").put(q.key, 9999.0, 1001)).count(q, noon), 0.0)
  }

  @Test fun `midnight brings the next day, whose quests wait for the phone, and what was counted stays behind`() {
    val counts = Counts("2026-12-14").put(quests[1].key, 5.0, noon)
    val next = day(counts, at("2026-12-15", "00:00"))
    assertEquals("2026-12-15", next.day.day)
    assertFalse(next.issued)
    assertEquals(0f, next.heat(at("2026-12-15", "00:00")))
    assertEquals("2026-12-15", next.counts.day)
    assertTrue("flown west, the day that was issued stays", day(counts, at("2026-12-13", "23:00")).issued)
    assertNull("after a week nobody opened the phone", today(wrist, counts, at("2026-12-21", "09:00"), zone))
    assertNull(today(null, counts, noon, zone))
  }

  @Test fun `a rest day has words and no number`() {
    val rest = day(now = at("2026-12-20", "09:00"))
    assertEquals("", rest.tally)
    assertEquals("Rest day", rest.words(noon).over)
    assertFalse(rest.cleared)
  }

  @Test fun `a timer adds what it ran, holds at its goal, and says when it ends`() {
    val q = quests.first { it.timed && !it.done }
    val counts = Counts("2026-12-14").put(q.key, 1.0, noon).copy(timer = Counts.Timer(q.key, noon))
    val today = day(counts)
    assertEquals(1.5, today.count(q, noon + 30_000), 1e-9)
    assertEquals("a hold waits for its start", 1.0, today.count(q, noon - 3000), 1e-9)
    assertEquals(q.goal, today.count(q, noon + 10_000_000), 0.0)
    assertEquals(Live(q, noon + ((q.goal - 1) * 60_000).toLong(), true), today.live)
    assertEquals("1:30 of ${q.amount}", today.progress(q, noon + 30_000))
  }

  @Test fun `a rest runs until its end, and nothing runs for a quest that is done`() {
    val q = quests[1]
    val counts = Counts("2026-12-14").put(q.key, 5.0, noon).copy(rest = Counts.Rest(q.key, noon + 45_000))
    assertEquals(Live(q, noon + 45_000, false), day(counts).live)
    assertNull(day(counts.copy(waiting = setOf(q.key))).live)
  }

  @Test fun `one that waits for signal is done here, and clears the day with the rest`() {
    val all = quests.drop(1).map { it.key }.toSet()
    val today = day(Counts("2026-12-14", waiting = all, streak = 13))
    assertTrue(today.cleared && today.waits(quests[1]) && !today.waits(quests[0]))
    assertEquals(Words("Day cleared", "13-day streak", "4 quests done"), today.words(noon))
    assertFalse(day(Counts("2026-12-14", waiting = all, paid = all)).waits(quests[1]))
    val held = quests[1].copy(done = true, waits = true)
    assertTrue("the phone holds it without signal: this watch may have some", day(Counts("2026-12-14", waiting = all)).waits(held))
    assertFalse(day(Counts("2026-12-14", waiting = all)).waits(held.copy(waits = false)))
  }

  @Test fun `the counts go to the phone with the names it reads, and what the server pays is read`() {
    assertEquals("""{"day":"2026-12-14","at":{"a b":3.0},"when":{"a b":7}}""", json.encodeToString(Counts("2026-12-14").put("a b", 3.0, 7)))
    val paid: Paid = json.decodeFromString("""{"xp":80,"stat":"str","statGain":0.25,"levels":[15],"points":3,"day":{"xp":60,"streak":13},"more":1}""")
    assertTrue(Prize("Push-ups", paid).hot)
    assertNotNull(paid.day)
    assertFalse(Prize("Push-ups", paid.copy(levels = emptyList(), day = null)).hot)
    assertEquals("14:05", clock(14 + 5 / 60.0))
  }
}
