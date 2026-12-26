package com.walberh96.rankborn.wear

import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import com.facebook.react.ReactApplication
import com.facebook.react.ReactInstanceEventListener
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import com.facebook.react.jstasks.HeadlessJsTaskEventListener
import com.google.android.gms.tasks.Task
import com.google.android.gms.tasks.TaskCompletionSource
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.WearableListenerService
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

/**
 * What the watch sends, with the app open or closed. It goes to the app's own code, src/lib/wristTask.android.ts, which
 * runs with no screen: the rules of the day are there and nowhere else.
 */
class WearService : WearableListenerService() {
  override fun onRequest(node: String, path: String, data: ByteArray): Task<ByteArray> {
    val id = UUID.randomUUID().toString()
    val answer = TaskCompletionSource<ByteArray>()
    waiting[id] = answer
    run(id, String(data))
    return answer.task
  }

  override fun onDataChanged(events: DataEventBuffer) {
    for (e in events) if (e.type == DataEvent.TYPE_CHANGED) e.dataItem.data?.let { run(null, String(it)) }
  }

  private fun run(id: String?, json: String) {
    // The phone may be asleep in a pocket. It goes back to sleep when this is done, or after half a minute.
    val awake = getSystemService(PowerManager::class.java).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "rankborn:wrist")
    awake.acquire(PATIENCE_MS)
    Handler(Looper.getMainLooper()).post {
      val host = checkNotNull((application as ReactApplication).reactHost)
      host.currentReactContext?.let { return@post start(it, id, json, awake) }
      host.addReactInstanceEventListener(object : ReactInstanceEventListener {
        override fun onReactContextInitialized(context: ReactContext) {
          host.removeReactInstanceEventListener(this)
          start(context, id, json, awake)
        }
      })
      host.start()
    }
  }

  private fun start(context: ReactContext, id: String?, json: String, awake: PowerManager.WakeLock) {
    val tasks = HeadlessJsTaskContext.getInstance(context)
    val data = Arguments.createMap().apply { putString("json", json); id?.let { putString("id", it) } }
    val mine = tasks.startTask(HeadlessJsTaskConfig("wrist", data, PATIENCE_MS, true))
    tasks.addTaskEventListener(object : HeadlessJsTaskEventListener {
      override fun onHeadlessJsTaskStart(taskId: Int) = Unit
      override fun onHeadlessJsTaskFinish(taskId: Int) {
        if (taskId != mine) return
        tasks.removeTaskEventListener(this)
        waiting.remove(id ?: "") // it was answered, or never will be
        if (awake.isHeld) awake.release()
      }
    })
  }

  companion object {
    private const val PATIENCE_MS = 30_000L
    /** What the watch asked and has no answer yet. */
    internal val waiting = ConcurrentHashMap<String, TaskCompletionSource<ByteArray>>()
  }
}
