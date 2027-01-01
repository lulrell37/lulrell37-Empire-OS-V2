package expo.modules.phonecontrol

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder

// Keeps his live call with J.A.R.V.I.S. going while another app is in front: Android gives an app in the background silence instead
// of the microphone unless it shows a notification like this one. It has a Hang up button, and swiping Empire OS away ends the call.
class LiveCallService : Service() {
  companion object {
    private const val CH = "jarvis-live-call"; private const val ID = 4107
    private const val HANG = "expo.modules.phonecontrol.HANG_UP"
    @Volatile var up = false
    @Volatile private var over = false // hung up before it was even showing: stopping it then would crash the app
    fun start(c: Context) { over = false; val i = Intent(c, LiveCallService::class.java); if (Build.VERSION.SDK_INT >= 26) c.startForegroundService(i) else c.startService(i) }
    fun stop(c: Context) { over = true; if (up) c.stopService(Intent(c, LiveCallService::class.java)) }
  }
  override fun onBind(i: Intent?): IBinder? = null

  override fun onStartCommand(i: Intent?, flags: Int, id: Int): Int {
    if (i?.action == HANG) { HandsService.emit?.invoke("hangup"); if (HandsService.emit == null) stopSelf(); return START_NOT_STICKY }
    val nm = getSystemService(NotificationManager::class.java)
    if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(NotificationChannel(CH, "Live call with J.A.R.V.I.S.", NotificationManager.IMPORTANCE_LOW))
    val open = packageManager.getLaunchIntentForPackage(packageName)?.let { PendingIntent.getActivity(this, 1, it, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT) }
    val hang = PendingIntent.getService(this, 2, Intent(this, LiveCallService::class.java).setAction(HANG), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    @Suppress("DEPRECATION")
    val b = if (Build.VERSION.SDK_INT >= 26) Notification.Builder(this, CH) else Notification.Builder(this)
    val n = b.setSmallIcon(android.R.drawable.sym_call_outgoing).setContentTitle("On a call with J.A.R.V.I.S.").setContentText("Tap to go back to it.")
      .setOngoing(true).setContentIntent(open).addAction(Notification.Action.Builder(null, "Hang up", hang).build()).build()
    try {
      if (Build.VERSION.SDK_INT >= 30) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MICROPHONE or ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
      else startForeground(ID, n)
      up = true
      if (over) stopSelf()
    } catch (e: Throwable) {
      android.util.Log.w("JarvisCall", "live call service: ${e.message}"); up = false
      // started but never shown = Android kills the app: show it without the microphone part, then go
      try { if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK) else startForeground(ID, n) } catch (_: Throwable) {}
      stopSelf()
    }
    return START_NOT_STICKY
  }
  override fun onTaskRemoved(i: Intent?) { HandsService.emit?.invoke("hangup"); HandsService.live?.let { it.halt(); it.overlay.hide() }; stopSelf() }
  override fun onDestroy() { up = false; super.onDestroy() }
}
