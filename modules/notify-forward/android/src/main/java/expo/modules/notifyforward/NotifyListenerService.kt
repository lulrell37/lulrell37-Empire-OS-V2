package expo.modules.notifyforward

import android.app.Notification
import android.content.Context
import android.content.SharedPreferences
import android.service.notification.NotificationListenerService
import android.service.notification.StatusBarNotification
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest
import java.util.concurrent.Executors

// Forwards every notification his phone shows to his own server (POST /game/phone-notify), so
// Empire City's notifications show what reached him in real life (owner, 2026-12-12). Skipped:
// Empire OS's own notifications (already in the game), ongoing ones (music, calls in progress,
// downloads, foreground services), group summaries and empty ones. Each one is sent once per
// text: an update that changes the text (a new message in the same thread) is sent again.
class NotifyListenerService : NotificationListenerService() {
  private val pool = Executors.newSingleThreadExecutor()
  private val recent = LinkedHashMap<String, Long>()

  override fun onNotificationPosted(sbn: StatusBarNotification?) {
    if (sbn == null) return
    val prefs = NotifyPrefs(this)
    if (!prefs.enabled) return
    val url = prefs.url; val token = prefs.token
    if (url.isNullOrBlank() || token.isNullOrBlank()) return
    val n = sbn.notification ?: return
    if (sbn.packageName == packageName) return
    if (sbn.isOngoing || (n.flags and Notification.FLAG_FOREGROUND_SERVICE) != 0) return
    if ((n.flags and Notification.FLAG_GROUP_SUMMARY) != 0) return
    if (n.category == Notification.CATEGORY_TRANSPORT || n.category == Notification.CATEGORY_PROGRESS || n.category == Notification.CATEGORY_SERVICE) return
    val ex = n.extras ?: return
    val title = (ex.getCharSequence(Notification.EXTRA_TITLE_BIG) ?: ex.getCharSequence(Notification.EXTRA_TITLE))?.toString()?.trim().orEmpty()
    val text = (ex.getCharSequence(Notification.EXTRA_BIG_TEXT) ?: ex.getCharSequence(Notification.EXTRA_TEXT))?.toString()?.trim().orEmpty()
    if (title.isEmpty() && text.isEmpty()) return
    val key = sbn.key + "|" + sha1(title + "\n" + text)
    synchronized(recent) {
      if (recent.containsKey(key)) return
      recent[key] = sbn.postTime
      while (recent.size > 300) recent.remove(recent.keys.first())
    }
    val app = appLabel(sbn.packageName)
    val body = JSONObject().put("app", app).put("title", title).put("text", text).put("t", sbn.postTime).put("key", key).toString()
    pool.execute { send(prefs, url.trimEnd('/') + "/game/phone-notify", token, body) }
  }

  private fun appLabel(pkg: String): String = try {
    val pm = packageManager
    pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
  } catch (_: Throwable) { pkg }

  private fun send(prefs: NotifyPrefs, url: String, token: String, json: String) {
    try {
      val c = URL(url).openConnection() as HttpURLConnection
      c.requestMethod = "POST"; c.connectTimeout = 10000; c.readTimeout = 15000; c.doOutput = true
      c.setRequestProperty("Authorization", "Bearer $token"); c.setRequestProperty("Content-Type", "application/json")
      c.outputStream.use { it.write(json.toByteArray(Charsets.UTF_8)) }
      val code = c.responseCode
      c.disconnect()
      if (code in 200..299) { prefs.sent = prefs.sent + 1; prefs.lastSent = System.currentTimeMillis(); prefs.lastError = null }
      else prefs.lastError = "server answered $code"
    } catch (e: Throwable) { prefs.lastError = e.message ?: e.toString() }
  }

  private fun sha1(s: String): String =
    MessageDigest.getInstance("SHA-1").digest(s.toByteArray(Charsets.UTF_8)).joinToString("") { "%02x".format(it) }.substring(0, 16)
}

class NotifyPrefs(ctx: Context) {
  private val p: SharedPreferences = ctx.getSharedPreferences("empire_notify_forward", Context.MODE_PRIVATE)
  var url: String? get() = p.getString("url", null); set(v) { p.edit().putString("url", v).apply() }
  var token: String? get() = p.getString("token", null); set(v) { p.edit().putString("token", v).apply() }
  var enabled: Boolean get() = p.getBoolean("enabled", false); set(v) { p.edit().putBoolean("enabled", v).apply() }
  var sent: Long get() = p.getLong("sent", 0); set(v) { p.edit().putLong("sent", v).apply() }
  var lastSent: Long get() = p.getLong("lastSent", 0); set(v) { p.edit().putLong("lastSent", v).apply() }
  var lastError: String? get() = p.getString("lastError", null); set(v) { p.edit().putString("lastError", v).apply() }
  fun clearCreds() { p.edit().remove("url").remove("token").apply() }
}
