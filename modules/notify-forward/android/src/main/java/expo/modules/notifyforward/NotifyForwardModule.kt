package expo.modules.notifyforward

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.provider.Settings
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class NotifyForwardModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // Android keeps the allowed listeners as "pkg/Class:pkg/Class" in this secure setting.
  private fun granted(): Boolean {
    val list = Settings.Secure.getString(context.contentResolver, "enabled_notification_listeners") ?: return false
    return list.split(":").any { it.startsWith(context.packageName + "/") }
  }

  private fun open(i: Intent): Boolean = try { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); context.startActivity(i); true } catch (_: Throwable) { false }

  override fun definition() = ModuleDefinition {
    Name("NotifyForward")

    // Saves the server link where the listener can read it (SecureStore isn't reachable from
    // native code) and turns forwarding on. Nothing throws.
    AsyncFunction("enable") { url: String, token: String ->
      NotifyPrefs(context).also { it.url = url; it.token = token; it.enabled = true }
      true
    }
    AsyncFunction("disable") {
      NotifyPrefs(context).also { it.enabled = false; it.clearCreds() }
      true
    }
    // { granted, enabled, hasLink, sent, lastSent, lastError } (ms; 0 = never)
    AsyncFunction("status") {
      val p = NotifyPrefs(context)
      mapOf("granted" to granted(), "enabled" to p.enabled, "hasLink" to !p.url.isNullOrBlank(),
        "sent" to p.sent.toDouble(), "lastSent" to p.lastSent.toDouble(), "lastError" to p.lastError)
    }
    // Android's Notification access list, where he switches Empire OS on.
    AsyncFunction("openSettings") {
      val detail = if (android.os.Build.VERSION.SDK_INT >= 30)
        Intent(Settings.ACTION_NOTIFICATION_LISTENER_DETAIL_SETTINGS)
          .putExtra(Settings.EXTRA_NOTIFICATION_LISTENER_COMPONENT_NAME, ComponentName(context, NotifyListenerService::class.java).flattenToString())
      else null
      (detail != null && open(detail)) || open(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
    }
  }
}
