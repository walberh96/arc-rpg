// One quest on the wrist: a tap adds a set or runs the timer, and when the count is in the arc is full and it confirms.
package com.walberh96.rankborn

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.ComponentActivity
import androidx.activity.compose.LocalActivity
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.focusable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.text.BasicText
import androidx.compose.foundation.text.TextAutoSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.wear.compose.foundation.requestFocusOnHierarchyActive
import androidx.wear.compose.material3.AlertDialog
import androidx.wear.compose.material3.AlertDialogDefaults
import androidx.wear.compose.material3.Dialog
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.IconButton
import androidx.wear.compose.material3.Picker
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.TimeTextDefaults
import androidx.wear.compose.material3.rememberPickerState
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.min
import kotlin.math.roundToInt
import kotlinx.coroutines.launch

@Composable fun QuestScreen(key: String, close: () -> Unit) {
  val today = Store.today()
  val q = today?.day?.quests?.firstOrNull { it.key == key }
  if (q == null) return LaunchedEffect(Unit) { close() } // a new day came
  Quest(q, today, close)
}

@Composable private fun Quest(q: Quest, today: Today, close: () -> Unit) {
  val feel = LocalHapticFeedback.current
  val scope = rememberCoroutineScope()
  var dim by remember { mutableStateOf(false) }
  val live = today.live?.takeIf { it.quest.key == q.key }
  val tick = rememberNow(if (live == null || dim) 60_000 else 250)
  WristDown { dim = it; tick.longValue = System.currentTimeMillis() }
  val now = maxOf(tick.longValue, today.counts.countedAt[q.key] ?: 0)

  var past by rememberSaveable { mutableStateOf(doubleArrayOf()) } // the sets added here
  var size by rememberSaveable { mutableIntStateOf(q.set) }
  var sizing by remember { mutableStateOf(false) }
  var busy by remember { mutableStateOf(false) }
  var note by remember { mutableStateOf<Note?>(null) }

  val n = today.count(q, now)
  val ready = n >= q.goal - 1e-9
  val resting = live != null && !live.timer
  /** The seconds left to get in position before a hold starts. */
  val lead = today.counts.timer?.takeIf { it.key == q.key && it.from > now }?.let { ceil((it.from - now) / 1000.0).toInt() }
  val set = min(size, (q.goal - n).roundToInt())

  DisposableEffect(q.key) {
    MainActivity.onQuest = q.key
    LiveService.dismiss()
    onDispose { if (MainActivity.onQuest == q.key) MainActivity.onQuest = null }
  }
  val asking = askFirst()

  fun add() {
    val to = n + set
    past += set.toDouble()
    Store.reps(q, to, rest = to < q.goal)
    feel.performHapticFeedback(if (to < q.goal) HapticFeedbackType.ContextClick else HapticFeedbackType.Confirm)
  }
  fun undo() {
    Store.reps(q, (Store.count(q) - past.last()).coerceAtLeast(0.0), rest = false)
    past = past.dropLast(1).toDoubleArray()
    feel.performHapticFeedback(HapticFeedbackType.ContextClick)
  }
  fun toggle() {
    if (live != null) Store.pause(q) else Store.start(q)
    feel.performHapticFeedback(if (live != null) HapticFeedbackType.ToggleOff else HapticFeedbackType.ToggleOn)
  }
  fun confirm() {
    busy = true
    scope.launch {
      val answer = Store.confirm(q)
      busy = false
      when (answer) {
        Answer.Paid -> feel.performHapticFeedback(HapticFeedbackType.Confirm) // the reward opens over everything
        Answer.Done -> close()
        Answer.Waiting -> {
          feel.performHapticFeedback(HapticFeedbackType.Confirm)
          note = Note("Saved on your watch", if (Store.hasPass) "There is no signal: the System pays when it is back, and it has to be before midnight." else "Open Rankborn on your phone before midnight, and the System pays it.")
        }
        is Answer.Refused -> { feel.performHapticFeedback(HapticFeedbackType.Reject); note = Note("Not paid", answer.why) }
      }
    }
  }

  val figure = lead?.toString() ?: if (!q.timed) "${n.roundToInt()}" else if (dim && live != null) "${clock(n).substringBefore(':')}:––" else clock(n)
  // On a small watch with large letters the number comes first: the clock and what only informs leave their room to it.
  val tight = LocalConfiguration.current.screenHeightDp / LocalDensity.current.fontScale < 180
  val hint = when {
    ready -> "The ${if (q.timed) "time" else "count"} is in."
    lead != null -> "Get in position"
    resting -> if (dim) "Resting" else "Rest ${clock((live.end - now).coerceAtLeast(0) / 60_000.0)}"
    n == 0.0 && q.load > 0 -> "A weight you could lift ${q.load} times"
    tight -> null
    q.timed -> q.about
    else -> "Sets of $size"
  }
  val label = when {
    busy -> "Confirming…"
    ready -> "Confirm"
    q.timed -> if (live != null) "Pause" else if (n > 0) "Go on" else "Start"
    resting -> "Skip rest"
    else -> "Add $set"
  }

  val sizes = remember(q) { ((step(q)..q.goal.roundToInt() step step(q)) + q.set).distinct().sorted() }
  fun turn(by: Int) {
    val to = sizes[(sizes.indexOf(size) + by).coerceIn(sizes.indices)]
    if (to != size) { size = to; feel.performHapticFeedback(HapticFeedbackType.SegmentFrequentTick) }
  }
  // The arc has the clock and the way out under it, so the scaffold draws neither.
  ScreenScaffold(timeText = {}, modifier = if (q.timed || ready) Modifier else Modifier.crown(::turn)) {
    Arc((n / q.goal).toFloat(), 7.dp, Modifier.fillMaxSize().padding(2.dp), start = 139f, sweep = 262f, still = dim) // open at the button
    Column(Modifier.fillMaxSize().padding(top = if (tight) 24.dp else 13.dp, bottom = FOOT.dp), horizontalAlignment = Alignment.CenterHorizontally) {
      if (!tight) Text(TimeTextDefaults.rememberTimeSource(TimeTextDefaults.timeFormat()).currentTime(), style = small.copy(fontSize = 13.sp), color = ink2)
      Text(q.name, Modifier.fillMaxWidth(0.72f), style = strong, textAlign = TextAlign.Center, maxLines = 1, overflow = TextOverflow.Ellipsis)
      Row(Modifier.weight(1f).fillMaxWidth().padding(horizontal = 12.dp), Arrangement.Center, Alignment.CenterVertically) {
        val counting = !q.timed && !busy && !dim
        Side(R.drawable.ic_undo, "Undo", counting && past.isNotEmpty(), ::undo)
        Box(Modifier.weight(1f).fillMaxHeight(), Alignment.Center) {
          BasicText(figure, style = figure(72).copy(color = ink, textAlign = TextAlign.Center), maxLines = 1, autoSize = TextAutoSize.StepBased(minFontSize = 24.sp, maxFontSize = 72.sp, stepSize = 2.sp))
        }
        Side(R.drawable.ic_size, "Reps in a set: $size", counting && !ready) { sizing = true }
      }
      Text("of ${q.amount}", style = strong)
      if (hint != null) Text(hint, Modifier.fillMaxWidth(0.86f), style = small.copy(fontSize = 13.sp), color = ink2, textAlign = TextAlign.Center, maxLines = 2)
    }
    if (!dim) Main(label, hot = ready, quiet = resting && !ready, enabled = !busy) { if (ready) confirm() else if (resting) Store.skipRest() else asking { if (q.timed) toggle() else add() } }
  }

  Dialog(sizing, { sizing = false }) { Sizer(sizes, size) { size = it; sizing = false } }
  AlertDialog(
    note != null, { note = null }, title = { Text(note?.title ?: "", style = strong) }, text = { Text(note?.text ?: "", style = small, color = ink2) },
    edgeButton = { AlertDialogDefaults.EdgeButton({ note = null; if (Store.today()?.isDone(q) != false) close() }) },
  )
}

