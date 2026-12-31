#!/usr/bin/env python3
"""Records the three words, the space bar and the floating size, on a running emulator after `test-on-emulator.py <serial> setup`.

  python3 -I tools/demo-new.py emulator-5554 <folder>        one clip each: words.mp4, slide.mp4, size.mp4 (vibration can't be filmed)
"""
import os, re, runpy, subprocess, sys, time

SCRIPT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'test-on-emulator.py')
SERIAL_, OUT = sys.argv[1:3]
sys.argv = [SCRIPT, SERIAL_, 'none']
globals().update({k: v for k, v in runpy.run_path(SCRIPT).items() if not k.startswith('__')})
os.makedirs(OUT, exist_ok=True)


def film(name, act):
    r = subprocess.Popen([ADB, '-s', SERIAL, 'shell', 'screenrecord --bit-rate 6000000 --size 720x1600 --time-limit 120 /sdcard/d.mp4'])
    time.sleep(1.5); act(); time.sleep(1.5); sh('pkill -2 screenrecord'); r.wait(); time.sleep(1.5)
    adb('pull', '/sdcard/d.mp4', os.path.join(OUT, name + '.mp4')); print(name, repr(field()['text']))


def moves(points, wait=.03):
    """One finger, held half a second first, then along these points."""
    (x, y), rest = points[0], points[1:]
    sh('input motionevent DOWN %d %d; sleep .6; ' % (x, y) + '; '.join('input motionevent MOVE %d %d; sleep %s' % (*p, wait) for p in rest) + '; sleep .4; input motionevent UP %d %d' % points[-1])


def words_():
    for c in 'see you': tap(c, wait=.15)
    tap(' ', wait=.3)
    for c in 'agsin': tap(c, wait=.45)
    time.sleep(1); tap(' ', wait=1.2)
    for c in 'tomor': tap(c, wait=.45)
    time.sleep(.8); press('Suggestion 2', 1.2)


def slide_():
    x, y = keys()[' ']; d = 260
    there = [(x + d // 2 - d * i // 24, y) for i in range(25)]; moves(there + there[::-1]); time.sleep(.8)
    moves(there[:16]); time.sleep(.5)
    for c in 'x': tap(c, wait=.8)


def size_():
    dp = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160
    def pull(x, y, dx, dy): sh('input swipe %d %d %d %d 1300' % (max(4, x), y, x + dx * dp, y + dy * dp)); time.sleep(.7); return card()
    press('Resize keyboard', 1.2); a = card()
    a = pull(a[2], a[1], -110, 0) if a[2] - a[0] > 300 * dp else a
    a = pull(a[0], a[1], 0, -110); a = pull(a[2], a[1], 60, 60); a = pull(a[0], a[3], 30, 40); time.sleep(.5)
    press('Done', 1); burst('still types'); time.sleep(.8)


sh('settings put system show_touches 1')
if __name__ == '__main__':
    show('multi'); standard(); film('words', words_)
    show('multi', 'the quick brown fox jumps over the lazy dog', 43); film('slide', slide_)
    show('multi', 'hello ', 6); press('Keyboard style'); press('Floating keyboard', 1.5)
    w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]); x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, x, y - 260)); time.sleep(1)
    if has('Resize keyboard'): press('Resize keyboard'); press('Reset'); press('Done')
    film('size', size_); standard()
    sh('settings put system show_touches 0')
