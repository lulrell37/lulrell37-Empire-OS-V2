package expo.modules.phonecontrol

import android.accessibilityservice.AccessibilityService
import android.accessibilityservice.AccessibilityServiceInfo
import android.accessibilityservice.GestureDescription
import android.app.KeyguardManager
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Path
import android.graphics.Rect
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.util.Base64
import android.view.Display
import android.view.accessibility.AccessibilityEvent
import android.view.accessibility.AccessibilityNodeInfo
import java.io.ByteArrayOutputStream
import java.util.concurrent.CountDownLatch
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger

// J.A.R.V.I.S.'s hands (owner, 2026-12-31: screen control like Skydive, on the live call). Idle it does nothing at all: it listens to
// no events and reads no screen. A task arms it (begin), and only then can it read, tap, type, scroll or open something; STOP, a touch
// by Mr. Burrus, hanging up, or the app going quiet for 20 s disarms it at once, here, whatever the rest of the app is doing.
class HandsService : AccessibilityService() {
  companion object {
    @Volatile var live: HandsService? = null
    @Volatile var emit: ((String) -> Unit)? = null
    private const val QUIET_MS = 20000L
  }

  private val ui = Handler(Looper.getMainLooper())
  lateinit var overlay: Overlay
  private val turn = AtomicInteger(0)
  @Volatile private var armed = 0       // the task that may act; 0 = nobody
  @Volatile private var lastCall = 0L
  @Volatile private var changedAt = 0L
  @Volatile private var shot: Shot? = null
  @Volatile private var typed: AccessibilityNodeInfo? = null
  private var shots = 0
  private val watchdog = object : Runnable {
    override fun run() {
      if (armed == 0) return
      if (System.currentTimeMillis() - lastCall > QUIET_MS) { halt(); overlay.hide(); emit?.invoke("gone"); return }
      ui.postDelayed(this, 2000)
    }
  }

  override fun onServiceConnected() {
    super.onServiceConnected()
    overlay = Overlay(this) { ev ->
      if (ev == "stop" || ev == "touch") halt()
      emit?.invoke(ev)
    }
    listen(false); live = this
  }
  override fun onUnbind(i: Intent?): Boolean { drop(); return super.onUnbind(i) }
  override fun onDestroy() { drop(); super.onDestroy() }
  private fun drop() { val was = live === this; halt(); if (was) live = null; try { overlay.hide() } catch (_: Throwable) {}; if (was) emit?.invoke("off") }
  override fun onInterrupt() {}
  override fun onAccessibilityEvent(e: AccessibilityEvent?) { changedAt = System.currentTimeMillis() }

  private fun listen(yes: Boolean) {
    try { serviceInfo = serviceInfo.apply { eventTypes = if (yes) AccessibilityEvent.TYPE_WINDOW_STATE_CHANGED or AccessibilityEvent.TYPE_WINDOW_CONTENT_CHANGED or AccessibilityEvent.TYPE_WINDOWS_CHANGED or AccessibilityEvent.TYPE_VIEW_SCROLLED else 0; feedbackType = AccessibilityServiceInfo.FEEDBACK_GENERIC } } catch (_: Throwable) {}
  }

  fun begin(): Int { val t = turn.incrementAndGet(); armed = t; beat(); ui.removeCallbacks(watchdog); ui.postDelayed(watchdog, 2000); listen(true); return t }
  fun halt() { armed = 0; shot = null; typed = null; ui.removeCallbacks(watchdog); listen(false); try { overlay.through(false) } catch (_: Throwable) {} }
  fun beat() { lastCall = System.currentTimeMillis() }
  fun may(t: Int) = t != 0 && armed == t

  fun locked(): Boolean = (getSystemService(KeyguardManager::class.java)).isKeyguardLocked

  // Wait until the screen has stopped changing (a page opening, a list loading), never longer than max: a video never stops.
  private fun settle(max: Long) {
    val t0 = System.currentTimeMillis()
    while (System.currentTimeMillis() - t0 < max) {
      val now = System.currentTimeMillis()
      if (now - t0 > 180 && now - changedAt > 260) return
      Thread.sleep(40)
    }
  }

  class Refused(m: String) : Exception(m)