/** With the wrist down the screen stays, dark and still: told here when that starts and ends, and once a minute while it lasts.
 *  Compose for Wear OS has its own way, rememberAmbientModeManager, which stops the app on a watch without the newest system library. */
@Composable private fun WristDown(tell: (Boolean) -> Unit) {
  val activity = LocalActivity.current as ComponentActivity
  DisposableEffect(activity) {
    val observer = AmbientLifecycleObserver(activity, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
      override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) = tell(true)
      override fun onUpdateAmbient() = tell(true)
      override fun onExitAmbient() = tell(false)
    })
    activity.lifecycle.addObserver(observer)
    onDispose { activity.lifecycle.removeObserver(observer); observer.onPause(activity); observer.onStop(activity); observer.onDestroy(activity) }
  }
}

private class Note(val title: String, val text: String)
/** What the main button takes of the glass, with the air around it. */
private const val FOOT = 62
private fun step(q: Quest) = if (q.goal >= 50) 5 else 1

/** A small button beside the number. Its place is kept when it does not show, so the number does not move. */
@Composable private fun Side(icon: Int, says: String, shows: Boolean, act: () -> Unit) = Box(Modifier.size(48.dp)) {
  if (shows) IconButton(act, Modifier.size(48.dp)) { Icon(painterResource(icon), says, Modifier.size(24.dp), tint = ink) }
}

