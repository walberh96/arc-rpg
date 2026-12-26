// The way between this watch and the phone, over Google's Data Layer: apps/mobile/modules/wear-link is the phone's end.
// What is left there is kept until the other side has it, with either app closed.
package com.walberh96.rankborn

import android.content.Intent
import androidx.concurrent.futures.await
import androidx.core.net.toUri
import androidx.wear.remote.interactions.RemoteActivityHelper
import com.google.android.gms.common.api.ApiException
import com.google.android.gms.wearable.CapabilityClient
import com.google.android.gms.wearable.DataEvent
import com.google.android.gms.wearable.DataEventBuffer
import com.google.android.gms.wearable.PutDataRequest
import com.google.android.gms.wearable.Wearable
import com.google.android.gms.wearable.WearableListenerService
import kotlin.time.Duration
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.launch
import kotlinx.coroutines.tasks.await
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.serialization.Serializable

/** The day, and when the phone sent it. */
@Serializable data class Sent(val wrist: String, val at: Double)
/** A quest confirmed here. */
@Serializable data class Confirmed(val confirm: String, val progress: Double)

object Phone {
  private const val APP = "rankborn_phone"
  private val data get() = Wearable.getDataClient(Store.app)
  private val apps get() = Wearable.getCapabilityClient(Store.app)

  /** The phone's answer, or null when it is not near or takes too long: opening its app behind can. */
  suspend fun ask(question: String, within: Duration): String? = withTimeoutOrNull(within) {
    quietly {
      val near = apps.getCapability(APP, CapabilityClient.FILTER_REACHABLE).await().nodes
      val phone = near.firstOrNull { it.isNearby } ?: near.firstOrNull() ?: return@quietly null
      String(Wearable.getMessageClient(Store.app).sendRequest(phone.id, "/ask", question.toByteArray()).await())
    }
  }

  suspend fun put(path: String, body: String) {
    quietly { data.putDataItem(PutDataRequest.create(path).setData(body.toByteArray()).setUrgent()).await() }
  }

  /** The last day the phone sent, for an app that was not here yet when it did. */
  suspend fun kept(): Sent? = quietly {
    val items = data.getDataItems("wear://*/wrist".toUri()).await()
    try { items.mapNotNull { sent(it.data) }.maxByOrNull { it.at } } finally { items.release() }
  }
  fun sent(bytes: ByteArray?): Sent? = bytes?.let { runCatching { json.decodeFromString<Sent>(String(it)) }.getOrNull() }

  private val near = CapabilityClient.OnCapabilityChangedListener { if (it.nodes.isNotEmpty()) Store.scope.launch { Store.wake() } }
  /** While the app is on screen, a phone that comes near is asked for the day. */
  fun watch() { apps.addListener(near, APP) }
  fun unwatch() { apps.removeListener(near) }

  /** Opens the app on the phone, or its page in the store when the phone does not have it. False when no phone is near. */
  suspend fun open(): Boolean = quietly {
    val there = apps.getCapability(APP, CapabilityClient.FILTER_ALL).await().nodes.isNotEmpty()
    val page = (if (there) "rankborn://today" else "market://details?id=${Store.app.packageName}").toUri()
    RemoteActivityHelper(Store.app).startRemoteActivity(Intent(Intent.ACTION_VIEW, page).addCategory(Intent.CATEGORY_BROWSABLE)).await()
    true
  } ?: false

  /** No phone, or no Google services: the app stands on what it keeps. */
  private suspend fun <T> quietly(what: suspend () -> T?): T? = try { what() } catch (e: CancellationException) { throw e } catch (_: ApiException) { null } catch (_: RemoteActivityHelper.RemoteIntentException) { null }
}

/** The phone sent the day, with this app open or closed. */
class PhoneService : WearableListenerService() {
  override fun onDataChanged(events: DataEventBuffer) {
    val last = events.filter { it.type == DataEvent.TYPE_CHANGED }.mapNotNull { Phone.sent(it.dataItem.data) }.maxByOrNull { it.at } ?: return
    Store.scope.launch { Store.take(last) }
  }
}
