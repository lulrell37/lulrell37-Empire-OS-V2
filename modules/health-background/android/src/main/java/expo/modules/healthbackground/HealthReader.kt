// The same daily summary src/services/healthSummary.js makes, for the background job (no JS runs
// while the app is closed). Field names match server/healthData.js. A type that isn't allowed or
// errors is skipped, never fatal. Day = an America/New_York calendar day, like the app's.
package expo.modules.healthbackground

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.*
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.math.max
import kotlin.math.roundToInt
import kotlin.math.roundToLong

object HealthReader {
  val ET: ZoneId = ZoneId.of("America/New_York")
  private val CLOCK = DateTimeFormatter.ofPattern("HH:mm")
  private const val P = "android.permission.health."
  const val BACKGROUND = P + "READ_HEALTH_DATA_IN_BACKGROUND"
  // permission -> the record-type name the server and the app use
  val TYPES = mapOf(
    P + "READ_STEPS" to "Steps", P + "READ_ACTIVE_CALORIES_BURNED" to "ActiveCaloriesBurned",
    P + "READ_SLEEP" to "SleepSession", P + "READ_HEART_RATE" to "HeartRate",
    P + "READ_RESTING_HEART_RATE" to "RestingHeartRate", P + "READ_EXERCISE" to "ExerciseSession",
    P + "READ_OXYGEN_SATURATION" to "OxygenSaturation",
  )

  private fun r1(x: Double) = (x * 10).roundToLong() / 10.0
  private fun clock(i: Instant) = i.atZone(ET).format(CLOCK)

  private suspend inline fun <reified T : Record> readAll(c: HealthConnectClient, from: Instant, to: Instant): List<T> {
    val out = ArrayList<T>()
    var token: String? = null
    for (i in 0 until 20) {
      val r = c.readRecords(ReadRecordsRequest(T::class, TimeRangeFilter.between(from, to), pageSize = 1000, pageToken = token))
      out.addAll(r.records)
      token = r.pageToken
      if (token == null) break
    }
    return out
  }

