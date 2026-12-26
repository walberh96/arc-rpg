// The day on the wrist: the heat, the four quests, and each of them being done (QuestScreen.kt).
package com.walberh96.rankborn

import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxScope
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ColumnScope
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.core.splashscreen.SplashScreen.Companion.installSplashScreen
import androidx.navigation.NavHostController
import androidx.wear.compose.foundation.lazy.TransformingLazyColumn
import androidx.wear.compose.foundation.lazy.TransformingLazyColumnItemScope
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberTransformingLazyColumnState
import androidx.wear.compose.material3.AppScaffold
import androidx.wear.compose.material3.Button
import androidx.wear.compose.material3.ButtonDefaults
import androidx.wear.compose.material3.Dialog
import androidx.wear.compose.material3.Icon
import androidx.wear.compose.material3.MaterialTheme
import androidx.wear.compose.material3.OpenOnPhoneDialog
import androidx.wear.compose.material3.OpenOnPhoneDialogDefaults
import androidx.wear.compose.material3.ScreenScaffold
import androidx.wear.compose.material3.SurfaceTransformation
import androidx.wear.compose.material3.Text
import androidx.wear.compose.material3.lazy.TransformationSpec
import androidx.wear.compose.material3.lazy.rememberTransformationSpec
import androidx.wear.compose.material3.lazy.transformedHeight
import androidx.wear.compose.material3.openOnPhoneDialogCurvedText
import androidx.wear.compose.navigation.SwipeDismissableNavHost
import androidx.wear.compose.navigation.composable
import androidx.wear.compose.navigation.rememberSwipeDismissableNavController
import kotlinx.coroutines.launch

/** The first quest that is not done, for whoever opens the app from outside and names none. */
const val NEXT = "next"

class MainActivity : ComponentActivity() {
  override fun onCreate(savedInstanceState: Bundle?) {
    installSplashScreen()
    super.onCreate(savedInstanceState)
    if (savedInstanceState == null) Store.wanted = intent.getStringExtra(QUEST)
    setContent { MaterialTheme(colorScheme = colours) { Home() } }
  }
  override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); intent.getStringExtra(QUEST)?.let { Store.wanted = it } }
  override fun onStart() {
    super.onStart()
    shows = true
    LiveService.follow() // a timer goes on after a restart of the watch or an update of the app
    Phone.watch()
    Store.scope.launch { Store.wake() }
  }
  override fun onStop() { super.onStop(); shows = false; Phone.unwatch() }

  companion object {
    const val QUEST = "quest"
    /** Whether the person has the app in front, and which quest. */
    var shows = false
      private set
    var onQuest: String? = null

    /** A tap outside the app that opens a quest. */
    fun open(from: Context, quest: String): PendingIntent = PendingIntent.getActivity(
      from, quest.hashCode(), Intent(from, MainActivity::class.java).putExtra(QUEST, quest),
      PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
    )
  }
}

@Composable private fun Home() {
  val nav = rememberSwipeDismissableNavController()
  fun NavHostController.quest(key: String) = navigate("quest/${Uri.encode(key)}") { popUpTo("day") }
  AppScaffold {
    SwipeDismissableNavHost(nav, startDestination = "day") {
      composable("day") { DayScreen { nav.quest(it) } }
      composable("quest/{key}") { QuestScreen(it.arguments?.getString("key") ?: "") { nav.popBackStack("day", inclusive = false) } }
    }
    val wanted = Store.wanted
    LaunchedEffect(wanted) {
      if (wanted == null) return@LaunchedEffect
      Store.wanted = null
      val today = Store.today()?.takeIf { it.issued }
      (if (wanted == NEXT) today?.next else today?.day?.quests?.firstOrNull { it.key == wanted && !today.isDone(it) })?.let { nav.quest(it.key) }
    }
    val prize = Store.prize
    val last = remember { arrayOfNulls<Prize>(1) }.also { if (prize != null) it[0] = prize } // what leaves the screen is still drawn
    Dialog(visible = prize != null, onDismissRequest = { Store.seen(); nav.popBackStack("day", inclusive = false) }) {
      last[0]?.let { Reward(it) { Store.seen(); nav.popBackStack("day", inclusive = false) } }
    }
  }
}

@Composable private fun DayScreen(open: (String) -> Unit) {
  val now by rememberNow(60_000) // a minute shows a timer that runs, and midnight the next day
  val today = Store.today(now) ?: return Message(if (Store.wrist == null) "Rankborn" else "A new day")
  val list = rememberTransformingLazyColumnState()
  val shape = rememberTransformationSpec()
  // The first and the last thing keep clear of the round corners, on a watch of any size.
  val room = LocalConfiguration.current.screenHeightDp.dp
  ScreenScaffold(list, contentPadding = PaddingValues(horizontal = room * 0.07f, vertical = room * 0.16f)) { padding ->
    TransformingLazyColumn(state = list, contentPadding = padding) {
      item { Header(today, now) }
      if (today.day.quests.isEmpty()) item {
        Panel(shape, enabled = false) { Text(today.day.over, style = strong); Text("${today.day.title}. ${today.day.detail}.", style = small, color = ink2) }
      }
      items(today.day.quests, key = { it.key }) { q ->
        val done = today.isDone(q)
        Panel(shape, enabled = today.issued && !done, onClick = { open(q.key) }) {
          Row(verticalAlignment = Alignment.CenterVertically) {
            Text(q.name, Modifier.weight(1f), style = strong, color = if (done) ink2 else ink)
            if (done) Icon(painterResource(R.drawable.ic_check), null, Modifier.size(20.dp), tint = ink)
          }
          Text(if (today.waits(q)) "Waiting for signal" else if (done) "Done" else today.progress(q, now), style = small, color = ink2)
          Heat((today.count(q, now) / q.goal).toFloat(), Modifier.padding(top = 4.dp))
        }
      }
      if (!today.issued && today.day.quests.isNotEmpty()) item { Text("They start when your phone opens the day.", Modifier.padding(horizontal = 16.dp), ink2, textAlign = TextAlign.Center, style = small) }
    }
  }
}

