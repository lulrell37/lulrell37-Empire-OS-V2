package expo.modules.phonecontrol

import android.accessibilityservice.AccessibilityService
import android.animation.ValueAnimator
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.PixelFormat
import android.graphics.RectF
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.os.Handler
import android.os.Looper
import android.text.TextUtils
import android.view.Gravity
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.LinearLayout
import android.widget.TextView

// What he sees of J.A.R.V.I.S. while another app is in front: a small pill that says what he is doing with a STOP button, his own
// ring that moves to what he is about to press (and circles something when he is only showing him), and YES / NO when he has to ask.
// Accessibility windows, so no "draw over other apps" permission, and they come down with the session.
class Overlay(private val s: AccessibilityService, private val on: (String) -> Unit) {
  private val wm = s.getSystemService(WindowManager::class.java)
  private val ui = Handler(Looper.getMainLooper())
  private val dp = s.resources.displayMetrics.density
  private val orange = Color.parseColor("#FF7A00")
  private var pill: LinearLayout? = null
  private var pillLp: WindowManager.LayoutParams? = null
  private var ring: Ring? = null
  private var mode = ""
  @Volatile var box = android.graphics.Rect() // where the pill is, so the brain knows what is under it
  private val main = Looper.getMainLooper()
  private fun run(f: () -> Unit) { if (Looper.myLooper() == main) f() else ui.post(f) }

  private fun params(w: Int, h: Int, flags: Int) = WindowManager.LayoutParams(w, h, WindowManager.LayoutParams.TYPE_ACCESSIBILITY_OVERLAY,
    flags or WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE or WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN or WindowManager.LayoutParams.FLAG_HARDWARE_ACCELERATED, PixelFormat.TRANSLUCENT)

  private fun round(color: Int, r: Float, line: Int = 0) = GradientDrawable().apply { setColor(color); cornerRadius = r * dp; if (line != 0) setStroke((1.5f * dp).toInt(), line) }
  private fun label(t: String, size: Float, color: Int, bold: Boolean = false) = TextView(s).apply {
    text = t; textSize = size; setTextColor(color); typeface = if (bold) Typeface.create(Typeface.MONOSPACE, Typeface.BOLD) else Typeface.DEFAULT
  }
  private fun button(t: String, bg: Int, fg: Int, ev: String) = label(t, 13f, fg, true).apply {
    background = round(bg, 14f); gravity = Gravity.CENTER; minWidth = (64 * dp).toInt()
    setPadding((14 * dp).toInt(), (9 * dp).toInt(), (14 * dp).toInt(), (9 * dp).toInt())
    contentDescription = t; setOnClickListener { this@Overlay.on(ev) }
  }

  // mode: "idle" (on the call, nothing going on) | "work" | "ask" | "" (nothing shown)
  fun show(m: String, text: String) = run {
    if (m.isEmpty()) { mode = ""; dropPill(); ring?.fade(); return@run } // a circle he is being shown stays its few seconds
    val first = pill == null
    val p = pill ?: LinearLayout(s).also { pill = it }
    mode = m; p.removeAllViews()
    p.orientation = if (m == "ask") LinearLayout.VERTICAL else LinearLayout.HORIZONTAL
    p.gravity = Gravity.CENTER_VERTICAL
    p.background = round(Color.parseColor("#F2101014"), if (m == "ask") 18f else 24f, orange)
    val pad = (10 * dp).toInt(); p.setPadding(pad + pad / 2, pad * 2 / 3, pad, pad * 2 / 3)
    val max = (s.resources.displayMetrics.widthPixels * if (m == "ask") 0.86f else if (m == "work") 0.52f else 0.4f).toInt()
    val t = label(if (text.isBlank()) "J.A.R.V.I.S. is on the line" else text, if (m == "ask") 15f else 13f, Color.WHITE).apply { maxLines = if (m == "ask") 8 else 2; ellipsize = TextUtils.TruncateAt.END; maxWidth = max }
    if (m == "ask") {
      p.addView(label("J.A.R.V.I.S. IS ASKING", 10f, orange, true)); p.addView(t, LinearLayout.LayoutParams(-2, -2).apply { topMargin = pad / 2; bottomMargin = pad })
      val row = LinearLayout(s); p.addView(row)
      row.addView(button("YES", orange, Color.BLACK, "yes")); row.addView(button("NO", Color.parseColor("#33343A"), Color.WHITE, "no"), LinearLayout.LayoutParams(-2, -2).apply { leftMargin = pad })
    } else {
      p.addView(label("◉", 15f, orange, true), LinearLayout.LayoutParams(-2, -2).apply { rightMargin = pad * 2 / 3 }); p.addView(t)
      if (m == "work") p.addView(button("STOP", Color.parseColor("#C62828"), Color.WHITE, "stop"), LinearLayout.LayoutParams(-2, -2).apply { leftMargin = pad })
    }
    val lp = pillLp ?: params(-2, -2, WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL or WindowManager.LayoutParams.FLAG_WATCH_OUTSIDE_TOUCH).apply {
      gravity = Gravity.TOP or Gravity.CENTER_HORIZONTAL; y = (34 * dp).toInt(); title = "J.A.R.V.I.S."
    }.also { pillLp = it }
    // the phone must not fall asleep in the middle of something he asked for
    lp.flags = if (m == "idle") lp.flags and WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON.inv() else lp.flags or WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON
    if (first) { drag(p, lp); try { wm.addView(p, lp) } catch (_: Throwable) { pill = null } } else try { wm.updateViewLayout(p, lp) } catch (_: Throwable) {}
    p.post { where() }
    if (m != "work") ring?.fade()
  }