  /** One ET date -> its summary (empty when Health Connect has nothing). */
  suspend fun readDay(c: HealthConnectClient, date: LocalDate, granted: Set<String>, notes: MutableList<String>): JSONObject {
    val start = date.atStartOfDay(ET).toInstant()
    val end = date.plusDays(1).atStartOfDay(ET).toInstant()
    val out = JSONObject()
    val has = { perm: String -> granted.contains(P + perm) }
    suspend fun <T> safe(label: String, f: suspend () -> T): T? =
      try { f() } catch (e: Throwable) { notes.add("$label: ${e.message}"); null }

    if (has("READ_STEPS")) safe("steps") {
      c.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), TimeRangeFilter.between(start, end)))[StepsRecord.COUNT_TOTAL]
    }?.let { out.put("steps", it) }
    if (has("READ_ACTIVE_CALORIES_BURNED")) safe("active calories") {
      c.aggregate(AggregateRequest(setOf(ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL), TimeRangeFilter.between(start, end)))[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.inKilocalories
    }?.let { if (it > 0) out.put("active_kcal", it.roundToLong()) }

    var sleep: List<SleepSessionRecord> = emptyList()
    if (has("READ_SLEEP")) {
      sleep = (safe("sleep") { readAll<SleepSessionRecord>(c, start.minus(Duration.ofHours(8)), end) } ?: emptyList())
        .filter { it.endTime >= start && it.endTime < end }
      sleepSummary(sleep, out)
    }
    if (has("READ_HEART_RATE")) safe("heart rate") {
      c.aggregate(AggregateRequest(setOf(HeartRateRecord.BPM_MIN, HeartRateRecord.BPM_MAX, HeartRateRecord.BPM_AVG), TimeRangeFilter.between(start, end)))
    }?.let { a ->
      val lo = a[HeartRateRecord.BPM_MIN]; val hi = a[HeartRateRecord.BPM_MAX]; val av = a[HeartRateRecord.BPM_AVG]
      if (lo != null && hi != null && av != null && lo >= 25 && hi <= 250) { out.put("hr_min", lo); out.put("hr_avg", r1(av.toDouble())); out.put("hr_max", hi) }
    }
    var restingFound = false
    if (has("READ_RESTING_HEART_RATE")) safe("resting heart rate") { readAll<RestingHeartRateRecord>(c, start, end) }?.let { rs ->
      val v = rs.map { it.beatsPerMinute }.filter { it in 25..200 }
      if (v.isNotEmpty()) { out.put("resting_hr", v.average().roundToInt()); restingFound = true }
    }
    if (!restingFound && sleep.isNotEmpty() && has("READ_HEART_RATE")) {
      val lo = sleep.minOf { it.startTime }; val hi = sleep.maxOf { it.endTime }
      safe("sleep heart rate") { readAll<HeartRateRecord>(c, lo, hi) }?.let { lowestSleepHr(it, sleep) }?.let { out.put("sleep_hr_min", it) }
    }
    if (has("READ_EXERCISE")) safe("exercise") { readAll<ExerciseSessionRecord>(c, start, end) }?.let { ex ->
      val arr = JSONArray()
      for (e in ex.take(10)) {
        val m = Duration.between(e.startTime, e.endTime).toMinutes()
        if (m > 0) arr.put(JSONObject().put("type", (e.title ?: "workout").take(30)).put("minutes", m))
      }
      if (arr.length() > 0) out.put("exercise", arr)
    }
    if (has("READ_OXYGEN_SATURATION")) safe("SpO2") { readAll<OxygenSaturationRecord>(c, start, end) }?.let { sp ->
      val v = sp.map { it.percentage.value }.filter { it in 50.0..100.0 }
      if (v.isNotEmpty()) { out.put("spo2_min", v.min()); out.put("spo2_avg", r1(v.average())) }
    }
    return out
  }

  // stage numbers: 1 awake, 3 out of bed = awake; 4 light, 5 deep, 6 REM (same as healthSummary.js)
  private fun sleepSummary(sessions: List<SleepSessionRecord>, out: JSONObject) {
    var inBed = 0.0; var awake = 0.0; var deep = 0.0; var rem = 0.0; var light = 0.0; var staged = false
    val ok = sessions.filter { it.endTime > it.startTime }
    for (s in ok) {
      inBed += Duration.between(s.startTime, s.endTime).toMillis() / 60000.0
      for (g in s.stages) {
        val m = max(0.0, Duration.between(g.startTime, g.endTime).toMillis() / 60000.0)
        staged = true
        when (g.stage) { 1, 3 -> awake += m; 5 -> deep += m; 6 -> rem += m; 4 -> light += m }
      }
    }
    if (inBed <= 0.0) return
    out.put("sleep_in_bed_min", inBed.roundToLong()); out.put("sleep_min", max(0.0, inBed - awake).roundToLong())
    out.put("sleep_start", clock(ok.minOf { it.startTime })); out.put("sleep_end", clock(ok.maxOf { it.endTime }))
    if (staged) { out.put("deep_min", deep.roundToLong()); out.put("rem_min", rem.roundToLong()); out.put("light_min", light.roundToLong()); out.put("awake_min", awake.roundToLong()) }
  }

  // lowest 10-minute average while asleep (a stand-in when there's no resting-HR record)
  private fun lowestSleepHr(recs: List<HeartRateRecord>, sessions: List<SleepSessionRecord>): Long? {
    val sums = HashMap<Long, Pair<Double, Int>>()
    for (r in recs) for (s in r.samples) {
      val bpm = s.beatsPerMinute
      if (bpm < 25 || bpm > 250) continue
      if (sessions.none { s.time >= it.startTime && s.time <= it.endTime }) continue
      val k = s.time.toEpochMilli() / 600000
      val p = sums[k] ?: Pair(0.0, 0)
      sums[k] = Pair(p.first + bpm, p.second + 1)
    }
    val avgs = sums.values.filter { it.second >= 2 }.map { it.first / it.second }
    return if (avgs.isEmpty()) null else avgs.min().roundToLong()
  }
}