@Composable private fun Header(today: Today, now: Long) {
  val level = Store.wrist?.level ?: 1
  val words = today.words(now)
  Row(
    Modifier.fillMaxWidth().padding(bottom = 6.dp).clearAndSetSemantics { contentDescription = "Level $level. ${words.over}: ${words.title}, ${words.detail}" },
    Arrangement.spacedBy(12.dp, Alignment.CenterHorizontally), Alignment.CenterVertically,
  ) {
    Box(Modifier.size(64.dp), Alignment.Center) {
      Arc(today.heat(now), 7.dp, Modifier.fillMaxSize())
      if (today.tally.isEmpty()) Icon(painterResource(R.drawable.ic_moon), null) else Text(today.tally, style = figure(18))
    }
    Column {
      Text("Level", style = small, color = ink2)
      Text("$level", style = figure(32))
      Text(if (today.cleared) "Day cleared" else if (today.streak == 0) "No streak yet" else "${today.streak}-day streak", style = small, color = ink2)
    }
  }
}

@Composable private fun TransformingLazyColumnItemScope.Panel(shape: TransformationSpec, enabled: Boolean, onClick: () -> Unit = {}, content: @Composable ColumnScope.() -> Unit) = Button(
  onClick, Modifier.fillMaxWidth().transformedHeight(this, shape), enabled = enabled, shape = cut, border = panelEdge, transformation = SurfaceTransformation(shape),
  // A quest that is done keeps its contrast: it is read as much as the others.
  colors = ButtonDefaults.buttonColors(containerColor = raise, contentColor = ink, disabledContainerColor = raise, disabledContentColor = ink),
) { Column(Modifier.fillMaxWidth(), content = content) }

/** Before there is a day to show: it comes from the phone, so the way there is one tap. */
@Composable private fun Message(title: String) {
  val scope = rememberCoroutineScope()
  var sent by remember { mutableStateOf(false) }
  var alone by remember { mutableStateOf(false) }
  Page(foot = { Main("Open it") { scope.launch { if (Phone.open()) sent = true else alone = true } } }) {
    Text(title, style = strong, textAlign = TextAlign.Center)
    Text(if (alone) "Your phone is not near. Open Rankborn there, and the day's quest shows here." else "Open Rankborn on your phone, and the day's quest shows here.", style = small, color = ink2, textAlign = TextAlign.Center)
  }
  val style = OpenOnPhoneDialogDefaults.curvedTextStyle
  OpenOnPhoneDialog(sent, { sent = false }, curvedText = { openOnPhoneDialogCurvedText("Look at your phone", style) })
}

/** A few centred lines over the main button. They scroll when the person's letters are large. */
@Composable fun Page(foot: @Composable BoxScope.() -> Unit, content: @Composable ColumnScope.() -> Unit) {
  val list = rememberTransformingLazyColumnState()
  val room = LocalConfiguration.current.screenHeightDp.dp
  ScreenScaffold(list, edgeButton = foot, contentPadding = PaddingValues(horizontal = room * 0.12f, vertical = room * 0.13f)) { padding ->
    TransformingLazyColumn(state = list, contentPadding = padding) {
      item { Column(Modifier.fillMaxWidth(), Arrangement.spacedBy(4.dp), Alignment.CenterHorizontally, content) }
    }
  }
}

/** What the System paid: the largest thing that happened, and the rest under it. */
@Composable private fun Reward(prize: Prize, close: () -> Unit) {
  val paid = prize.paid
  val stat = mapOf("str" to "Strength", "cor" to "Core", "agi" to "Agility", "sta" to "Stamina")[paid.stat] ?: ""
  val (label, figure, under) = when {
    paid.levels.isNotEmpty() -> Triple("Level", "${paid.levels.last()}", "${paid.points} stat points to place, on your phone")
    paid.day != null -> Triple("Day cleared", "${paid.day.streak}", "day streak")
    else -> Triple(prize.name, "+${paid.xp}", "XP")
  }
  Page(foot = { Main("Done", hot = prize.hot, act = close) }) {
    Text(label, style = strong, textAlign = TextAlign.Center)
    Text(figure, style = figure(48), color = if (prize.hot) hot else ink)
    Text(under, style = strong, textAlign = TextAlign.Center)
    if (prize.hot) Line("XP", "+${paid.xp}")
    if (paid.statRose != null) Line("$stat rose to", "${paid.statRose}") else Line(stat, if (paid.statGain > 0) "+${Math.round(paid.statGain * 100)}%" else "stays")
    if (paid.levels.isNotEmpty() && paid.day != null) Line("Day cleared", "${paid.day.streak} days")
  }
}
@Composable private fun Line(left: String, right: String) = Row(Modifier.fillMaxWidth().semantics(mergeDescendants = true) {}) {
  Text(left, Modifier.weight(1f), style = small)
  Text(right, style = small.merge(strong).copy(fontSize = small.fontSize))
}