  private fun where() { val p = pill; if (p == null) { box = android.graphics.Rect(); return }; val at = IntArray(2); p.getLocationOnScreen(at); box = android.graphics.Rect(at[0], at[1], at[0] + p.width, at[1] + p.height) }

  // Drag it out of the way; a tap on it goes back to Empire OS; a touch anywhere else while he works is Mr. Burrus taking over.
  private fun drag(p: View, lp: WindowManager.LayoutParams) {
    var x0 = 0f; var y0 = 0f; var lx = 0; var ly = 0; var moved = false
    p.setOnTouchListener { _, e ->
      if (e.actionMasked != MotionEvent.ACTION_OUTSIDE && e.deviceId <= 0 && mode == "work") return@setOnTouchListener true // his own press landed on his own pill
      when (e.actionMasked) {
        MotionEvent.ACTION_OUTSIDE -> {
          // his finger comes from a real touch screen; J.A.R.V.I.S.'s own presses arrive here too, from no device
          android.util.Log.d("JarvisHands", "touch outside, device ${e.deviceId}, source ${e.source}")
          if (mode == "work" && e.deviceId > 0) on("touch"); false
        }
        MotionEvent.ACTION_DOWN -> { x0 = e.rawX; y0 = e.rawY; lx = lp.x; ly = lp.y; moved = false; true }
        MotionEvent.ACTION_MOVE -> {
          if (Math.abs(e.rawX - x0) + Math.abs(e.rawY - y0) > 12 * dp) moved = true
          if (moved) { lp.x = lx + (e.rawX - x0).toInt(); lp.y = Math.max(0, ly + (e.rawY - y0).toInt()); try { wm.updateViewLayout(p, lp) } catch (_: Throwable) {} }
          true
        }
        MotionEvent.ACTION_UP -> { where(); if (!moved && mode != "ask") on("open"); true }
        else -> false
      }
    }
  }

  // His own finger must never land on his own pill.
  fun through(yes: Boolean) = run {
    val p = pill; val lp = pillLp
    if (p != null && lp != null) {
      lp.flags = if (yes) lp.flags or WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE else lp.flags and WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE.inv()
      try { wm.updateViewLayout(p, lp) } catch (_: Throwable) {}
    }
  }

  private fun theRing(): Ring? = ring ?: try {
    Ring(s, dp, orange) { if (mode.isEmpty()) ring?.let { r -> ring = null; ui.post { try { wm.removeView(r) } catch (_: Throwable) {} } } }.also { wm.addView(it, params(-1, -1, WindowManager.LayoutParams.FLAG_NOT_TOUCHABLE or WindowManager.LayoutParams.FLAG_LAYOUT_NO_LIMITS)); ring = it }
  } catch (_: Throwable) { null }

  fun aim(x: Float, y: Float) = run { theRing()?.to(x, y) }
  fun circle(r: android.graphics.Rect, note: String) = run { theRing()?.around(r, note) }

  private fun dropPill() { pill?.let { try { wm.removeView(it) } catch (_: Throwable) {} }; pill = null; box = android.graphics.Rect() }
  fun hide() = run {
    mode = ""; dropPill()
    ring?.let { try { wm.removeView(it) } catch (_: Throwable) {} }; ring = null
  }
}

