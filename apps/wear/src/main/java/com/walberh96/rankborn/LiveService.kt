// What runs outside the app: a timer or a rest goes on with the wrist down or another app in front, shows on the watch face
// as an ongoing activity, and is felt when it ends.
package com.walberh96.rankborn

import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.os.SystemClock
import android.os.VibrationEffect
import android.os.Vibrator
import androidx.core.app.NotificationCompat
import androidx.core.app.ServiceCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status

class LiveService : Service() {
  private val alarms by lazy { getSystemService(AlarmManager::class.java) }
  private val notices by lazy { getSystemService(NotificationManager::class.java) }

  override fun onBind(intent: Intent?): IBinder? = null
  override fun onCreate() {
    super.onCreate()
    running = this
    notices.createNotificationChannel(NotificationChannel(RUNNING, "A quest being done", NotificationManager.IMPORTANCE_LOW))
    // The end is felt with the pattern below, notices on or off.
    notices.createNotificationChannel(NotificationChannel(OVER, "The end of a timer or a rest", NotificationManager.IMPORTANCE_HIGH).apply { enableVibration(false) })
  }
  override fun onStartCommand(intent: Intent?, flags: Int, id: Int): Int { show(); return START_STICKY }
  override fun onDestroy() { alarms.cancel(over); running = null; super.onDestroy() }

  private fun show() {
    val live = Store.today()?.live
    alarms.cancel(over)
    // Android wants the notice of a service it started, also when there is nothing left to say.
    ServiceCompat.startForeground(this, HERE, notice(live), if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else 0)
    if (live == null) { ServiceCompat.stopForeground(this, ServiceCompat.STOP_FOREGROUND_REMOVE); stopSelf(); return }
    alarms.setExact(AlarmManager.ELAPSED_REALTIME_WAKEUP, sinceBoot(live.end), "live", over, Handler(Looper.getMainLooper()))
  }
  private fun sinceBoot(at: Long) = SystemClock.elapsedRealtime() + at - System.currentTimeMillis()

  private fun notice(live: Live?): Notification {
    val notice = NotificationCompat.Builder(this, RUNNING).setSmallIcon(R.drawable.ic_mark).setOngoing(true).setCategory(NotificationCompat.CATEGORY_WORKOUT)
    if (live == null) return notice.build()
    val open = MainActivity.open(this, live.quest.key)
    val title = if (live.timer) live.quest.name else "Rest"
    notice.setContentTitle(title).setContentText(if (live.timer) live.quest.amount else live.quest.name).setContentIntent(open)
      .setWhen(live.end).setUsesChronometer(true).setChronometerCountDown(true)
    OngoingActivity.Builder(this, HERE, notice).setStaticIcon(R.drawable.ic_mark).setTouchIntent(open)
      .setStatus(Status.Builder().addTemplate("#what# #left#").addPart("what", Status.TextPart(title)).addPart("left", Status.TimerPart(sinceBoot(live.end))).build())
      .build().apply(this)
    return notice.build()
  }

  private val over = AlarmManager.OnAlarmListener {
    val live = Store.today()?.live
    if (live != null) {
      Store.finish(live) // it changes what runs, and this service hears of it
      feel(live)
      // In front of the person it is seen on the quest's own screen.
      if (!MainActivity.shows || MainActivity.onQuest != live.quest.key) notices.notify(ENDED, end(live))
    } else show()
  }
  private fun end(live: Live) = NotificationCompat.Builder(this, OVER).setSmallIcon(R.drawable.ic_mark).setCategory(NotificationCompat.CATEGORY_ALARM).setAutoCancel(true)
    .setPriority(NotificationCompat.PRIORITY_HIGH).setContentIntent(MainActivity.open(this, live.quest.key))
    .setContentTitle(if (live.timer) "${live.quest.amount} in" else "Next set")
    .setContentText(if (live.timer) "${live.quest.name}: confirm it." else "The rest is over. ${live.quest.name}.").build()
  @Suppress("DEPRECATION") // the newer way needs Android 13, and this one works in all
  private fun feel(live: Live) = getSystemService(Vibrator::class.java).vibrate(
    VibrationEffect.createWaveform(if (live.timer) longArrayOf(0, 250, 120, 250, 120, 400) else longArrayOf(0, 250, 120, 250), -1),
    AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_ALARM).build(),
  )

  companion object {
    private const val RUNNING = "running"; private const val OVER = "over"
    private const val HERE = 1; private const val ENDED = 2
    private var running: LiveService? = null
    /** What runs changed. It starts only from the screen, as Android wants it, and ends by itself. */
    fun follow() {
      val service = running
      if (service != null) service.show()
      else if (Store.today()?.live != null) Store.app.startForegroundService(Intent(Store.app, LiveService::class.java))
    }
    /** The person is on it: the notice of its end has nothing to say. */
    fun dismiss() = Store.app.getSystemService(NotificationManager::class.java).cancel(ENDED)
  }
}