  // ---- looking ----
  fun look(t: Int, picture: Boolean, wait: Long): Map<String, Any?> {
    if (!may(t)) throw Refused("stopped")
    beat(); if (wait > 0) settle(wait)
    if (!may(t)) throw Refused("stopped")
    val lock = locked()
    val s = ScreenReader.read(this, ++shots)
    shot = if (lock) null else s
    val out = HashMap(ScreenReader.asMap(if (lock) Shot(s.n, s.app, s.pkg, emptyList(), 0, 0, s.w, s.h) else s, lock))
    val b = overlay.box
    if (!b.isEmpty) out["pill"] = listOf(pct(b.left, s.w), pct(b.top, s.h), pct(b.right, s.w), pct(b.bottom, s.h))
    // a screen with next to nothing in its list (a permission box hides itself, a game is one big picture) is worked from the picture alone: a
    // ruler drawn on it is what lets him aim (without it he was 5% off, past the button)
    val ruler = s.items.none { it.label.isNotEmpty() && it.role != "text" && it.role != "picture" }
    if (picture && !lock) picture(ruler)?.let { out["image"] = it; if (ruler) out["ruler"] = true }
    beat()
    return out
  }
  private fun pct(v: Int, of: Int) = Math.round(1000f * v / of) / 10.0

  private fun rule(b: Bitmap) {
    val c = android.graphics.Canvas(b); val w = b.width.toFloat(); val h = b.height.toFloat()
    val line = android.graphics.Paint().apply { color = 0xFFFFE000.toInt(); strokeWidth = 1f }; val back = android.graphics.Paint().apply { color = 0xC0000000.toInt() }
    val ink = android.graphics.Paint(android.graphics.Paint.ANTI_ALIAS_FLAG).apply { color = 0xFFFFE000.toInt(); textSize = 16f }
    for (p in 5..95 step 5) {
      val x = w * p / 100; val y = h * p / 100
      c.drawLine(0f, y, w, y, line); c.drawLine(x, 0f, x, h, line)
      c.drawRect(0f, y - 9, 24f, y + 9, back); c.drawText("$p", 2f, y + 6, ink); c.drawRect(x - 11, 0f, x + 11, 18f, back); c.drawText("$p", x - 9, 14f, ink)
    }
  }

  private fun picture(ruler: Boolean): String? {
    if (Build.VERSION.SDK_INT < 30) return null
    for (go in 0..1) {
      val done = CountDownLatch(1); var out: String? = null; var soon = false
      try {
        takeScreenshot(Display.DEFAULT_DISPLAY, { r -> r.run() }, object : TakeScreenshotCallback {
          override fun onSuccess(r: ScreenshotResult) {
            try {
              val hw = Bitmap.wrapHardwareBuffer(r.hardwareBuffer, r.colorSpace)
              val soft = hw?.copy(Bitmap.Config.ARGB_8888, false); hw?.recycle(); r.hardwareBuffer.close()
              if (soft != null) {
                val k = Math.min(1f, 1280f / Math.max(soft.width, soft.height))
                val small = Bitmap.createScaledBitmap(soft, (soft.width * k).toInt(), (soft.height * k).toInt(), true)
                // his own pill is blanked out: it is not part of the screen, and he once tried to press STOP on it
                val last = small.copy(Bitmap.Config.ARGB_8888, true).also { b ->
                  val p = overlay.box
                  if (!p.isEmpty) android.graphics.Canvas(b).drawRoundRect(android.graphics.RectF(p.left * k, p.top * k, p.right * k, p.bottom * k), 20f, 20f, android.graphics.Paint().apply { color = 0xFF2A2A30.toInt() })
                  if (ruler) rule(b)
                }
                val o = ByteArrayOutputStream(); last.compress(Bitmap.CompressFormat.JPEG, 62, o)
                for (b in setOf(soft, small, last)) b.recycle()
                out = Base64.encodeToString(o.toByteArray(), Base64.NO_WRAP)
              }
            } catch (_: Throwable) {} finally { done.countDown() }
          }
          override fun onFailure(code: Int) { soon = code == ERROR_TAKE_SCREENSHOT_INTERVAL_TIME_SHORT; done.countDown() }
        })
      } catch (_: Throwable) { return null }
      done.await(2500, TimeUnit.MILLISECONDS)
      if (out != null || !soon) return out
      Thread.sleep(if (Build.VERSION.SDK_INT >= 31) 350 else 1050)
    }
    return null
  }

  // ---- doing ----
  // The thing he chose, still there and still saying what it said: a list that moved must not put his finger on something else.
  private fun find(a: Map<String, Any?>): Item {
    val s = shot ?: throw Refused("the screen has not been looked at yet")
    if (num(a["n"]) != s.n.toDouble()) throw Refused("the screen has changed since")
    val it = s.items.getOrNull((num(a["i"]) ?: 0.0).toInt() - 1) ?: throw Refused("there is nothing with that number")
    if (!it.node.refresh() || !it.node.isVisibleToUser) throw Refused("it is not there any more")
    val r = Rect(); it.node.getBoundsInScreen(r)
    val now = ScreenReader.item(it.node, r)
    if (now.label != it.label || now.role != it.role) throw Refused("it now says \"${now.label.take(60)}\"")
    return Item(it.node, it.role, it.label, r, now.state, now.value, it.password, it.hint)
  }
  private fun num(v: Any?): Double? = (v as? Number)?.toDouble()
  private fun text(v: Any?): String = (v as? String).orEmpty()

