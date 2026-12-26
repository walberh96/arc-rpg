// The tile, one swipe from the watch face: the day's heat, the next quest, and the way to it.
package com.walberh96.rankborn

import android.content.ComponentName
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.toArgb
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders
import androidx.wear.protolayout.DimensionBuilders.degrees
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.DimensionBuilders.weight
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.LayoutElementBuilders.Arc
import androidx.wear.protolayout.LayoutElementBuilders.ArcLine
import androidx.wear.protolayout.LayoutElementBuilders.LayoutElement
import androidx.wear.protolayout.TypeBuilders.FloatProp
import androidx.wear.protolayout.layout.box
import androidx.wear.protolayout.layout.column
import androidx.wear.protolayout.layout.row
import androidx.wear.protolayout.layout.spacer
import androidx.wear.protolayout.material3.ColorScheme
import androidx.wear.protolayout.material3.MaterialScope
import androidx.wear.protolayout.material3.Typography
import androidx.wear.protolayout.material3.primaryLayout
import androidx.wear.protolayout.material3.text
import androidx.wear.protolayout.material3.textEdgeButton
import androidx.wear.protolayout.modifiers.LayoutModifier
import androidx.wear.protolayout.modifiers.clickable
import androidx.wear.protolayout.modifiers.contentDescription
import androidx.wear.protolayout.types.argb
import androidx.wear.protolayout.types.layoutString
import androidx.wear.tiles.Material3TileService
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.tile
import androidx.wear.tiles.timeInterval
import androidx.wear.tiles.timeline
import androidx.wear.tiles.timelineEntry
import kotlin.time.Duration.Companion.milliseconds

private val Color.tile get() = toArgb().argb

class TodayTile : Material3TileService(
  allowDynamicTheme = false,
  defaultColorScheme = ColorScheme(primary = ink.tile, onPrimary = void.tile, onSurface = ink.tile, onSurfaceVariant = ink2.tile, onBackground = ink.tile, background = Color.Black.tile),
) {
  override suspend fun MaterialScope.tileResponse(requestParams: RequestBuilders.TileRequest): TileBuilders.Tile = tile(
    timeline(
      timelineEntry(face(nobody, "", 0f, "Rankborn: open it on your phone first", "Open")),
      *glances().map { timelineEntry(face(it.words, it.tally, it.heat, it.says, if (it.open) "Do it" else "Open"), timeInterval(it.from.milliseconds, it.until.milliseconds)) }.toTypedArray(),
    ),
  )

  private fun MaterialScope.face(words: Words, tally: String, heat: Float, says: String, go: String): LayoutElement {
    val open = clickable(
      ActionBuilders.launchAction(ComponentName(this@TodayTile, MainActivity::class.java), mapOf(MainActivity.QUEST to ActionBuilders.stringExtra(NEXT))), id = "open",
    )
    return primaryLayout(
      titleSlot = { text((if (tally.isEmpty()) "Rankborn" else words.over).layoutString, typography = Typography.TITLE_SMALL, color = ink2.tile) },
      mainSlot = {
        row(
          width = expand(), height = expand(), modifier = LayoutModifier.contentDescription(says), verticalAlignment = LayoutElementBuilders.VERTICAL_ALIGN_CENTER,
          contents = arrayOf(
            box(width = dp(68f), height = dp(68f), contents = arrayOf(arc(1f, null), arc(heat, ramp), if (tally.isEmpty()) spacer() else text(tally.layoutString, typography = Typography.NUMERAL_EXTRA_SMALL, color = ink.tile))),
            spacer(width = dp(8f)),
            column(
              width = weight(1f), horizontalAlignment = LayoutElementBuilders.HORIZONTAL_ALIGN_START,
              contents = arrayOf(
                text(words.title.layoutString, typography = Typography.TITLE_MEDIUM, color = ink.tile, maxLines = 2, alignment = LayoutElementBuilders.TEXT_ALIGN_START),
                text(words.detail.layoutString, typography = Typography.BODY_SMALL, color = ink2.tile, maxLines = 2, alignment = LayoutElementBuilders.TEXT_ALIGN_START),
              ),
            ),
          ),
        )
      },
      bottomSlot = { textEdgeButton(open) { text(go.layoutString) } },
      onClick = open,
    )
  }

  /** The day's arc: its track, or the heat over it. */
  private fun arc(share: Float, colours: List<Pair<Float, Color>>?): LayoutElement {
    val line = ArcLine.Builder().setThickness(dp(7f)).setLength(degrees(270 * share))
    if (colours == null) line.setColor(ColorBuilders.argb(edge.copy(alpha = 0.45f).toArgb()))
    else line.setColor(ColorBuilders.argb(ramp.last { it.first <= share }.second.toArgb())) // for a watch that draws no gradient there
      .setBrush(ColorBuilders.SweepGradient.Builder(*colours.map { (at, c) -> ColorBuilders.ColorStop.Builder(ColorBuilders.argb(c.toArgb()), FloatProp.Builder(at).build()).build() }.toTypedArray()).setEndAngle(degrees(270f)).build())
    return Arc.Builder().setAnchorAngle(degrees(270f)).setAnchorType(LayoutElementBuilders.ARC_ANCHOR_START).addContent(line.build()).build()
  }
}
