# Arrow Keyboard

A standalone Android keyboard with a row of real arrow keys (◀ ▲ ▼ ▶) that move the cursor in any app. Separate from the
Empire OS app: its own APK, no permissions at all (no internet, so nothing typed can leave the phone), no libraries.

It lives under `scratch/` because `build.yml` skips `scratch/**`: a push here never starts a paid Empire OS APK build.

## What it does

- **Arrow row**: tap = one step, hold = keeps going. Sent as arrow key events through the field's `InputConnection`, so
  wrapped lines, emoji and web pages work like they do with a real keyboard. At the very start or end of the text the press
  is dropped (`ArrowKeyboardService.arrow`): many apps would otherwise jump to another button and close the keyboard.
  Browsers and terminals get the presses they need (`Field.leaves`, `Field.pretend`). Known limits: Firefox isn't on the browser
  list, so in web code editors there Up and Down can do nothing. Inside another app, an arrow can move on to the next text box from
  a web page (from an empty box, or sideways at the edge) and from an empty box that is marked like a terminal's.
- Number row, QWERTY, long press for symbols and accents (corner hints), two symbol pages, number and phone pads, `@` / `/`
  key in email / web address fields, shift, double tap = caps lock, hold shift, automatic capitals where the field asks.
- Enter does the field's own action (Send, Search, Next…) or a new line. Globe = Android's keyboard picker.
- Not in it: autocorrect, suggestions, double space for a period, swipe typing, emoji page, voice typing.
- With a physical (Bluetooth) keyboard connected, Android hides on-screen keyboards unless its "Show on-screen keyboard"
  setting is on. That is Android, not this app.

## Install on a Samsung

Open the APK from Drive and allow the install. If the phone refuses: Settings › Security and privacy › Auto Blocker off, install, then
turn it back on. Then open Arrow Keyboard: step 1 turns it on, step 2 picks it.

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
the text and cursor back from the app being typed into (`testapp`: native, web, Compose, password, number, terminal fields).
`TouchTest` (androidTest) covers what one-finger `adb` taps can't: two thumbs, held shift, long-press sliding.
Boot the emulator alone on the machine; two at once are too slow for the timings.
