# Arrow Keyboard

A standalone Android keyboard with real arrow keys (◀ ▲ ▼ ▶) that move the cursor in any app, and the tools of the Samsung
Keyboard in a row on top. Separate from the Empire OS app: its own APK.

It lives under `scratch/` because `build.yml` skips `scratch/**`: a push here never starts a paid Empire OS APK build.

## The tool row (`Tool.java`, `Board.java`)

| Button | What it does | Where it runs |
| --- | --- | --- |
| ✦ AI (`AiPanel`, `Ai`) | Spelling and grammar, writing styles, shorter / longer / summarize, Write it for me. Works on the selection or the whole box; shows the result, changes nothing until Replace. If the phone turns meanwhile, tapping ✦ again brings it back (`Kept`) | His Empire OS server: `/ai/anthropic/v1/messages` (Haiku, his Claude subscription), then `/ai/xai` (Grok) when that is down. No server change. Needs the server key once (setup screen) |
| Emoji (`EmojiPanel`, `Emojis`) | Every emoji the phone can draw, last used, search, hold for skin tones | On the phone (`assets/emoji.txt`, made by `tools/make-emoji.py`) |
| Translate (`TranslateBar`, `Translate`) | Type or paste in the bar, the text box fills with the other language live; Enter ends a piece, then Backspace and the arrows work on the text box | On the phone, Google ML Kit; each language is one ~30 MB download he taps for |
| Clipboard (`Clips`) | Last 40 copied texts and pictures, pin, delete, clear. Clips marked secret are never kept | On the phone, private storage |
| Style | Standard, floating (drag bar, stays where he puts it), split (the number and phone pads stay whole) | |
| Handwriting (`WritePanel`, `Handwriting`) | A sheet to write on with pen or finger. `PenWriting`: the pen also writes straight on a text box, where the phone hands the pen to the keyboard (tested on stock Android 14 and 16; not on a Galaxy, which has its own S Pen to text) | On the phone, Google ML Kit; one ~20 MB download |
| Saved logins (`Logins`) | Logins from the phone's password app (Samsung Pass on a Galaxy) show in the row by themselves on Android 11 and up, if that app offers them to keyboards (tested with a stand-in, not with Samsung Pass itself; otherwise Android shows them at the box); the panel asks Android to fill the box (web pages and some apps don't listen: there, touch the box), opens Samsung Pass, opens the page to choose the password app | Android's autofill |
| Settings (`Panel.settings`) | Vibrate (needs the phone's own touch vibration on), sound, letter bubble, capitals, clipboard, height, style, handwriting language, AI. Translate's languages are picked in its own bar | |

- The keyboard never sees a saved login: Android draws it and fills it in. Samsung lets only its own keyboard list Samsung Pass
  entries inside itself, so that list can't be copied here.
- Locked phone: clipboard, AI, logins and settings stay shut. Password boxes: no AI, translate or handwriting (a box whose app is showing the password counts as an ordinary one, as terminals are marked the same).
- Internet permission is for the AI tools, the language downloads and the anonymous usage counts Google's ML Kit sends (never his words). The key goes out over https only (`Ai.address`).
- Setup is on `SetupActivity` (the app icon); the key is the server's `SYNC_TOKEN`.

## The keys

- **Arrow keys** are on the number and symbol screens (`!#1`, both pages, and the number and phone pads), right over the space bar;
  never on the letters. Tap = one step, hold = keeps going. Sent as arrow key events through the field's `InputConnection`, so
  wrapped lines, emoji and web pages work like they do with a real keyboard. At the very start or end of the text the press
  is dropped (`ArrowKeyboardService.arrow`): many apps would otherwise jump to another button and close the keyboard.
  Browsers and terminals get the presses they need (`Field.leaves`, `Field.pretend`). Known limits: Firefox isn't on the browser
  list, so in web code editors there Up and Down can do nothing. Inside another app, an arrow can move on to the next text box from
  a web page (from an empty box, or sideways at the edge) and from an empty box that is marked like a terminal's.
- Number row, QWERTY, long press for symbols and accents (corner hints), two symbol pages, number and phone pads, `@` / `/`
  key in email / web address fields, shift, double tap = caps lock, hold shift, automatic capitals where the field asks.
- Enter does the field's own action (Send, Search, Next…) or a new line. Globe = Android's keyboard picker.
- Not in it: autocorrect, word suggestions, double space for a period, swipe typing, voice typing, stickers and GIFs.
- With a physical (Bluetooth) keyboard connected, Android hides on-screen keyboards unless its "Show on-screen keyboard"
  setting is on. That is Android, not this app.

## Install on a Samsung

Open the APK from Drive and allow the install. If the phone refuses: Settings › Security and privacy › Auto Blocker off, install, then
turn it back on. Then open Arrow Keyboard: step 1 turns it on, step 2 picks it.
An update installs over the old one and stays the chosen keyboard.

## Build

    export JAVA_HOME=<JDK 17> ANDROID_HOME=<sdk> ARROW_KEYSTORE_PROPS=<path>/keystore.properties
    ./gradlew :app:testReleaseUnitTest :app:assembleRelease      # app/build/outputs/apk/release/app-release.apk

**The signing key is not in the repo.** The owner keeps it privately, with its
`keystore.properties` (fix `storeFile` in it to where you put the key). An update must be signed with
that same key and must not have a lower `versionCode`, or the phone refuses to install it over the old one.

## Test

    ./gradlew :app:assembleRelease :testapp:assembleDebug        # the signed APK is the one tested
    ./gradlew :app:connectedDebugAndroidTest                     # TouchTest, on the running emulator
    python3 -I test-on-emulator.py emulator-5554 all <screenshot folder>

`test-on-emulator.py` installs the signed APK, turns it on through the real Settings screens, taps keys on screen and reads
the text and cursor back from the app being typed into (`testapp`: native, web, Compose, password, number, terminal fields, a chat that
takes pictures, a sign-in page with a stand-in password app). `tools` covers the tool row, with a stand-in for the Empire OS server;
`locked` the lock screen and the first unlock after a restart. Translate and handwriting download their languages: it needs internet.
`tools/real-apps.py` tries the tools in Google Messages and Chrome with the live AI (`tools/ai-forward.mjs`); `tools/demo.py` records a video.
`TouchTest` (androidTest) covers what one-finger `adb` taps can't: two thumbs, held shift, long-press sliding.
Boot the emulator alone on the machine; two at once are too slow for the timings.
