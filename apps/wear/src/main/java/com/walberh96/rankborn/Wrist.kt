// What the phone sends (apps/mobile/src/lib/wrist.ts) and what this watch counted on top of it. The app, its tile and its
// complication share it. The Apple Watch has the same in targets/_shared/Wrist.swift: change the three together. The phone and
// the watch are updated on their own, so what is added from here on needs a default.
package com.walberh96.rankborn

import java.time.Instant
import java.time.ZoneId
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlinx.serialization.SerialName
import kotlinx.serialization.Serializable
import kotlinx.serialization.json.Json

val json = Json { ignoreUnknownKeys = true }

@Serializable data class Quest(
  /** The server's, and empty until the day is issued. `key` tells one from another always. */
  val id: String, val key: String, val name: String, val about: String, val amount: String,
  val timed: Boolean, val hold: Boolean, val goal: Double, val progress: Double,
  /** When it was counted on the phone, in milliseconds. */
  @SerialName("when") val countedAt: Double,
  val done: Boolean,
  /** The phone has it confirmed, and no signal to send it. */
  val waits: Boolean = false,
  val set: Int, val load: Int,
)

@Serializable data class Day(val day: String, val over: String, val title: String, val detail: String, val streak: Int, val quests: List<Quest>)

@Serializable data class Wrist(val level: Int, val xp: Double, val rest: Double, val days: List<Day>, val api: Api) {
  /** The way to the server without the phone: the person's pass, which lasts an hour. */
  @Serializable data class Api(val url: String, val key: String, val token: String, val until: Double)
}

/** What was done on this watch in one day, by quest. */
@Serializable data class Counts(
  val day: String = "",
  val at: Map<String, Double> = emptyMap(),
  @SerialName("when") val countedAt: Map<String, Long> = emptyMap(),
  val timer: Timer? = null,
  /** The pause between two sets of a quest. */
  val rest: Rest? = null,
  val paid: Set<String> = emptySet(),
  /** Confirmed, and not paid yet for want of signal. */
  val waiting: Set<String> = emptySet(),
  val streak: Int? = null,
) {
  @Serializable data class Timer(val key: String, val from: Long)
  @Serializable data class Rest(val key: String, val until: Long)
  fun put(key: String, n: Double, now: Long) = copy(at = at + (key to n), countedAt = countedAt + (key to now))
}

/** What runs now, and when it ends. */
data class Live(val quest: Quest, val end: Long, val timer: Boolean)

/** A day as it stands here: what the phone knew, and what was counted on this watch. The last one counted stands. */
class Today(val day: Day, val counts: Counts, /** False on a day the phone has not opened yet: its quests are known, and none can be done. */ val issued: Boolean) {
  val streak = counts.streak ?: day.streak

  fun isDone(q: Quest) = q.done || q.key in counts.paid || q.key in counts.waiting
  fun waits(q: Quest) = q.key !in counts.paid && (q.waits || q.key in counts.waiting && !q.done)
  fun count(q: Quest, now: Long): Double {
    if (isDone(q)) return q.goal
    val kept = if ((counts.countedAt[q.key] ?: 0) > q.countedAt) counts.at[q.key] ?: 0.0 else q.progress
    val ran = if (counts.timer?.key == q.key) max(0L, now - counts.timer.from) / 60_000.0 else 0.0
    return min(q.goal, kept + ran)
  }
  /** The day's effort, 0 to 1: the only heat there is. */
  fun heat(now: Long) = if (day.quests.isEmpty()) 0f else (day.quests.sumOf { count(it, now) / it.goal } / day.quests.size).toFloat()
  val confirmed = day.quests.count(::isDone)
  val next = day.quests.firstOrNull { !isDone(it) }
  val cleared = day.quests.isNotEmpty() && next == null
  /** "1/4", or nothing on a rest day. */
  val tally = if (day.quests.isEmpty()) "" else "$confirmed/${day.quests.size}"

  val live: Live? = quest(counts.timer?.key)?.let { Live(it, counts.timer!!.from + ((it.goal - count(it, counts.timer.from)) * 60_000).toLong(), true) }
    ?: quest(counts.rest?.key)?.let { Live(it, counts.rest!!.until, false) }
  private fun quest(key: String?) = day.quests.firstOrNull { it.key == key && !isDone(it) }

  fun words(now: Long): Words = next?.let { Words("Next", it.name, progress(it, now)) }
    ?: if (cleared) Words("Day cleared", "$streak-day streak", "${day.quests.size} quests done") else Words(day.over, day.title, day.detail)
  /** "20 of 40 reps", "12:34 of 33 min", or what it asks for while nothing is counted. */
  fun progress(q: Quest, now: Long): String {
    val n = count(q, now)
    return if (n == 0.0) q.amount else "${if (q.timed) clock(n) else n.roundToInt()} of ${q.amount}"
  }
}
data class Words(val over: String, val title: String, val detail: String)
/** What stands where no day is known. */
val nobody = Words("Rankborn", "Open the app", "on your phone first")

fun today(wrist: Wrist?, counts: Counts, now: Long, zone: ZoneId = ZoneId.systemDefault()): Today? {
  val first = wrist?.days?.firstOrNull() ?: return null
  val here = Instant.ofEpochMilli(now).atZone(zone).toLocalDate().toString()
  // A day once issued stays until the next one, as on the server: flying west brings no other back.
  val day = if (here <= first.day) first else wrist.days.firstOrNull { it.day == here } ?: return null
  return Today(day, if (counts.day == day.day) counts else Counts(day.day), issued = day === first)
}

/** Minutes as "14:05". */
fun clock(minutes: Double): String {
  val s = (minutes * 60).roundToInt()
  return "${s / 60}:${(s % 60).toString().padStart(2, '0')}"
}

/** What the server paid for one confirmation, as packages/rules/src/game.ts says it. */
@Serializable data class Paid(val xp: Int, val stat: String, val statGain: Double, val statRose: Int? = null, val levels: List<Int>, val points: Int, val day: Cleared? = null) {
  @Serializable data class Cleared(val xp: Int, val streak: Int)
}
/** What was paid and not seen yet. It can come after the wait for signal, with this app closed. */
@Serializable data class Prize(val name: String, val paid: Paid) {
  /** The heat of a cleared day or a new level. A quest alone stays cold. */
  val hot get() = paid.day != null || paid.levels.isNotEmpty()
}