private class Ring(s: AccessibilityService, private val dp: Float, orange: Int, private val faded: () -> Unit) : View(s) {
  private val line = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 3f * dp; color = orange }
  private val glow = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.STROKE; strokeWidth = 9f * dp; color = orange; alpha = 70 }
  private val dot = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = orange }
  private val ink = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.WHITE; textSize = 15f * dp }
  private val paper = Paint(Paint.ANTI_ALIAS_FLAG).apply { color = Color.parseColor("#F2101014") }
  private var x0 = -1f; private var y0 = 0f; private var ripple = 0f; private var show = 0f
  private var target: RectF? = null; private var note = ""
  private var anim: ValueAnimator? = null
  private val at = IntArray(2)
  private val gone = Runnable { target = null; fade() }

  private fun animate(ms: Long, step: (Float) -> Unit, end: () -> Unit = {}) {
    anim?.cancel()
    anim = ValueAnimator.ofFloat(0f, 1f).apply {
      duration = ms; interpolator = DecelerateInterpolator()
      addUpdateListener { step(it.animatedValue as Float); invalidate() }
      addListener(object : android.animation.AnimatorListenerAdapter() { private var off = false
        override fun onAnimationCancel(a: android.animation.Animator) { off = true }
        override fun onAnimationEnd(a: android.animation.Animator) { if (!off) end() } })
      start()
    }
  }
  fun to(x: Float, y: Float) {
    removeCallbacks(gone); target = null; show = 1f
    val fx = if (x0 < 0) width / 2f else x0; val fy = if (x0 < 0) height / 2f else y0
    animate(170, { x0 = fx + (x - fx) * it; y0 = fy + (y - fy) * it; ripple = 0f }) { animate(260, { ripple = it }) { ripple = 0f; invalidate() } }
    postDelayed(gone, 5000)
  }
  fun around(r: android.graphics.Rect, n: String) {
    removeCallbacks(gone); show = 1f; note = n; val p = 8f * dp; target = RectF(r.left - p, r.top - p, r.right + p, r.bottom + p)
    animate(300, { ripple = 1f - it }); postDelayed(gone, 9000)
  }
  fun fade() { if (target != null) return; removeCallbacks(gone); if (show <= 0f) { faded(); return }; animate(200, { show = 1f - it }) { show = 0f; target = null; invalidate(); faded() } }

  override fun onDraw(c: Canvas) {
    if (show <= 0f) return
    getLocationOnScreen(at); c.translate(-at[0].toFloat(), -at[1].toFloat())
    line.alpha = (255 * show).toInt(); glow.alpha = (70 * show).toInt(); dot.alpha = (255 * show).toInt()
    val t = target
    if (t != null) {
      val g = ripple * 30f * dp; val r = RectF(t.left - g, t.top - g, t.right + g, t.bottom + g)
      c.drawRoundRect(r, 14f * dp, 14f * dp, glow); c.drawRoundRect(r, 14f * dp, 14f * dp, line)
      if (note.isNotBlank()) {
        ink.alpha = (255 * show).toInt(); paper.alpha = (242 * show).toInt()
        val lines = wrap(note, width * 0.8f); val lh = 20f * dp; val w = lines.maxOf { ink.measureText(it) } + 20f * dp; val h = lh * lines.size + 12f * dp
        val x = Math.max(6f * dp, Math.min(width - w - 6f * dp, t.centerX() - w / 2)); val y = if (t.bottom + h + 12f * dp < height) t.bottom + 8f * dp else Math.max(30f * dp, t.top - h - 8f * dp)
        c.drawRoundRect(RectF(x, y, x + w, y + h), 10f * dp, 10f * dp, paper)
        lines.forEachIndexed { i, l -> c.drawText(l, x + 10f * dp, y + 6f * dp + lh * (i + 0.75f), ink) }
      }
    } else if (x0 >= 0) {
      c.drawCircle(x0, y0, 17f * dp, glow); c.drawCircle(x0, y0, 17f * dp, line); c.drawCircle(x0, y0, 4f * dp, dot)
      if (ripple > 0f) { val a = line.alpha; line.alpha = ((1f - ripple) * a).toInt(); c.drawCircle(x0, y0, (17f + 26f * ripple) * dp, line); line.alpha = a }
    }
  }
  private fun wrap(t: String, max: Float): List<String> {
    val out = ArrayList<String>(); var cur = ""
    for (w in t.split(" ")) { val n = if (cur.isEmpty()) w else "$cur $w"; if (ink.measureText(n) > max && cur.isNotEmpty()) { out.add(cur); cur = w } else cur = n }
    if (cur.isNotEmpty()) out.add(cur); return out.take(4)
  }
}
