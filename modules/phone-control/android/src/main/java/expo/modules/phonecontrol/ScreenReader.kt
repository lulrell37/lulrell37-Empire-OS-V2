package expo.modules.phonecontrol

import android.accessibilityservice.AccessibilityService
import android.graphics.Rect
import android.os.Build
import android.view.accessibility.AccessibilityNodeInfo
import android.view.accessibility.AccessibilityWindowInfo

// What is on the screen, as words: every button, field, switch and line of text a person could see, numbered, with where it is.
// Something in a password box is never read, only that there is a password box.
class Item(val node: AccessibilityNodeInfo, val role: String, val label: String, val box: Rect, val state: List<String>, val value: String, val password: Boolean, val hint: String)

class Shot(val n: Int, val app: String, val pkg: String, val items: List<Item>, val cut: Int, val keyboardTop: Int, val w: Int, val h: Int)

object ScreenReader {
  private const val MAX_ITEMS = 170
  private const val MAX_TEXT = 400

  private fun clean(s: CharSequence?): String = s?.toString()?.replace(Regex("[\\s\\u00a0\\u200b-\\u200f\\u2028-\\u202f\\ufffc]+"), " ")?.trim().orEmpty()

  private fun own(n: AccessibilityNodeInfo): String {
    if (n.isPassword) return clean(n.contentDescription)
    val t = clean(n.text); val d = clean(n.contentDescription)
    return if (t.isEmpty()) d else if (d.isEmpty() || d == t || t.contains(d)) t else if (d.contains(t)) d else "$d: $t"
  }

  private fun acts(n: AccessibilityNodeInfo) = n.isClickable || n.isLongClickable || n.isEditable || n.isCheckable

  // The words inside something you can press, when it has none of its own (a row with a name and a line under it). Something pressable
  // inside it keeps its own words.
  private fun inside(n: AccessibilityNodeInfo, out: StringBuilder, depth: Int) {
    if (depth > 12 || out.length > MAX_TEXT) return
    for (i in 0 until n.childCount) {
      val c = n.getChild(i) ?: continue
      if (!c.isVisibleToUser || acts(c)) continue
      val t = own(c)
      if (t.isNotEmpty() && !out.contains(t)) { if (out.isNotEmpty()) out.append(" · "); out.append(t) }
      inside(c, out, depth + 1)
    }
  }

  fun label(n: AccessibilityNodeInfo): String {
    val o = own(n)
    if (o.isNotEmpty() || !acts(n) || n.isEditable) return o.take(MAX_TEXT)
    val sb = StringBuilder(); inside(n, sb, 0)
    return sb.toString().take(MAX_TEXT)
  }

  // A switch or a picture with no words of its own is named after the row it sits in ("beside: Do Not Disturb").
  private fun beside(n: AccessibilityNodeInfo): String {
    var p = n.parent; var d = 0
    while (p != null && d < 3) {
      val sb = StringBuilder(own(p)); inside(p, sb, 0)
      if (sb.isEmpty()) for (i in 0 until p.childCount) { val c = p.getChild(i) ?: continue; if (c != n && c.isVisibleToUser) { val t = label(c); if (t.isNotEmpty()) { sb.append(t); break } } }
      if (sb.isNotEmpty()) return "beside: " + sb.toString().take(120)
      p = p.parent; d++
    }
    return ""
  }

  private fun role(n: AccessibilityNodeInfo): String {
    val c = n.className?.toString().orEmpty()
    return when {
      n.isPassword -> "password field"
      n.isEditable -> "field"
      c.endsWith("Switch") || c.endsWith("SwitchCompat") || c.endsWith("ToggleButton") -> "switch"
      c.endsWith("CheckBox") -> "checkbox"
      c.endsWith("RadioButton") -> "choice"
      n.isCheckable -> "switch"
      c.endsWith("SeekBar") -> "slider"
      c.endsWith("Button") || c.endsWith("ImageButton") -> "button"
      n.isClickable || n.isLongClickable -> if (c.endsWith("ImageView") || c.endsWith("Image")) "picture button" else "button"
      c.endsWith("ImageView") || c.endsWith("Image") -> "picture"
      else -> "text"
    }
  }

  fun item(n: AccessibilityNodeInfo, box: Rect): Item {
    val st = ArrayList<String>()
    if (n.isCheckable) st.add(if (n.isChecked) "on" else "off")
    if (n.isSelected) st.add("selected")
    if (n.isFocused && n.isEditable) st.add("typing here")
    if (!n.isEnabled) st.add("greyed out")
    val hint = if (Build.VERSION.SDK_INT >= 26) clean(n.hintText) else ""
    val value = if (n.isEditable && !n.isPassword && !(Build.VERSION.SDK_INT >= 26 && n.isShowingHintText)) clean(n.text).take(1500) else ""
    val lab = (if (n.isEditable) (clean(n.contentDescription).ifEmpty { hint }).take(MAX_TEXT) else label(n)).ifEmpty { if (acts(n)) beside(n) else "" }
    return Item(n, role(n), lab, box, st, value, n.isPassword, clean(n.viewIdResourceName).substringAfterLast('/'))
  }