  private fun up(n: AccessibilityNodeInfo, ok: (AccessibilityNodeInfo) -> Boolean): AccessibilityNodeInfo? { var x: AccessibilityNodeInfo? = n; var d = 0; while (x != null && d < 12) { if (ok(x)) return x; x = x.parent; d++ }; return null }

  private fun gesture(t: Int, ms: Long, path: Path): Boolean {
    if (!may(t)) throw Refused("stopped")
    val r = android.graphics.RectF(); path.computeBounds(r, true); r.inset(-24f, -24f)
    val under = android.graphics.RectF.intersects(r, android.graphics.RectF(overlay.box)) // only then does his bar step aside: STOP has to work all along
    if (under) { overlay.through(true); Thread.sleep(90) }
    val done = CountDownLatch(1); var ok = false
    try {
      if (!may(t)) throw Refused("stopped")
      val went = dispatchGesture(GestureDescription.Builder().addStroke(GestureDescription.StrokeDescription(path, 0, ms)).build(), object : GestureResultCallback() {
        override fun onCompleted(g: GestureDescription?) { ok = true; done.countDown() }
        override fun onCancelled(g: GestureDescription?) { done.countDown() }
      }, ui)
      if (went) done.await(ms + 2000, TimeUnit.MILLISECONDS)
    } finally { if (under) overlay.through(false) }
    return ok
  }
  private fun press(t: Int, x: Float, y: Float, ms: Long = 60): Boolean { aim(x, y); return gesture(t, ms, Path().apply { moveTo(x, y) }) }
  private fun aim(x: Float, y: Float) { overlay.aim(x, y); Thread.sleep(190) }

  // One thing. -> what happened, in a few words. Throws Refused with the reason when it did not.
  fun act(t: Int, a: Map<String, Any?>): String {
    if (!may(t)) throw Refused("stopped")
    beat()
    if (locked()) throw Refused("the phone is locked")
    val w = shot?.w ?: resources.displayMetrics.widthPixels; val h = shot?.h ?: resources.displayMetrics.heightPixels
    val px = { k: String -> Math.max(1f, Math.min(w - 2f, ((num(a[k]) ?: throw Refused("no place was given")) * w / 100).toFloat())) }
    val py = { k: String -> Math.max(1f, Math.min(h - 2f, ((num(a[k]) ?: throw Refused("no place was given")) * h / 100).toFloat())) }
    // a press by place, or the Enter key, belongs to the screen it was worked out on
    if (text(a["type"]) in listOf("tap_at", "swipe", "enter", "type", "scroll") && a["n"] != null && shot?.let { num(a["n"]) != it.n.toDouble() } != false) throw Refused("the screen has changed since")
    // and one he said yes to, to the app he said it about
    val meant = text(a["pkg"]); if (meant.isNotEmpty() && rootInActiveWindow?.packageName?.toString().let { it != null && it != meant }) throw Refused("another app is in front now")
    val said = when (val type = text(a["type"])) {
      "tap", "hold" -> {
        val it = find(a); val long = type == "hold"
        if (!it.node.isEnabled) throw Refused("it is greyed out")
        aim(it.box.exactCenterX(), it.box.exactCenterY())
        if (!may(t)) throw Refused("stopped")
        val n = up(it.node) { x -> if (long) x.isLongClickable else x.isClickable }
        val r = Rect(); n?.getBoundsInScreen(r)
        // a line of text inside a whole-screen pressable area is not that area: press the spot itself
        val near = n != null && (n == it.node || r.height() < h / 3)
        val did = near && n!!.performAction(if (long) AccessibilityNodeInfo.ACTION_LONG_CLICK else AccessibilityNodeInfo.ACTION_CLICK)
        if (!did && !press(t, it.box.exactCenterX(), it.box.exactCenterY(), if (long) 700 else 60)) throw Refused("the tap did not go through")
        if (it.node.isEditable) typed = it.node
        "done"
      }
      "tap_at" -> { if (!press(t, px("x"), py("y"), if (a["hold"] == true) 700 else 60)) throw Refused("the tap did not go through"); "done" }
      "type" -> type(t, a)
      "enter" -> { enter(t); "done" }
      "scroll" -> scroll(t, a, w, h)
      "swipe" -> { val p = Path().apply { moveTo(px("x"), py("y")); lineTo(px("x2"), py("y2")) }; aim(px("x"), py("y")); if (!gesture(t, if (a["slow"] == true) 900 else 320, p)) throw Refused("the swipe did not go through"); "done" }
      "back" -> key(t, GLOBAL_ACTION_BACK)
      "home" -> key(t, GLOBAL_ACTION_HOME)
      "recents" -> key(t, GLOBAL_ACTION_RECENTS)
      "notifications" -> key(t, GLOBAL_ACTION_NOTIFICATIONS)
      "quick_settings" -> key(t, GLOBAL_ACTION_QUICK_SETTINGS)
      "open_app" -> openApp(t, text(a["name"]))
      "open_url" -> {
        val raw = text(a["url"]).trim(); val u = Uri.parse(raw)
        when (u.scheme?.lowercase()) {
          "https", "http" -> { if (u.host.isNullOrBlank()) throw Refused("that is not a web address"); start(t, Intent(Intent.ACTION_VIEW, u)) }
          "tel" -> start(t, Intent(Intent.ACTION_DIAL, u)) // the number is in, the call is not made
          "smsto", "sms" -> { // the message is written, not sent
            val body = Regex("[?&]body=([^&]*)").find(raw)?.groupValues?.get(1)?.let { Uri.decode(it) }.orEmpty()
            start(t, Intent(Intent.ACTION_SENDTO, Uri.parse("smsto:" + Uri.encode(Uri.decode(raw.substringAfter(':').substringBefore('?'))))).putExtra("sms_body", body))
          }
          "mailto" -> start(t, Intent(Intent.ACTION_SENDTO, u))
          "geo" -> start(t, Intent(Intent.ACTION_VIEW, u))
          else -> throw Refused("that can't be opened that way")
        }
        Thread.sleep(400); "done"
      }
      "show" -> {
        val r = if (a["i"] != null) find(a).box else { val x = px("x").toInt(); val y = py("y").toInt(); val d = (26 * resources.displayMetrics.density).toInt(); Rect(x - d, y - d, x + d, y + d) }
        overlay.circle(r, text(a["text"]).take(160)); "done"
      }
      "wait" -> { Thread.sleep(Math.min(3000L, Math.max(200L, (num(a["ms"]) ?: 1000.0).toLong()))); "done" }
      else -> throw Refused("he can't do \"$type\"")
    }
    beat()
    return said
  }

