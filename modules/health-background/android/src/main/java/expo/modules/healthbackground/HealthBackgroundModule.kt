package expo.modules.healthbackground

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.Settings
import androidx.health.connect.client.HealthConnectClient
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.runBlocking

class HealthBackgroundModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  private fun start(i: Intent): Boolean = try { i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK); context.startActivity(i); true } catch (_: Throwable) { false }

  override fun definition() = ModuleDefinition {
    Name("HealthBackground")

    // Saves the server link where the background job can read it (the app's SecureStore isn't
    // reachable from native code) and (re)schedules the ~15-minute job. Nothing throws.
    AsyncFunction("enable") { url: String, token: String ->
      Prefs(context).also { it.url = url; it.token = token }
      HealthSyncWorker.schedule(context)
      true
    }
    AsyncFunction("disable") {
      HealthSyncWorker.cancel(context); Prefs(context).clearCreds(); true
    }

    // { available, backgroundGranted, scheduled?, lastRun, lastOk, lastError, lastSummary } (ms; 0 = never)
    AsyncFunction("status") {
      val prefs = Prefs(context)
      var available = false; var granted = false
      try {
        available = HealthConnectClient.getSdkStatus(context) == HealthConnectClient.SDK_AVAILABLE
        if (available) granted = runBlocking { HealthConnectClient.getOrCreate(context).permissionController.getGrantedPermissions() }.contains(HealthReader.BACKGROUND)
      } catch (_: Throwable) {}
      mapOf("available" to available, "backgroundGranted" to granted, "hasLink" to !prefs.url.isNullOrBlank(),
        "lastRun" to prefs.lastRun.toDouble(), "lastOk" to prefs.lastOk.toDouble(), "lastError" to prefs.lastError, "lastSummary" to prefs.lastSummary)
    }

    // This app's page in Health Connect (Additional access > Access data in the background).
    AsyncFunction("openPermissionScreen") {
      val pkg = context.packageName
      start(Intent("android.health.connect.action.MANAGE_HEALTH_PERMISSIONS").putExtra(Intent.EXTRA_PACKAGE_NAME, pkg)) ||
        start(Intent("androidx.health.ACTION_HEALTH_CONNECT_SETTINGS"))
    }
    // Samsung/Android battery list, where the app can be set to Unrestricted.
    AsyncFunction("openBatterySettings") {
      start(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) ||
        start(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName)))
    }
  }
}
