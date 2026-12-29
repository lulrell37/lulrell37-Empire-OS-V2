# Arrow Keyboard

A standalone Android keyboard with a row of real arrow keys (◀ ▲ ▼ ▶) that move the cursor in any app. Separate from the
Empire OS app: its own APK, no permissions at all (no internet, so nothing typed can leave the phone), no libraries.

It lives under `scratch/` because `build.yml` skips `scratch/**`: a push here never starts a paid Empire OS APK build.

## What it does

- **Arrow row**: tap = one step, hold = keeps going. Sent as arrow key events through the field's `InputConnection`, so
  wrapped lines, emoji and web pages work like they do with a real keyboard. At the very start or end of the text the press
  is dropped (`ArrowKeyboardService.arrow`): many apps would otherwise jump to another button and close the keyboard.
  In browsers (Chrome, Samsung Internet, Edge…) web text boxes get every press, so web terminals work there. A web terminal inside another
  app doesn't get Up / Down while its box is empty (`Field.leaves`). Firefox isn't on the browser list.
- Number row, QWERTY, long press for symbols and accents (corner hints), two symbol pages, number and phone pads, `@` / `/`
  key in email / web address fields, shift, double tap = caps lock, hold shift, automatic capitals where the field asks.
- Enter does the field's own action (Send, Search, Next…) or a new line. Globe = Android's keyboard picker.
- Not in it: autocorrect, suggestions, double space for a period, swipe typing, emoji page, voice typing.
- With a physical (Bluetooth) keyboard connected, Android hides on-screen keyboards unless its "Show on-screen keyboard"
  setting is on. That is Android, not this app.

## Build

    export JAVA_HOME=<JDK 17> ANDROID_HOME=<sdk> ARROW_KEYSTORE_PROPS=<path>/keystore.properties
    ./gradlew :app:testReleaseUnitTest :app:assembleRelease      # app/build/outputs/apk/release/app-release.apk

**The signing key is not in the repo.** It is in the owner's Drive (Empire OS Job Files › this job's folder:
`arrow-keyboard-signing.jks` and `keystore.properties`; fix `storeFile` to where you put it). An update must be signed with
that same key and must not have a lower `versionCode`, or the phone refuses to install it over the old one.

## Test

    ./gradlew :app:assembleRelease :testapp:assembleDebug        # the signed APK is the one tested
    ./gradlew :app:connectedDebugAndroidTest                     # TouchTest, on the running emulator
    python3 -I test-on-emulator.py emulator-5554 all <screenshot folder>

`test-on-emulator.py` installs the signed APK, turns it on through the real Settings screens, taps keys on screen and reads
the text and cursor back from the app being typed into (`testapp`: native, web, Compose, password, number, terminal fields).
`TouchTest` (androidTest) covers what one-finger `adb` taps can't: two thumbs, held shift, long-press sliding.
Boot the emulator alone on the machine; two at once are too slow for the timings.
