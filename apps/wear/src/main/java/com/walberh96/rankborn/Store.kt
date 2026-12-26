// The watch's side of the game: what the phone sent, what is counted here, and the ways to confirm it. It pays nothing.
package com.walberh96.rankborn

import android.annotation.SuppressLint
import android.app.Application
import android.app.job.JobInfo
import android.app.job.JobParameters
import android.app.job.JobScheduler
import android.app.job.JobService
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.setValue
import androidx.core.content.edit
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import kotlin.time.Duration.Companion.seconds
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.MainScope
import kotlinx.coroutines.async
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import kotlinx.serialization.Serializable

class Rankborn : Application() {
  override fun onCreate() { super.onCreate(); Store.open(this) }
}

sealed interface Answer {
  data object Paid : Answer
  /** It was paid already: by the phone, or by an answer that got lost on the way here. */
  data object Done : Answer
  data object Waiting : Answer
  data class Refused(val why: String) : Answer
}

/** Everything here runs on the main thread. */
@SuppressLint("StaticFieldLeak") // the application, which lives as long as this
object Store {
  lateinit var app: Context
    private set
  /** What was begun goes on with the screen gone. */
  val scope = MainScope()

  var wrist by mutableStateOf<Wrist?>(null)
    private set
  var counts by mutableStateOf(Counts())
    private set
  var prize by mutableStateOf<Prize?>(null)
    private set
  /** The quest to open, by its key, asked for from outside: a notice, the tile, the watch face. */
  var wanted by mutableStateOf<String?>(null)

  private val kept get() = app.getSharedPreferences("kept", Context.MODE_PRIVATE)
  private inline fun <reified T> read(key: String): T? = kept.getString(key, null)?.let { runCatching { json.decodeFromString<T>(it) }.getOrNull() }
  private inline fun <reified T> write(key: String, value: T?) = kept.edit { putString(key, value?.let { json.encodeToString(it) }) }

  /** Whether the person was asked about notices. */
  var asked: Boolean
    get() = read("asked") ?: false
    set(yes) = write("asked", yes)

  fun open(context: Context) {
    app = context
    wrist = read("wrist")
    counts = read("counts") ?: Counts()
    prize = read("prize")
  }

  fun today(now: Long = System.currentTimeMillis()): Today? = today(wrist, counts, now)

  /** Something changed: the face, the tile and what runs outside the app follow. */
  private inline fun edit(change: () -> Unit) {
    val ran = today()?.live
    change()
    redraw()
    if (today()?.live != ran) LiveService.follow()
  }
  fun redraw() {
    ComplicationDataSourceUpdateRequester.create(app, ComponentName(app, Face::class.java)).requestUpdateAll()
    TileService.getUpdater(app).requestUpdate(TodayTile::class.java)
  }

  // The phone

  /** Asks the phone for the day, which runs its app there, behind. Without it, what is kept here stands. */
  suspend fun wake() {
    if (waking) return
    waking = true
    try {
      if (wrist == null) Phone.kept()?.let(::take)
      Phone.ask("{}", within = 30.seconds)?.let { Phone.sent(it.toByteArray()) }?.let { take(it, asked = true) }
    } finally { waking = false }
    retry()
  }
  private var waking = false

  /** What the phone sent. It comes by two ways, so one that was overtaken is dropped; its answer to this watch is always the last word. */
  fun take(sent: Sent, asked: Boolean = false) {
    if (!asked && sent.at < (read<Double>("at") ?: 0.0)) return
    write("at", sent.at)
    edit {
      wrist = runCatching { json.decodeFromString<Wrist>(sent.wrist) }.getOrNull() // an empty one: nobody is signed in on the phone
      write("wrist", wrist)
    }
    if (waits) later() // confirmed on a phone without signal, and this watch may have some
  }

  // Counting

  private fun change(next: (Counts) -> Counts) {
    val today = today() ?: return
    if (!today.issued) return
    edit {
      counts = next(today.counts) // on a new day, empty
      write("counts", counts)
    }
    scope.launch { Phone.put("/counts", json.encodeToString(counts)) } // as it is counted, or when the phone comes near
  }
  /** Keeps a count. One thing runs at a time: what a timer before it ran goes into its quest's. */
  private fun set(q: Quest, n: Double, timer: Counts.Timer? = null, rest: Counts.Rest? = null) {
    val now = System.currentTimeMillis()
    val before = today()?.let { t -> t.live?.takeIf { it.timer && it.quest.key != q.key }?.quest?.let { it.key to t.count(it, now) } }
    change { c -> (before?.let { (key, ran) -> c.put(key, ran, now) } ?: c).put(q.key, n, now).copy(timer = timer, rest = rest) }
  }
  fun count(q: Quest) = today()?.count(q, System.currentTimeMillis()) ?: 0.0
  /** Reps, and the rest after them unless they are the last. */
  fun reps(q: Quest, n: Double, rest: Boolean) =
    set(q, n, rest = if (rest) Counts.Rest(q.key, System.currentTimeMillis() + ((wrist?.rest ?: 45.0) * 1000).toLong()) else null)
  fun skipRest() = change { it.copy(rest = null) }
  fun start(q: Quest) = set(q, count(q), timer = Counts.Timer(q.key, System.currentTimeMillis() + if (q.hold) 3000 else 0)) // time to get in position
  fun pause(q: Quest) = set(q, count(q))
  /** What runs came to its end. */
  fun finish(live: Live) = if (live.timer) set(live.quest, live.quest.goal) else skipRest()

