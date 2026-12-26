// On the watch face: the day's heat with the quests confirmed, or the next one in words. Seven days are written ahead, so at
// midnight it turns to the next day's quests by itself.
package com.walberh96.rankborn

import android.graphics.drawable.Icon
import androidx.compose.ui.graphics.toArgb
import androidx.wear.watchface.complications.data.ColorRamp
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationDataTimeline
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingTimelineComplicationDataSourceService
import androidx.wear.watchface.complications.datasource.TimeInterval
import androidx.wear.watchface.complications.datasource.TimelineEntry
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId

/** A day as it is told outside the app, from its midnight to the next. */
class Glance(val from: Long, val until: Long, today: Today) {
  val words = today.words(from)
  val tally = today.tally
  val heat = today.heat(from)
  val says = (if (tally.isEmpty()) "" else "${tally.replace("/", " of ")} quests done. ") + "${words.over}: ${words.title}, ${words.detail}"
  val open = today.issued && today.next != null
}
/** Today and the six days after it, as far as the phone wrote them. */
fun glances(now: Long = System.currentTimeMillis()): List<Glance> {
  fun midnight(day: LocalDate) = day.atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli()
  val first = Instant.ofEpochMilli(now).atZone(ZoneId.systemDefault()).toLocalDate()
  return (0L..6).mapNotNull { n ->
    val from = if (n == 0L) now else midnight(first.plusDays(n))
    Store.today(from)?.let { Glance(from, midnight(first.plusDays(n + 1)), it) }
  }
}

class Face : SuspendingTimelineComplicationDataSourceService() {
  override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationDataTimeline? {
    val none = data(request.complicationType, nobody, "", 0f, "Rankborn: open it on your phone first") ?: return null
    return ComplicationDataTimeline(none, glances().map {
      TimelineEntry(TimeInterval(Instant.ofEpochMilli(it.from), Instant.ofEpochMilli(it.until)), data(request.complicationType, it.words, it.tally, it.heat, it.says)!!)
    })
  }
  override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type, Words("Next", "Push-ups", "20 of 40 reps"), "2/4", 0.6f, "2 of 4 quests done. Next: Push-ups")

  private fun data(type: ComplicationType, words: Words, tally: String, heat: Float, says: String): ComplicationData? {
    fun image(id: Int) = MonochromaticImage.Builder(Icon.createWithResource(this, id)).build()
    val about = text(says)
    val mark = image(R.drawable.ic_mark)
    val tap = MainActivity.open(this, NEXT)
    // Without quests there is no number: the mark before the phone was opened, and the moon of a rest day.
    val icon = if (words === nobody) mark else image(R.drawable.ic_moon)
    return when (type) {
      ComplicationType.RANGED_VALUE -> RangedValueComplicationData.Builder(heat, 0f, 1f, about).setTapAction(tap)
        .setColorRamp(ColorRamp(ramp.map { it.second.toArgb() }.toIntArray(), interpolated = true))
        .apply { if (tally.isEmpty()) setMonochromaticImage(icon) else setText(text(tally)) }.build()
      ComplicationType.SHORT_TEXT -> ShortTextComplicationData.Builder(text(tally.ifEmpty { if (words === nobody) "Open" else "Rest" }), about).setTapAction(tap)
        .setMonochromaticImage(if (tally.isEmpty()) icon else mark).build()
      ComplicationType.LONG_TEXT -> LongTextComplicationData.Builder(text(words.detail), about).setTapAction(tap).setTitle(text(words.title)).setMonochromaticImage(mark).build()
      else -> null
    }
  }
  private fun text(s: String) = PlainComplicationText.Builder(s).build()
}
