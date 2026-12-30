#!/usr/bin/env python3
"""Records a short video of the tools on a running emulator, Android 14 or later, after `test-on-emulator.py <serial> setup`.

  python3 -I tools/demo.py emulator-5554 demo.mp4

The AI part: `node tools/ai-forward.mjs &` first. Languages and the AI connection are seen to before the recording starts.
"""
import os, runpy, subprocess, sys, time

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test-on-emulator.py')
SERIAL_, OUT = sys.argv[1:3]
sys.argv = [SCRIPT, SERIAL_, 'none']
globals().update({k: v for k, v in runpy.run_path(SCRIPT).items() if not k.startswith('__')})

adb('reverse', 'tcp:8099', 'tcp:8099'); connect('any'); show('multi')
for tool, ready, shut in (('Translate', 'Type here', 'Close translate'), ('Handwriting', 'Writing area', 'ABC')):
    press(tool, 2); until(lambda: has(ready) or has('Download'))
    if has('Download'): press('Download'); until(lambda: has(ready), 180)
    press(shut)
sh('settings put secure autofill_service com.empireos.arrowtest/.LoginService; am force-stop com.empireos.arrowtest; am force-stop com.google.android.apps.messaging')
sh('am start -n %s/.SetupActivity' % PKG); front('SetupActivity'); click('^Type a few lines'); time.sleep(1.5)
r = subprocess.Popen([ADB, '-s', SERIAL, 'shell', 'screenrecord --bit-rate 5000000 --size 720x1600 --time-limit 175 /sdcard/d.mp4'])
time.sleep(1)
burst('hello there'); time.sleep(.5); tap(SYM); time.sleep(1); tap(LEFT, LEFT, LEFT, wait=.6); tap(RIGHT, RIGHT, RIGHT, wait=.6); tap(ABC)
press('Emoji', 1.5); press('Emoji 😀', .6); press('Food', 1.2); press('Emoji 🍎', .8); press('ABC')
tap(ENTER); press('Translate', 1.5); until(lambda: has('Type here')); burst('see you tomorrow'); time.sleep(2); press('Close translate')
tap(ENTER); press('Handwriting', 2); x, y = views()['Writing area']; sh(handwrite('HI', x - 300, y - 110, 160, 200)); time.sleep(2); press('ABC')
press('Keyboard style', 1.2); press('Floating keyboard', 1.5); x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 900' % (x, y, x - 60, y - 500)); time.sleep(1); press('Keyboard style', 1); press('Split keyboard', 1.5); press('Keyboard style', 1); press('Standard keyboard', 1)
press('Settings', 2); press('ABC')
show('multi', 'i dont no wher he go yesterday', 30); press('AI writing tools', 1.5); press('Spelling and grammar', 1); until(lambda: has('Replace')); time.sleep(1.2); press('Replace', 1.5)
press('Clipboard', 2); press('ABC')
show('signin'); time.sleep(2.5); press('Saved login', 2.5)
sh('pkill -2 screenrecord'); r.wait(); time.sleep(2); adb('pull', '/sdcard/d.mp4', OUT)
