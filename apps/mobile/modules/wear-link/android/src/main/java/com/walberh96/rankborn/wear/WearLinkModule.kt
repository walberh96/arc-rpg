package com.walberh96.rankborn.wear

import android.net.Uri
import com.google.android.gms.tasks.Tasks
import com.google.android.gms.wearable.DataClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

/** The phone's end of the link, for src/lib/wristLink.android.ts. What is put here is kept until the watch has it. */
class WearLinkModule : Module() {
  private val data by lazy { Wearable.getDataClient(checkNotNull(appContext.reactContext)) }
  private fun on(path: String) = Uri.parse("wear://*$path")

  /** The watch's counts while the app is open. Those that came with it closed are read when it opens. */
  private val counted = DataClient.OnDataChangedListener { events ->
    for (e in events) if (e.type == DataEvent.TYPE_CHANGED) e.dataItem.data?.let { sendEvent("counts", mapOf("json" to String(it))) }
  }

  override fun definition() = ModuleDefinition {
    Name("WearLink")
    Events("counts")
    OnStartObserving("counts") { data.addListener(counted, on("/counts"), DataClient.FILTER_LITERAL) }
    OnStopObserving("counts") { data.removeListener(counted) }

    AsyncFunction("show") { json: String ->
      Tasks.await(data.putDataItem(PutDataRequest.create("/wrist").setData(json.toByteArray()).setUrgent()))
      Unit
    }
    AsyncFunction("kept") { path: String ->
      val items = Tasks.await(data.getDataItems(on(path), DataClient.FILTER_PREFIX))
      try { items.mapNotNull { it.data?.let(::String) } } finally { items.release() }
    }
    AsyncFunction("drop") { path: String ->
      Tasks.await(data.deleteDataItems(on(path)))
      Unit
    }
    Function("answer") { id: String, json: String ->
      WearService.waiting.remove(id)?.trySetResult(json.toByteArray())
      Unit
    }
  }
}
