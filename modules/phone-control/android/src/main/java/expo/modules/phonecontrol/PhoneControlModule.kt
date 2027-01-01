package expo.modules.phonecontrol

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.provider.Settings
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactContext
import com.facebook.react.jstasks.HeadlessJsTaskConfig
import com.facebook.react.jstasks.HeadlessJsTaskContext
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.util.concurrent.Executors

class PhoneControlModule : Module() {
  private val context: Context get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val hands = Executors.newSingleThreadExecutor() // one thing at a time, and never on the line other modules wait in
  private val ui = Handler(Looper.getMainLooper())

  private fun allowed(): Boolean {
    val list = Settings.Secure.getString(context.contentResolver, Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES) ?: return false
    val me = ComponentName(context, HandsService::class.java)
    return list.split(":").any { ComponentName.unflattenFromString(it) == me }
  }
  private fun open(i: Intent): Boolean = try { context.startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); true } catch (_: Throwable) { false }
  private fun service() = HandsService.live ?: throw HandsService.Refused("screen control is off")
  private fun answer(p: Promise, f: () -> Any?) = hands.execute {
    try { p.resolve(f()) } catch (e: HandsService.Refused) { p.reject("E_HANDS", e.message ?: "refused", null) } catch (e: Throwable) { p.reject("E_HANDS", e.message ?: e.toString(), e) }
  }

  override fun definition() = ModuleDefinition {
    Name("PhoneControl")
    Events("onHands")
    OnCreate { HandsService.emit = { ev -> try { sendEvent("onHands", mapOf("type" to ev)) } catch (_: Throwable) {} } }
    OnDestroy { HandsService.emit = null; HandsService.live?.let { it.halt(); it.overlay.hide() }; hands.shutdown() }

    // allowed: switched on in Accessibility settings; ready: it is running; pictures: this Android can give him a picture of the screen
    AsyncFunction("status") { mapOf("allowed" to allowed(), "ready" to (HandsService.live != null), "pictures" to (Build.VERSION.SDK_INT >= 30), "keeping" to LiveCallService.up) }
    AsyncFunction("openSettings") { open(Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS)) }
    AsyncFunction("openAppInfo") { open(Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + context.packageName))) }

    AsyncFunction("begin") { p: Promise -> answer(p) { service().begin() } }
    // At once, whatever else is going on (not in the line behind what he is doing).
    Function("halt") { HandsService.live?.halt(); true }
    Function("beat") { HandsService.live?.beat(); true }
    AsyncFunction("look") { t: Int, picture: Boolean, wait: Int, p: Promise -> answer(p) { service().look(t, picture, wait.toLong()) } }
    AsyncFunction("act") { t: Int, a: Map<String, Any?>, p: Promise -> answer(p) { service().act(t, a) } }
    AsyncFunction("apps") { p: Promise -> answer(p) { service().apps().map { it.first } } }
    Function("show") { mode: String, text: String -> HandsService.live?.overlay?.show(mode, text); true }
    // Something else is playing out loud: a "yes" the microphone hears could be a video's.
    Function("noisy") { (context.getSystemService(Context.AUDIO_SERVICE) as android.media.AudioManager).isMusicActive }
    AsyncFunction("bringBack") { HandsService.live?.bringBack(); true }

    // The call goes on behind other apps: the microphone notification, and JavaScript's timers.
    AsyncFunction("keepCall") { on: Boolean ->
      if (on) {
        // Android crashes an app whose microphone service starts without the microphone allowed
        if (context.checkSelfPermission(android.Manifest.permission.RECORD_AUDIO) != android.content.pm.PackageManager.PERMISSION_GRANTED) return@AsyncFunction false
        try { LiveCallService.start(context) } catch (e: Throwable) { android.util.Log.w("JarvisCall", "could not keep the call: ${e.message}"); return@AsyncFunction false }
        (appContext.reactContext as? ReactContext)?.let { rc -> ui.post { try { HeadlessJsTaskContext.getInstance(rc).startTask(HeadlessJsTaskConfig("JarvisLiveCall", Arguments.createMap(), 0, true)) } catch (e: Throwable) { android.util.Log.w("JarvisCall", "timers: ${e.message}") } } }
      } else LiveCallService.stop(context)
      true
    }
  }
}