  fun read(s: AccessibilityService, n: Int): Shot {
    val dm = s.resources.displayMetrics
    val full = Rect(0, 0, dm.widthPixels, dm.heightPixels)
    if (Build.VERSION.SDK_INT >= 30) { val b = (s.getSystemService(android.view.WindowManager::class.java)).maximumWindowMetrics.bounds; full.set(b) }
    val items = ArrayList<Item>(); var cut = 0; var keyboardTop = 0
    val seen = HashSet<String>()
    fun walk(node: AccessibilityNodeInfo?, clip: Rect, inLabel: Boolean, depth: Int) {
      if (node == null || depth > 60) return
      if (!node.isVisibleToUser) return
      val r = Rect(); node.getBoundsInScreen(r)
      val on = Rect(r).also { if (!it.intersect(clip)) return } // off the screen, or nothing of it showing
      val act = acts(node)
      var covered = inLabel
      if (on.width() > 3 && on.height() > 3) {
        val it = if (act) item(node, on) else if (!inLabel && own(node).isNotEmpty()) item(node, on) else if (node.isScrollable) Item(node, "scrolling area", "", on, emptyList(), "", false, "") else null
        if (it != null) {
          val key = "${it.role}|${it.label}|${on.flattenToString()}"
          if (seen.add(key)) { if (items.size < MAX_ITEMS) items.add(it) else cut++ }
          if (act && own(node).isEmpty() && !node.isEditable) covered = true // its words are already on it
          else if (act) covered = false
        }
      }
      for (i in 0 until node.childCount) walk(node.getChild(i), clip, covered, depth + 1)
    }
    var app = ""; var pkg = ""
    val wins = try { s.windows } catch (_: Throwable) { emptyList<AccessibilityWindowInfo>() }
    for (w in wins) {
      if (w.type == AccessibilityWindowInfo.TYPE_ACCESSIBILITY_OVERLAY) continue // his own cursor and STOP button
      val b = Rect(); w.getBoundsInScreen(b)
      if (w.type == AccessibilityWindowInfo.TYPE_INPUT_METHOD) { if (b.height() > full.height() / 8) keyboardTop = b.top; continue }
      if (w.type == AccessibilityWindowInfo.TYPE_SYSTEM && b.height() < full.height() / 4) continue // the clock and the three buttons
      val root = w.root ?: continue
      if (pkg.isEmpty() || (w.isActive && w.type == AccessibilityWindowInfo.TYPE_APPLICATION)) { pkg = root.packageName?.toString().orEmpty(); app = name(s, pkg) }
      walk(root, full, false, 0)
    }
    if (items.isEmpty() && wins.isEmpty()) s.rootInActiveWindow?.let { pkg = it.packageName?.toString().orEmpty(); app = name(s, pkg); walk(it, full, false, 0) }
    return Shot(n, app, pkg, items, cut, keyboardTop, full.width(), full.height())
  }

  fun name(s: AccessibilityService, pkg: String): String = try {
    val pm = s.packageManager; pm.getApplicationLabel(pm.getApplicationInfo(pkg, 0)).toString()
  } catch (_: Throwable) { pkg }

  fun asMap(x: Shot, locked: Boolean): Map<String, Any?> = mapOf(
    "n" to x.n, "app" to x.app, "pkg" to x.pkg, "w" to x.w, "h" to x.h, "cut" to x.cut, "locked" to locked, "keyboard" to if (x.keyboardTop > 0) Math.round(100f * x.keyboardTop / x.h) else 0,
    "items" to x.items.mapIndexed { i, it ->
      val m = HashMap<String, Any?>()
      m["i"] = i + 1; m["role"] = it.role; m["label"] = it.label
      m["x"] = Math.round(1000f * it.box.exactCenterX() / x.w) / 10.0; m["y"] = Math.round(1000f * it.box.exactCenterY() / x.h) / 10.0
      m["bw"] = Math.round(1000f * it.box.width() / x.w) / 10.0; m["bh"] = Math.round(1000f * it.box.height() / x.h) / 10.0
      if (it.state.isNotEmpty()) m["state"] = it.state
      if (it.value.isNotEmpty()) m["value"] = it.value
      if (it.hint.isNotEmpty()) m["id"] = it.hint
      m
    }
  )
}
