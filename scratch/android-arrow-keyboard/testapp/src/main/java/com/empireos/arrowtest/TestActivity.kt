package com.empireos.arrowtest

import android.annotation.SuppressLint
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.os.Bundle
import android.os.PersistableBundle
import android.text.InputType as T
import android.view.KeyEvent
import android.view.View
import android.view.inputmethod.EditorInfo
import android.view.inputmethod.InputConnection
import android.view.inputmethod.InputConnectionWrapper
import android.view.inputmethod.InputMethodManager
import android.webkit.JavascriptInterface
import android.webkit.WebView
import android.widget.EditText
import android.widget.LinearLayout
import androidx.activity.ComponentActivity
import androidx.compose.material3.TextField
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.platform.ComposeView
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.unit.TextUnit
import androidx.compose.ui.unit.TextUnitType
import androidx.core.content.FileProvider
import androidx.core.view.inputmethod.EditorInfoCompat
import androidx.core.view.inputmethod.InputConnectionCompat
import java.io.File
import java.io.FileDescriptor
import java.io.PrintWriter

/**
 * `am start -n …/.TestActivity --es field <kind> --es text <text> --ei at <cursor> [--ei to <end of selection>]` shows one field of that kind with
 * a text box on every side (so a cursor that escapes the field is seen), and `dumpsys activity` prints its text and cursor.
 */
class TestActivity : ComponentActivity() {
    private var text = ""
    private var start = -1
    private var end = -1
    private var focused = false
    private var actions = 0
    private var sent = ""
    private var edit: EditText? = null
    private var page: WebView? = null
    /** Where each text box is on screen, for the forms. */
    private var boxes: () -> List<Pair<Int, Int>> = { emptyList() }
    private var webValues = "[]"
    private var webBoxes = listOf<Pair<Int, Int>>()