  // Confirming

  suspend fun confirm(q: Quest): Answer = scope.async {
    pause(q)
    change { it.copy(waiting = it.waiting + q.key) } // kept before it is sent: this app can be closed before there is an answer
    pay(q) ?: Answer.Waiting.also { leave(q) }
  }.await()

  /** What waits goes again: when the app opens, when the phone comes near, and when there is signal. The server pays a
   *  quest once, however many times it is told. */
  suspend fun retry() {
    if (retrying) return
    retrying = true
    try { today()?.let { t -> t.day.quests.filter(t::waits).forEach { pay(it) } } } finally { retrying = false }
  }
  private var retrying = false
  val waits get() = today()?.let { t -> t.day.quests.any(t::waits) } ?: false

  /** The server first, then the phone. null when neither can be reached. */
  private suspend fun pay(q: Quest): Answer? {
    val direct = viaServer(q)
    val answer = direct ?: viaPhone(q)
    when (answer) {
      Answer.Paid, Answer.Done -> change { it.copy(paid = it.paid + q.key) }
      Answer.Waiting -> {} // the phone has it, and no signal
      is Answer.Refused -> change { it.copy(waiting = it.waiting - q.key) }
      null -> {}
    }
    if (direct != null) scope.launch { wake() } // the phone catches up, and answers with the level and the days as they are now
    return answer
  }

  @Serializable private data class Told(val paid: String? = null, val refused: String? = null, val waiting: Boolean = false)
  private suspend fun viaPhone(q: Quest): Answer? {
    val said = Phone.ask(json.encodeToString(Confirmed(q.id, q.goal)), within = 10.seconds) ?: return null
    val told = runCatching { json.decodeFromString<Told>(said) }.getOrNull() ?: return null
    return when {
      told.paid != null -> won(q, json.decodeFromString(told.paid))
      told.refused != null -> Answer.Refused(told.refused)
      told.waiting -> Answer.Waiting
      else -> Answer.Done
    }
  }

  /** Whether this watch can still ask the server by itself. The phone renews the pass each time its app opens. */
  val hasPass get() = (wrist?.api?.until ?: 0.0) > System.currentTimeMillis() / 1000.0 + 5
  @Serializable private data class Question(val questId: String, val progress: Double)
  @Serializable private data class Reply(val paid: Paid? = null, val error: String? = null)
  /** The fastest way, and the only one with the phone left at home. */
  private suspend fun viaServer(q: Quest): Answer? {
    val api = wrist?.api ?: return null
    if (!hasPass) return null
    val reply = withContext(Dispatchers.IO) {
      val http = URL("${api.url}/functions/v1/confirm-quest").openConnection() as HttpURLConnection
      try {
        http.connectTimeout = 6000; http.readTimeout = 6000; http.doOutput = true
        http.setRequestProperty("content-type", "application/json")
        http.setRequestProperty("apikey", api.key)
        http.setRequestProperty("authorization", "Bearer ${api.token}")
        http.outputStream.use { it.write(json.encodeToString(Question(q.id, q.goal)).toByteArray()) }
        val body = (if (http.responseCode < 400) http.inputStream else http.errorStream)?.use { String(it.readBytes()) }
        runCatching { json.decodeFromString<Reply>(body!!) }.getOrNull()
      } catch (_: IOException) { null } finally { http.disconnect() }
    } ?: return null
    return when {
      reply.paid != null -> won(q, reply.paid)
      reply.error == "already-confirmed" -> Answer.Done
      reply.error == "day-closed" -> Answer.Refused("That day is over. Today's quests are new.")
      else -> null // a pass that was taken back, or a server in trouble
    }
  }

  private fun won(q: Quest, paid: Paid): Answer {
    paid.day?.let { day -> change { it.copy(streak = day.streak) } }
    prize = Prize(q.name, paid)
    write("prize", prize)
    return Answer.Paid
  }
  fun seen() { prize = null; write<Prize>("prize", null) }

  // Without signal

  /** Leaves the confirmation with the phone, for when its app opens first or the pass ends before, and with the system. */
  private suspend fun leave(q: Quest) {
    later()
    Phone.put("/left/${q.id}", json.encodeToString(Confirmed(q.id, q.goal)))
  }
  /** The system wakes this app when there is signal. */
  private fun later() {
    val job = JobInfo.Builder(1, ComponentName(app, LeftJob::class.java)).setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY).build()
    app.getSystemService(JobScheduler::class.java).schedule(job)
  }
}

/** There is signal: what waits goes again, and again later while something still does. A new day has nothing that waits. */
class LeftJob : JobService() {
  private var work: Job? = null
  override fun onStartJob(job: JobParameters): Boolean {
    work = Store.scope.launch { Store.retry(); jobFinished(job, Store.waits) }
    return true
  }
  override fun onStopJob(job: JobParameters): Boolean { work?.cancel(); return true }
}

class ClockChanged : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) {
    if (intent.action == Intent.ACTION_TIMEZONE_CHANGED || intent.action == Intent.ACTION_TIME_CHANGED) Store.redraw()
  }
}
