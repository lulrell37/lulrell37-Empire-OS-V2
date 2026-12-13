// The background half of the watch sync: WorkManager runs this about every 15 minutes (the
// platform minimum), with the app closed, and again after a reboot. Reads today + yesterday (ET),
// POSTs them to the same /health/daily the open-app sync uses (the server upserts by date, so a
// day is never doubled). Never throws: a missing Health Connect, a denied permission or no
// network just records why and waits for the next run.
package expo.modules.healthbackground

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.time.LocalDate
import java.util.concurrent.TimeUnit

class HealthSyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
  override suspend fun doWork(): Result {
    val prefs = Prefs(applicationContext)
    prefs.lastRun = System.currentTimeMillis()
    return try { run(prefs) } catch (e: Throwable) {
      prefs.lastError = "background sync crashed: ${e.message}"; Result.success()
    }
  }

  private suspend fun run(prefs: Prefs): Result {
    val url = prefs.url; val token = prefs.token
    if (url.isNullOrBlank() || token.isNullOrBlank()) { prefs.lastError = "no Empire server linked"; return Result.success() }
    val ctx = applicationContext
    if (HealthConnectClient.getSdkStatus(ctx) != HealthConnectClient.SDK_AVAILABLE) { prefs.lastError = "Health Connect isn't available on this phone"; return Result.success() }
    val client = HealthConnectClient.getOrCreate(ctx)
    val perms = client.permissionController.getGrantedPermissions()
    if (!perms.contains(HealthReader.BACKGROUND)) { prefs.lastError = "background access not allowed in Health Connect"; return Result.success() }
    val granted = perms.filter { HealthReader.TYPES.containsKey(it) }.toSet()
    if (granted.isEmpty()) { prefs.lastError = "no Health Connect read permissions"; return Result.success() }

    val today = LocalDate.now(HealthReader.ET)
    val notes = ArrayList<String>()
    val days = JSONArray()
    for (d in listOf(today.minusDays(1), today)) {
      val s = HealthReader.readDay(client, d, granted, notes)
      if (s.length() > 0) days.put(s.put("date", d.toString()))
    }
    if (days.length() == 0) { prefs.lastError = notes.firstOrNull(); prefs.lastOk = System.currentTimeMillis(); prefs.lastSummary = "no data yet"; return Result.success() }

    val body = JSONObject().put("days", days).put("granted", JSONArray(granted.mapNotNull { HealthReader.TYPES[it] }))
    val code = post(url.trimEnd('/') + "/health/daily", token, body.toString())
    return when {
      code in 200..299 -> { prefs.lastOk = System.currentTimeMillis(); prefs.lastError = null; prefs.lastSummary = "sent ${days.length()} day(s)"; Result.success() }
      code >= 500 || code == 429 || code == -1 -> { prefs.lastError = if (code == -1) "no connection to the server" else "server $code"; Result.retry() }
      else -> { prefs.lastError = "server refused ($code)"; Result.success() }   // 401/400: retrying won't help
    }
  }

  private fun post(url: String, token: String, json: String): Int = try {
    val c = URL(url).openConnection() as HttpURLConnection
    c.requestMethod = "POST"; c.connectTimeout = 15000; c.readTimeout = 30000; c.doOutput = true
    c.setRequestProperty("Authorization", "Bearer $token"); c.setRequestProperty("Content-Type", "application/json")
    c.outputStream.use { it.write(json.toByteArray()) }
    val code = c.responseCode
    c.disconnect(); code
  } catch (_: Throwable) { -1 }

  companion object {
    const val NAME = "empire-health-background"
    fun schedule(ctx: Context) {
      val req = PeriodicWorkRequestBuilder<HealthSyncWorker>(15, TimeUnit.MINUTES)
        .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
        .build()
      WorkManager.getInstance(ctx).enqueueUniquePeriodicWork(NAME, ExistingPeriodicWorkPolicy.UPDATE, req)
    }
    fun cancel(ctx: Context) { WorkManager.getInstance(ctx).cancelUniqueWork(NAME) }
  }
}

class Prefs(ctx: Context) {
  private val p = ctx.getSharedPreferences("empire_health_bg", Context.MODE_PRIVATE)
  var url: String? get() = p.getString("url", null); set(v) { p.edit().putString("url", v).apply() }
  var token: String? get() = p.getString("token", null); set(v) { p.edit().putString("token", v).apply() }
  var lastRun: Long get() = p.getLong("lastRun", 0); set(v) { p.edit().putLong("lastRun", v).apply() }
  var lastOk: Long get() = p.getLong("lastOk", 0); set(v) { p.edit().putLong("lastOk", v).apply() }
  var lastError: String? get() = p.getString("lastError", null); set(v) { p.edit().putString("lastError", v).apply() }
  var lastSummary: String? get() = p.getString("lastSummary", null); set(v) { p.edit().putString("lastSummary", v).apply() }
  fun clearCreds() { p.edit().remove("url").remove("token").apply() }
}