    override fun onCreate(state: Bundle?) {
        super.onCreate(state)
        if (intent.getBooleanExtra("overlock", false)) setShowWhenLocked(true)     // like answering a message at the lock screen
        val kind = intent.getStringExtra("field") ?: "multi"
        val first = (intent.getStringExtra("text") ?: "").replace("|", "\n")
        val at = intent.getIntExtra("at", 0)
        val box = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL; setPadding(0, 80, 0, 0) }
        // Another text box on every side: a button can't take the cursor while he is touching the screen, a text box can.
        fun other(name: String) = EditText(this).apply { hint = name; inputType = T.TYPE_CLASS_TEXT }
        val row = LinearLayout(this)
        box.addView(other("above"))
        box.addView(row)
        val sides = !kind.startsWith("web")         // a web page fills the width
        if (sides) row.addView(other("l"))
        row.addView(when {
            kind.startsWith("web") -> web(kind, first, at)
            kind.startsWith("compose") -> compose(kind, first, at)
            kind == "raw" -> Raw(this)
            kind == "form" -> form()
            kind == "signin" -> signin()
            else -> plain(kind, first, at)
        }, LinearLayout.LayoutParams(0, if (kind.startsWith("web")) 500 else if (kind == "raw") 300 else -2, 1f))
        if (kind == "sendbutton") row.addView(android.widget.Button(this).apply { text = "GO"; setOnClickListener { edit!!.let { sent = it.text.toString(); it.setText("") } } })
        else if (sides) row.addView(other("r"))
        box.addView(other("below"))
        setContentView(box)
    }

    /** Asks until Android takes it: a window that isn't in front yet is refused. */
    private fun keyboard(v: View, tries: Int = 10) {
        v.postDelayed({
            v.requestFocus()
            val ok = hasWindowFocus() && getSystemService(InputMethodManager::class.java).showSoftInput(v, 0)
            if (!ok && tries > 0) keyboard(v, tries - 1)
        }, 500)
    }

    /** Three native boxes: the first keeps the cursor. */
    private fun form(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        for (t in listOf("send", "phone", "password")) addView(plain(t, "", 0, t == "send"))
        boxes = { (0 until childCount).map { getChildAt(it).let { v -> IntArray(2).let { a -> v.getLocationOnScreen(a); a[0] + v.width / 2 to a[1] + v.height / 2 } } } }
    }

    /** A sign-in page: name and password, for the password app (LoginService) to fill. The first keeps the cursor. */
    private fun signin(): View = LinearLayout(this).apply {
        orientation = LinearLayout.VERTICAL
        for ((t, hint) in listOf("single" to View.AUTOFILL_HINT_USERNAME, "password" to View.AUTOFILL_HINT_PASSWORD))
            addView(plain(t, "", 0, t == "single").apply { setAutofillHints(hint); importantForAutofill = View.IMPORTANT_FOR_AUTOFILL_YES })
        boxes = { (0 until childCount).map { getChildAt(it).let { v -> IntArray(2).let { a -> v.getLocationOnScreen(a); a[0] + v.width / 2 to a[1] + v.height / 2 } } } }
        second = getChildAt(1) as EditText
    }
    private var second: EditText? = null

    /** `--es copy <text>` / `--es copysecret <text>` / `--ez copypicture true`: what another app would put on the clipboard. */
    private fun copy() {
        val m = getSystemService(ClipboardManager::class.java)
        intent.getStringExtra("copy")?.let { m.setPrimaryClip(ClipData.newPlainText("x", it.replace("|", "\n"))) }
        intent.getStringExtra("copysecret")?.let { m.setPrimaryClip(ClipData.newPlainText("x", it).apply {
            description.extras = PersistableBundle().apply { putBoolean("android.content.extra.IS_SENSITIVE", true) } }) }
        if (intent.getBooleanExtra("copypicture", false)) {
            val f = File(File(filesDir, "pictures").apply { mkdirs() }, "red.png")
            f.outputStream().use { Bitmap.createBitmap(64, 48, Bitmap.Config.ARGB_8888).apply { eraseColor(-0x340000) }.compress(Bitmap.CompressFormat.PNG, 100, it) }
            m.setPrimaryClip(ClipData.newUri(contentResolver, "x", FileProvider.getUriForFile(this, "com.empireos.arrowtest.files", f)))
        }
    }
    override fun onWindowFocusChanged(has: Boolean) { super.onWindowFocusChanged(has); if (has && !copied) { copied = true; copy() } }
    private var copied = false

    /** A chat box that takes pictures, like a messages app's. */
    private inner class Chat(c: Context) : EditText(c) {
        override fun onCreateInputConnection(i: EditorInfo): InputConnection {
            val ic = super.onCreateInputConnection(i)!!
            EditorInfoCompat.setContentMimeTypes(i, arrayOf("image/*"))
            return InputConnectionCompat.createWrapper(ic, i) { info, flags, _ ->
                if (flags and InputConnectionCompat.INPUT_CONTENT_GRANT_READ_URI_PERMISSION != 0) info.requestPermission()
                val b = contentResolver.openInputStream(info.contentUri).use { BitmapFactory.decodeStream(it) }
                append("[picture ${b.width}x${b.height}]")
                true
            }
        }
    }

    /** An editor that reports something else as selected than it was asked to select. */
    private inner class Odd(c: Context) : EditText(c) {
        override fun onCreateInputConnection(i: EditorInfo): InputConnection =
            object : InputConnectionWrapper(super.onCreateInputConnection(i)!!, false) {
                override fun getSelectedText(flags: Int): CharSequence? = super.getSelectedText(flags)?.let { if (it.isEmpty()) it else "other" }
            }
    }

    private fun plain(kind: String, first: String, at: Int, front: Boolean = true): View = (when (kind) { "chat" -> Chat(this); "odd" -> Odd(this); else -> EditText(this) }).apply {
        if (front) edit = this
        inputType = when (kind) {
            "single" -> T.TYPE_CLASS_TEXT
            "caps" -> T.TYPE_CLASS_TEXT or T.TYPE_TEXT_FLAG_CAP_SENTENCES
            "send" -> T.TYPE_CLASS_TEXT
            "email" -> T.TYPE_CLASS_TEXT or T.TYPE_TEXT_VARIATION_EMAIL_ADDRESS
            "password" -> T.TYPE_CLASS_TEXT or T.TYPE_TEXT_VARIATION_PASSWORD
            "name" -> T.TYPE_TEXT_VARIATION_PERSON_NAME or T.TYPE_TEXT_FLAG_CAP_WORDS       // no class, like Contacts
            "shell", "login" -> T.TYPE_CLASS_TEXT or T.TYPE_TEXT_VARIATION_VISIBLE_PASSWORD or T.TYPE_TEXT_FLAG_NO_SUGGESTIONS
            "number" -> T.TYPE_CLASS_NUMBER
            "phone" -> T.TYPE_CLASS_PHONE
            else -> T.TYPE_CLASS_TEXT or T.TYPE_TEXT_FLAG_MULTI_LINE
        }
        if (kind == "send") imeOptions = EditorInfo.IME_ACTION_SEND
        setOnEditorActionListener { _, id, _ -> if (id == EditorInfo.IME_ACTION_SEND) { actions++; sent = this.text.toString(); true } else false }
        setText(first)
        setSelection(at, intent.getIntExtra("to", at))
        if (front) keyboard(this)
        // A terminal app with a pretend box: two spaces, the cursor at their end, and every arrow is for the shell.
        if (kind == "shell") setOnKeyListener { _, code, e ->
            (code in KeyEvent.KEYCODE_DPAD_UP..KeyEvent.KEYCODE_DPAD_RIGHT).also { if (it && e.action == KeyEvent.ACTION_DOWN) actions++ }
        }
        if (kind == "busy") busy(this)
        if (kind == "frozen") setOnClickListener { postDelayed({ Thread.sleep(12000) }, 1000) }     // a tap freezes the app
        if (kind == "label") { imeOptions = EditorInfo.IME_FLAG_NO_ENTER_ACTION; setImeActionLabel("Post", EditorInfo.IME_ACTION_SEND) }
    }

    /** An app that keeps freezing for a moment, like a phone doing too much. */
    private fun busy(v: View) { v.postDelayed({ Thread.sleep(400); busy(v) }, 30) }

    private fun compose(kind: String, first: String, at: Int): View = ComposeView(this).apply {
        setContent {
            var v by remember { mutableStateOf(TextFieldValue(first, TextRange(at))) }
            val focus = remember { FocusRequester() }
            text = v.text; start = v.selection.start; end = v.selection.end
            TextField(v, { v = it }, Modifier.focusRequester(focus).onFocusChanged { focused = it.isFocused },
                singleLine = kind == "compose1")
            LaunchedEffect(Unit) { kotlinx.coroutines.delay(600); focus.requestFocus() }
        }
    }

    @SuppressLint("SetJavaScriptEnabled")
    private fun web(kind: String, first: String, at: Int): View = WebView(this).apply {
        page = this
        settings.javaScriptEnabled = true
        val t = first.replace("\n", "\\n")
        addJavascriptInterface(object {
            @JavascriptInterface fun state(s: String, a: Int, b: Int, f: Boolean) { text = s; start = a; end = b; focused = f }
            @JavascriptInterface fun values(s: String) { webValues = s }
            @JavascriptInterface fun boxes(s: String) { webBoxes = s.split(' ').map { it.split(',').let { p -> p[0].toInt() to p[1].toInt() } } }
        }, "app")
        boxes = { IntArray(2).let { a -> getLocationOnScreen(a); webBoxes.map { a[0] + it.first to a[1] + it.second } } }
        val field = when (kind) {
            // Like a web terminal: a hidden box that empties itself, and arrows handled by the page.
            "webterm" -> "<textarea id=f></textarea>"
            "webform" -> "<input id=f type=email><br><input id=p type=password><br><input type=tel><br><input><br><input>"
            "webinput" -> "<input id=f>"
            "webedit" -> "<div id=f contenteditable style='white-space:pre-wrap;border:1px solid'></div>"
            else -> "<textarea id=f rows=5 cols=30></textarea>"
        }
        loadDataWithBaseURL("https://x.test/", """<button>before</button><br>$field<br><button>after</button><script>
            const f=document.getElementById('f'),v='value' in f;
            if(v){f.value="$t"}else{f.textContent="$t"}
            function put(){f.focus();if(v)f.setSelectionRange($at,$at);else getSelection().collapse(f.firstChild||f,$at)}
            if("$kind"!="webterm")setInterval(()=>{const s=getSelection();let a,b;if(v){a=f.selectionStart;b=f.selectionEnd}else{
              const r=document.createRange();r.selectNodeContents(f);r.setEnd(s.anchorNode||f,s.anchorOffset);a=r.toString().length;b=a}
              app.state(v?f.value:f.innerText,a,b,document.activeElement===f)},60);
            if("$kind"=="webterm"){let h='';f.oninput=()=>{f.value=''};onkeydown=e=>{if(e.key.startsWith('Arrow')){h+=e.key.slice(5)+' ';
              e.preventDefault()}};setInterval(()=>app.state(h,0,0,document.activeElement===f),50)}
            setInterval(()=>app.boxes([...document.querySelectorAll('input')].map(e=>{const r=e.getBoundingClientRect(),d=devicePixelRatio;
              return Math.round((r.x+r.width/2)*d)+','+Math.round((r.y+r.height/2)*d)}).join(' ')||'0,0'),300);
            setInterval(()=>app.values(JSON.stringify([...document.querySelectorAll('input')].map(e=>e.value))),300);
            window.put=put;</script>""", "text/html", "utf-8", null)
        postDelayed({
            requestFocus()
            evaluateJavascript("put()", null)
            keyboard(this)
        }, 1200)
    }

    /** A game or terminal: takes keys but says nothing about any text. */
    private inner class Raw(c: Context) : View(c) {
        init { isFocusableInTouchMode = true; keyboard(this) }
        override fun onCheckIsTextEditor() = true
        override fun onCreateInputConnection(i: EditorInfo) = android.view.inputmethod.BaseInputConnection(this, false).also { i.inputType = T.TYPE_NULL }
        override fun onKeyDown(code: Int, e: KeyEvent): Boolean { text += KeyEvent.keyCodeToString(code).removePrefix("KEYCODE_") + " "; focused = true; return true }
    }

    override fun dump(prefix: String, fd: FileDescriptor?, out: PrintWriter, args: Array<out String>?) {
        edit?.let { text = it.text.toString(); start = it.selectionStart; end = it.selectionEnd; focused = it.isFocused }
        if (boxes().isEmpty()) edit?.let { v -> IntArray(2).let { a -> v.getLocationOnScreen(a); out.println("BOX\t${a[0] + v.width / 2}\t${a[1] + v.height / 2}") } }
        boxes().forEach { out.println("BOX\t${it.first}\t${it.second}") }
        second?.let { out.println("SECOND\t" + it.text) }
        out.println("VALUES\t" + webValues)
        out.println("SENT\t" + sent)
        out.println("FIELD\t" + text.replace("\n", "|") + "\t" + start + "\t" + end + "\t" + (focused && page?.isFocused != false) + "\t" + actions)
    }
}