/** The bezel or the crown sizes the set. A bezel clicks, one event each; a crown runs, and a step is some of it. */
@Composable private fun Modifier.crown(turn: (Int) -> Unit): Modifier {
  val clicks = LocalContext.current.packageManager.hasSystemFeature("android.hardware.rotaryencoder.lowres")
  val step = with(LocalDensity.current) { 32.dp.toPx() }
  var turned by remember { mutableFloatStateOf(0f) }
  return onRotaryScrollEvent {
    turned += it.verticalScrollPixels
    if (clicks || abs(turned) >= step) { turn(if (turned > 0) 1 else -1); turned = 0f }
    true
  }.requestFocusOnHierarchyActive().focusable()
}

/** The same by touch. */
@Composable private fun Sizer(sizes: List<Int>, size: Int, chosen: (Int) -> Unit) {
  val state = rememberPickerState(sizes.size, sizes.indexOf(size).coerceAtLeast(0), shouldRepeatOptions = false)
  val at by remember { derivedStateOf { state.selectedOptionIndex } }
  ScreenScaffold(timeText = {}) {
    Column(Modifier.fillMaxSize().padding(top = 22.dp, bottom = FOOT.dp), horizontalAlignment = Alignment.CenterHorizontally) {
      Text("Reps in a set", style = strong)
      Picker(state, { "${sizes[at]} reps" }, Modifier.weight(1f).fillMaxWidth(0.6f)) { i ->
        Text("${sizes[i]}", style = figure(if (i == at) 40 else 28), color = if (i == at) ink else ink2)
      }
    }
    Main("Set") { chosen(sizes[at]) }
  }
}

/** Asks, once and before anything runs, whether this watch may say that a timer or a rest is over. Without it, that is still felt. */
@Composable private fun askFirst(): (() -> Unit) -> Unit {
  val context = LocalContext.current
  var then by remember { mutableStateOf<(() -> Unit)?>(null) }
  val launcher = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { then?.invoke(); then = null }
  return { act ->
    if (Build.VERSION.SDK_INT < 33 || Store.asked || context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) act()
    else { Store.asked = true; then = act; launcher.launch(Manifest.permission.POST_NOTIFICATIONS) }
  }
}
