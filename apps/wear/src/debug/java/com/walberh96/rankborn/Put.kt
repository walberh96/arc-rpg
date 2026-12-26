// Takes a day for a watch with no phone beside it, as the emulator is: `pnpm wear:day` sends it (apps/wear/day.ts).
package com.walberh96.rankborn

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Base64

class Put : BroadcastReceiver() {
  override fun onReceive(context: Context, intent: Intent) =
    Store.take(Sent(String(Base64.decode(intent.getStringExtra("wrist") ?: "", Base64.DEFAULT)), System.currentTimeMillis().toDouble()))
}