  private fun key(t: Int, k: Int): String { if (!may(t)) throw Refused("stopped"); if (!performGlobalAction(k)) throw Refused("the phone did not take it"); return "done" }
  private fun start(t: Int, i: Intent) {
    if (!may(t)) throw Refused("stopped")
    try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Throwable) { throw Refused("nothing on this phone opens that") }
  }

  private fun focused(): AccessibilityNodeInfo? = findFocus(AccessibilityNodeInfo.FOCUS_INPUT)?.takeIf { it.isEditable }
  private fun type(t: Int, a: Map<String, Any?>): String {
    val words = text(a["text"]).take(5000)
    var n: AccessibilityNodeInfo?
    if (a["i"] != null) {
      val it = find(a); n = it.node
      if (it.password || n.isPassword) throw Refused("it is a password box: that one is his to type")
      if (!n.isFocused) { aim(it.box.exactCenterX(), it.box.exactCenterY()); if (!may(t)) throw Refused("stopped"); if (!n.performAction(AccessibilityNodeInfo.ACTION_CLICK)) press(t, it.box.exactCenterX(), it.box.exactCenterY()); Thread.sleep(150); n.performAction(AccessibilityNodeInfo.ACTION_FOCUS) }
      // what was pressed can hand over to the real box (a search bar that opens a search page)
      val until = System.currentTimeMillis() + 1500
      while (System.currentTimeMillis() < until) { val f = focused(); if (f != null) { n = f; break }; if (n!!.refresh() && n.isEditable && n.isFocused) break; Thread.sleep(80) }
      if (!n!!.isEditable) throw Refused("nothing there takes typing")
    } else {
      val until = System.currentTimeMillis() + 2500
      do { n = focused(); if (n == null) Thread.sleep(80) } while (n == null && System.currentTimeMillis() < until)
      if (n == null) throw Refused("no box is open to type in")
    }
    if (n.isPassword) throw Refused("it is a password box: that one is his to type")
    if (!may(t)) throw Refused("stopped")
    val was = if (Build.VERSION.SDK_INT >= 26 && n.isShowingHintText) "" else n.text?.toString().orEmpty()
    val want = if (a["add"] == true) was + words else words
    val set = n.performAction(AccessibilityNodeInfo.ACTION_SET_TEXT, Bundle().apply { putCharSequence(AccessibilityNodeInfo.ACTION_ARGUMENT_SET_TEXT_CHARSEQUENCE, want) })
    if (!set) throw Refused("that box does not take typing from him")
    typed = n
    return "done"
  }
  // The keyboard's own Enter / Search / Go key.
  private fun enter(t: Int) {
    if (Build.VERSION.SDK_INT < 30) throw Refused("this phone is too old to press Enter for him")
    val n = focused() ?: typed?.takeIf { it.refresh() } ?: throw Refused("no box is open")
    if (n.isPassword) throw Refused("it is a password box")
    if (!may(t)) throw Refused("stopped")
    Thread.sleep(120) // what was just typed has to land first
    if (!n.performAction(AccessibilityNodeInfo.AccessibilityAction.ACTION_IME_ENTER.id)) throw Refused("the Enter key did not go through")
  }

  private fun scroll(t: Int, a: Map<String, Any?>, w: Int, h: Int): String {
    val dir = text(a["direction"]).ifEmpty { "down" }; val side = dir == "left" || dir == "right"
    val r = Rect(w / 20, h / 5, w - w / 20, h * 4 / 5)
    if (a["i"] != null) up(find(a).node) { it.isScrollable }?.getBoundsInScreen(r)
    else shot?.items?.filter { it.role == "scrolling area" && (if (side) it.box.width() > w / 2 else it.box.height() > h / 4) }?.maxByOrNull { it.box.width().toLong() * it.box.height() }?.let { r.set(it.box) }
    if (!r.intersect(Rect(2, h / 12, w - 2, h - h / 14))) throw Refused("there is nothing to scroll there")
    val kb = shot?.keyboardTop ?: 0; if (kb > 0 && r.bottom > kb) r.bottom = kb - 4
    val cx = r.exactCenterX(); val cy = r.exactCenterY(); val dx = r.width() * 0.36f; val dy = r.height() * 0.36f
    val p = Path()
    when (dir) { "up" -> { p.moveTo(cx, cy - dy); p.lineTo(cx, cy + dy) }; "left" -> { p.moveTo(cx - dx, cy); p.lineTo(cx + dx, cy) }; "right" -> { p.moveTo(cx + dx, cy); p.lineTo(cx - dx, cy) }; else -> { p.moveTo(cx, cy + dy); p.lineTo(cx, cy - dy) } }
    if (!gesture(t, 380, p)) throw Refused("the scroll did not go through")
    return "done"
  }

  // ---- apps ----
  fun apps(): List<Pair<String, String>> {
    val pm = packageManager
    val i = Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER)
    return pm.queryIntentActivities(i, 0).map { it.loadLabel(pm).toString().trim() to it.activityInfo.packageName }.distinctBy { it.second + it.first }.sortedBy { it.first.lowercase() }
  }
  private fun flat(s: String) = s.lowercase().replace(Regex("[^\\p{L}\\p{N}]+"), "")
  private fun openApp(t: Int, name: String): String {
    val q = flat(name).removeSuffix("app"); if (q.isEmpty()) throw Refused("no app was named")
    val all = apps()
    val hit = all.firstOrNull { flat(it.first) == q } ?: all.firstOrNull { it.second == name }
      ?: all.filter { flat(it.first).startsWith(q) }.minByOrNull { it.first.length }
      ?: all.filter { q.length > 2 && flat(it.first).contains(q) }.minByOrNull { it.first.length }
      ?: all.filter { flat(it.first).length > 3 && q.contains(flat(it.first)) }.maxByOrNull { it.first.length }
      ?: throw Refused("there is no app called \"$name\" on this phone")
    val go = packageManager.getLaunchIntentForPackage(hit.second) ?: throw Refused("${hit.first} can't be opened")
    start(t, go.addFlags(Intent.FLAG_ACTIVITY_RESET_TASK_IF_NEEDED)); arrive(t, hit.second); return "opened ${hit.first}"
  }
  // A cold app takes a second or two to come up, and until then the screen is empty or still the old one.
  private fun arrive(t: Int, pkg: String) {
    val until = System.currentTimeMillis() + 5000
    while (may(t) && System.currentTimeMillis() < until) {
      val r = try { rootInActiveWindow } catch (_: Throwable) { null }
      if (r != null && r.packageName?.toString() == pkg && r.childCount > 0) return
      beat(); Thread.sleep(80)
    }
  }
  fun bringBack() { packageManager.getLaunchIntentForPackage(packageName)?.let { try { startActivity(it.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)) } catch (_: Throwable) {} } }
}
