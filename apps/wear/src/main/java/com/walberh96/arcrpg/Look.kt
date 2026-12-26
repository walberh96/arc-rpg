// The tokens of docs/design/arc-rpg.css and the few pieces every screen is made of. The ground is black, as a watch wants
// it, and the open arc of the mark goes around the glass.
package com.walberh96.arcrpg

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.CutCornerShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.MutableLongState
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawWithCache
import androidx.compose.ui.draw.drawWithContent
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.BlendMode
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.CompositingStrategy
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.compose.LocalLifecycleOwner
import androidx.lifecycle.repeatOnLifecycle
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.ColorScheme
import androidx.wear.compose.material3.EdgeButton
import androidx.wear.compose.material3.EdgeButtonSize
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.onehandedgesture.OneHandedGestureAction
import androidx.wear.compose.material3.onehandedgesture.oneHandedGesture
import androidx.wear.compose.material3.onehandedgesture.rememberOneHandedGestureConfiguration
import kotlinx.coroutines.delay

val void = Color(0xFF060B17); val raise = Color(0xFF13203C); val edge = Color(0xFF4F6FAE)
val ink = Color(0xFFEDF3FF); val ink2 = Color(0xFFAABBD9); val ember = Color(0xFF1C0D05)
val cold = Color(0xFF3F7BFF); val hot = Color(0xFFFFF1B8)
/** The thermal ramp, cold to hot: today's effort and nothing else. */
val ramp = listOf(0f to cold, 0.25f to Color(0xFF7A6CFF), 0.5f to Color(0xFFD44FB0), 0.72f to Color(0xFFFF6A3D), 0.9f to Color(0xFFFFB02E), 1f to hot)
val hotFace = Brush.verticalGradient(listOf(Color(0xFFFFD45E), Color(0xFFFF9A2E), Color(0xFFFF6A3D)))

val colours = ColorScheme(
  primary = ink, primaryDim = ink2, onPrimary = void, primaryContainer = raise, onPrimaryContainer = ink,
  secondary = ink2, onSecondary = void, secondaryContainer = raise, onSecondaryContainer = ink,
  surfaceContainerLow = void, surfaceContainer = raise, surfaceContainerHigh = raise,
  onSurface = ink, onSurfaceVariant = ink2, outline = edge, outlineVariant = edge, background = Color.Black, onBackground = ink,
)

/** The app's panel: two cut corners. */
val cut = CutCornerShape(topEnd = 10.dp, bottomStart = 10.dp)
val panelEdge = BorderStroke(1.dp, edge)

private const val SAME_WIDTH = "tnum"
val small = TextStyle(fontSize = 14.sp, fontFeatureSettings = SAME_WIDTH)
val strong = TextStyle(fontSize = 16.sp, fontWeight = FontWeight.SemiBold, fontFeatureSettings = SAME_WIDTH)
fun figure(size: Int) = TextStyle(fontSize = size.sp, fontWeight = FontWeight.Bold, fontFeatureSettings = SAME_WIDTH)

/** The mark's open arc, filled with the heat. It turns `sweep` degrees from `start`, where 0 is three o'clock. `still`: the
 *  wrist is down, and only the heat is lit. */
@Composable fun Arc(share: Float, width: Dp, modifier: Modifier = Modifier, start: Float = 180f, sweep: Float = 270f, still: Boolean = false) {
  Canvas(modifier) {
    val stroke = Stroke(width.toPx(), cap = StrokeCap.Round)
    val box = Size(size.minDimension - stroke.width, size.minDimension - stroke.width)
    val at = Offset((size.width - box.width) / 2, (size.height - box.height) / 2)
    // Past the end of the arc the ramp goes back to cold, for the round end at its start.
    val turn = sweep / 360
    val stops = ramp.map { (s, c) -> s * turn to c } + listOf((turn + 1) / 2 to hot, (turn + 1) / 2 + 0.01f to cold, 1f to cold)
    rotate(start) {
      if (!still) drawArc(edge.copy(alpha = 0.45f), 0f, sweep, false, at, box, style = stroke)
      if (share > 0) drawArc(Brush.sweepGradient(*stops.toTypedArray(), center = center), 0f, sweep * share, false, at, box, style = stroke)
    }
  }
}

/** A quest's effort as a bar. The track is a trough with an edge, so an empty one still shows. */
@Composable fun Heat(share: Float, modifier: Modifier = Modifier) {
  val shape = RoundedCornerShape(2.dp)
  Box(modifier.fillMaxWidth().height(7.dp).clip(shape).background(Color.Black).border(1.dp, edge, shape)) {
    Box(Modifier.fillMaxHeight().fillMaxWidth(share).drawWithCache {
      // The ramp belongs to the whole bar, not to what is filled of it.
      val whole = Brush.horizontalGradient(*ramp.toTypedArray(), endX = size.width / share.coerceAtLeast(0.001f))
      onDrawBehind { drawRect(whole) }
    })
  }
}

/** The system's button takes one flat colour: a white one, multiplied by the heat. */
private val heated = Modifier.graphicsLayer { compositingStrategy = CompositingStrategy.Offscreen }.drawWithContent {
  drawContent()
  drawRect(hotFace, blendMode = BlendMode.Modulate)
}

/** The one thing to do, at the foot of the glass. A double pinch does it too, on a watch that knows the gesture. */
@Composable fun BoxScope.Main(label: String, hot: Boolean = false, quiet: Boolean = false, enabled: Boolean = true, act: () -> Unit) {
  val pinch = rememberOneHandedGestureConfiguration(OneHandedGestureAction.Primary)
  val colours = when {
    hot -> ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = ember, disabledContainerColor = Color.White, disabledContentColor = ember)
    quiet -> ButtonDefaults.outlinedButtonColors(contentColor = ink)
    else -> ButtonDefaults.buttonColors(disabledContainerColor = ink2, disabledContentColor = void)
  }
  EdgeButton(
    onClick = act, enabled = enabled, buttonSize = EdgeButtonSize.Small, colors = colours, border = if (quiet) BorderStroke(1.5.dp, ink) else null,
    modifier = Modifier.align(Alignment.BottomCenter).oneHandedGesture(pinch, onGestureLabel = label) { if (enabled) act() }.then(if (hot) heated else Modifier),
  ) { Text(label, style = strong, maxLines = 1, overflow = TextOverflow.Ellipsis) }
}

/** The time now, told again every `every` milliseconds while the screen shows. */
@Composable fun rememberNow(every: Long): MutableLongState {
  val now = remember { mutableLongStateOf(System.currentTimeMillis()) }
  val screen = LocalLifecycleOwner.current
  LaunchedEffect(every, screen) {
    screen.repeatOnLifecycle(Lifecycle.State.STARTED) {
      while (true) {
        now.longValue = System.currentTimeMillis()
        delay(every - now.longValue % every)
      }
    }
  }
  return now
}
