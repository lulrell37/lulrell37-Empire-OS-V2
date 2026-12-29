#!/usr/bin/env python3
"""Installs the signed keyboard on an emulator, turns it on through the real Settings screens, and types with it.

  python3 -I test-on-emulator.py <serial> [setup|fields|edges|restart|all] [folder for screenshots]

Every key press is a real touch on the key's place on the screen; every check reads the text and the cursor back
from the app being typed into (testapp), never from the keyboard.
"""
import os, re, subprocess, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
SERIAL, MODE = sys.argv[1], (sys.argv[2] if len(sys.argv) > 2 else 'all')
SHOTS = sys.argv[3] if len(sys.argv) > 3 else None
PKG = 'com.empireos.arrowkeyboard'
IME = PKG + '/.ArrowKeyboardService'
ADB = os.path.join(os.environ.get('ANDROID_HOME', ''), 'platform-tools', 'adb')
SHIFT, DEL, ENTER, GLOBE, ABC, SYM, SYM2, LEFT, UP, DOWN, RIGHT = 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11
NAMES = {LEFT: 'Left', UP: 'Up', DOWN: 'Down', RIGHT: 'Right'}
fails, passed = [], 0


def adb(*a, raw=False):
    r = subprocess.run([ADB, '-s', SERIAL, *a], capture_output=True, timeout=120)
    return r.stdout if raw else r.stdout.decode('utf-8', 'replace')


def sh(cmd): return adb('shell', cmd)


def shot(name):
    if not SHOTS: return
    os.makedirs(SHOTS, exist_ok=True)
    with open(os.path.join(SHOTS, name + '.png'), 'wb') as f: f.write(adb('exec-out', 'screencap', '-p', raw=True))


def ui():
    for _ in range(5):
        sh('uiautomator dump /sdcard/u.xml')
        x = sh('cat /sdcard/u.xml')
        if '<node' in x: return x
        time.sleep(1)
    return ''


def find(text, x=None):
    """Center of the first thing on screen whose text matches."""
    for n in re.findall(r'<node [^>]*>', x or ui()):
        t = re.search(r' text="([^"]*)"', n).group(1)
        if re.search(text, t):
            b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n).groups()))
            return (b[0] + b[2]) // 2, (b[1] + b[3]) // 2


def click(text, wait=12):
    end = time.time() + wait
    while time.time() < end:
        p = find(text)
        if p:
            sh('input tap %d %d' % p); time.sleep(1.2)
            return True
        time.sleep(.7)
    return False


def front(what, wait=25):
    end = time.time() + wait
    while time.time() < end:
        if re.search(r'mCurrentFocus=.*' + what, sh('dumpsys window | grep mCurrentFocus')): time.sleep(1.5); return True
        time.sleep(.6)
    return False


def check(name, ok, detail=''):
    global passed
    print(('PASS  ' if ok else 'FAIL  ') + name + ('' if ok else '   ' + str(detail)), flush=True)
    if ok: passed += 1
    else: fails.append(name)


def keys():
    """Where the keys are on screen right now."""
    out, k = sh('dumpsys activity service ' + IME), {}
    if 'KEYBOARD HIDDEN' in out: return k
    for l in out.splitlines():
        p = l.strip('\r').lstrip(' ').split('\t')
        if p[0] == 'KEY': k[p[2] if p[1] == '0' else int(p[1])] = (int(p[3]), int(p[4]))
    return k


ARROWS = (LEFT, UP, DOWN, RIGHT)


def reach(k):
    """The key's place, going to the page it is on first, as he would: arrows and symbols are behind !#1, letters behind ABC."""
    at = keys()
    if k not in at:
        sh('input tap %d %d' % at[ABC if ABC in at else SYM]); time.sleep(.35)
        at = keys()
    return at[k]


def tap(*ks, wait=.35):
    """Taps each key; it is looked up fresh, since the keys move from page to page."""
    for k in ks:
        sh('input tap %d %d' % reach(k))
        time.sleep(.05)
    time.sleep(wait)


slow = False


def pages():
    """The places of the keys on the page showing, and on the page behind !#1 or ABC."""
    here = keys(); door = ABC if ABC in here and SYM not in here else SYM
    if door not in here: return here, here, door
    sh('input tap %d %d' % here[door]); time.sleep(.35)
    there = keys(); back = ABC if door == SYM else SYM
    sh('input tap %d %d' % there[back]); time.sleep(.35)
    return here, there, door


def plan(ks):
    """Every tap for these keys, page changes included, worked out before the first one."""
    here, there, door = pages()
    out = []
    for k in ks:
        if k not in here:
            out.append(here[door])
            here, there, door = there, here, ABC if door == SYM else SYM
        out.append(here[k])
    return out


def burst(ks):
    """Taps quickly, one after another."""
    # Compose boxes lose arrow presses that come faster than the app draws, from a physical keyboard too (checked with
    # `input keyevent`), and an emulator draws slowly: people-speed taps there.
    ks = list(ks)
    sh(('; sleep .2; ' if slow else '; ').join('input tap %d %d' % at for at in plan(ks)))
    time.sleep(.35)


def hold(k, ms):
    x, y = reach(k)
    sh('input swipe %d %d %d %d %d' % (x, y, x, y, ms)); time.sleep(.4)


def field():
    for l in sh('dumpsys activity com.empireos.arrowtest/.TestActivity').splitlines():
        if 'FIELD\t' in l:
            p = l.strip('\r').split('FIELD\t')[1].split('\t')
            return {'text': p[0], 'at': int(p[1]), 'end': int(p[2]), 'in': p[3] == 'true', 'sent': int(p[4])}
    return {'text': None, 'at': None, 'end': None, 'in': None, 'sent': None}


def show(kind, text='', at=0, to=None):
    global slow
    slow = kind.startswith('compose')
    # From the home screen, so no other text box is opening its keyboard at the same moment (Android drops one of the two).
    for attempt in range(3):
        sh('am force-stop com.empireos.arrowtest; input keyevent HOME'); time.sleep(.8)
        sh("am start -n com.empireos.arrowtest/.TestActivity --es field %s --es text '%s' --ei at %d --ei to %d" % (kind, text, at, at if to is None else to))
        for _ in range(14):
            time.sleep(.6)
            if keys() and (kind == 'raw' or field()['in']):
                time.sleep(.8)
                return
        print('      (opening the %s field again: Android did not show the keyboard)' % kind)
    raise SystemExit('the keyboard never opened in the %s field' % kind)


def cursor(name, want, text=None):
    f = field()
    check('%s -> cursor at %s' % (name, want), f['at'] == want and f['end'] == want and f['in'] and (text is None or f['text'] == text), f)


def setup():
    sh('settings put system accelerometer_rotation 0')
    # Emulators report a built-in physical keyboard, and Android hides every on-screen one while that is so.
    sh('settings put secure show_ime_with_hard_keyboard 1')
    sh('ime reset')
    sh('pm uninstall ' + PKG)
    check('signed APK installs', 'Success' in adb('install', os.path.join(HERE, 'app/build/outputs/apk/release/app-release.apk')))
    adb('install', '-r', os.path.join(HERE, 'testapp/build/outputs/apk/debug/testapp-debug.apk'))
    check('not on before he turns it on', IME not in sh('ime list -s'))
    sh('am start -n %s/.SetupActivity' % PKG); front('SetupActivity')
    shot('1-setup')
    check('app opens', click('^1. Turn on Arrow Keyboard'))
    check('Android\'s own keyboard settings open', front('com.android.settings'))
    shot('2-settings')
    check('listed in Android settings', click('^Arrow Keyboard$'))
    if not find('^(OK|Ok)$'):                            # the name didn't do it: the switch on its row
        x, y = find('^Arrow Keyboard$')
        sh('input tap %d %d' % (int(re.findall(r'(\d+)x', sh('wm size'))[-1]) * .92, y)); time.sleep(1.2)
    for _ in range(2):                                   # "may collect what you type", then "after a restart"
        shot('3-warning')
        click('^(OK|Ok)$', 4)
    for _ in range(3):
        if find('^1. Turned on'): break
        sh('input keyevent BACK'); time.sleep(1.2)
    check('turned on in Settings', IME in sh('ime list -s'), sh('ime list -s'))
    check('choose button', click('^2. Choose Arrow Keyboard'))
    shot('4-picker')
    for _ in range(10):
        x = ui()
        if re.search('text="(Choose input method|Gboard)', x): break
        time.sleep(1)
    rows = [n for n in re.findall(r'<node [^>]*>', x) if 'text="Arrow Keyboard"' in n]
    p = rows and 'package="%s"' % PKG not in rows[-1] and find('.', rows[-1])   # the last one: a heading can come first
    check('picker lists it', bool(p), x[-500:])
    if p: sh('input tap %d %d' % p)
    time.sleep(1)
    now = sh('settings get secure default_input_method').strip()
    check('it is now the phone\'s keyboard', now == IME, now)
    check('both steps show done', bool(find('^1. Turned on')) and bool(find('^2. Chosen')))
    click('^Type a few lines')
    time.sleep(1.5)
    shot('5-first-use')
    check('keyboard shows', bool(keys()))


def restart():
    """Still his keyboard after the phone restarts and after an update is installed over it."""
    adb('install', '-r', os.path.join(HERE, 'app/build/outputs/apk/release/app-release.apk')); time.sleep(3)
    now = lambda: sh('settings get secure default_input_method').strip()
    check('still chosen after an update', now() == IME, now())
    show('multi', 'hello', 5); tap(LEFT); cursor('after an update: Left', 4)
    adb('reboot'); time.sleep(15); adb('wait-for-device')
    while sh('getprop sys.boot_completed').strip() != '1': time.sleep(2)
    time.sleep(25); sh('input keyevent 82'); time.sleep(3)
    check('still chosen after a restart', now() == IME, now())
    show('multi', 'hello', 5); tap(LEFT); cursor('after a restart: Left', 4)


def fields():
    three = 'alpha one|beta two|gamma three'             # | is a new line: rows start at 0, 10 and 19
    for kind in ('multi', 'web', 'webedit', 'compose'):
        show(kind, three, 13)
        cursor(kind + ': start', 13, three)
        tap(LEFT); cursor(kind + ': Left', 12)
        tap(LEFT, LEFT); cursor(kind + ': Left x2', 10)
        tap(LEFT); cursor(kind + ': Left over a line break', 9)
        tap(RIGHT, RIGHT, RIGHT, RIGHT); cursor(kind + ': Right x4', 13)
        tap(UP); cursor(kind + ': Up', 3) if kind == 'multi' else near(kind + ': Up', 0, 9)
        tap(DOWN); near(kind + ': Down', 10, 18)
        tap(DOWN); near(kind + ': Down again', 19, 30)
        if SHOTS: shot('field-' + kind)
        hold(LEFT, 1500)
        f = field(); check(kind + ': holding Left keeps moving', f['at'] < 15 and f['in'], f)
        hold(UP, 900); hold(LEFT, 2500); burst([LEFT] * 5 + [UP] * 3)
        cursor(kind + ': never leaves at the start', 0, three)
        hold(DOWN, 1200); hold(RIGHT, 2500); burst([RIGHT] * 5 + [DOWN] * 3)
        cursor(kind + ': never leaves at the end', 30, three)
        # typing where the arrows put the cursor
        burst([LEFT] * 5); burst(['x', 'y'])
        f = field(); check(kind + ': types at the moved cursor', f['text'] == 'alpha one|beta two|gamma xythree' and f['at'] == 27, f)
        tap(DEL, DEL); cursor(kind + ': Backspace', 25, three)

    for kind in ('single', 'webinput', 'compose1', 'email', 'password', 'name', 'login'):
        show(kind, 'hello', 3)
        tap(LEFT); cursor(kind + ': Left', 2)
        tap(RIGHT, RIGHT); cursor(kind + ': Right x2', 4)
        burst([RIGHT] * 6); cursor(kind + ': Right stops at the end', 5, 'hello')
        burst([DOWN] * 4); cursor(kind + ': Down stays in the field', 5, 'hello')
        burst([LEFT] * 3); burst([UP] * 4)
        f = field(); check(kind + ': Up stays in the field', f['in'] and f['text'] == 'hello', f)
        burst([LEFT] * 8); cursor(kind + ': Left stops at the start', 0, 'hello')
    for kind in ('number', 'phone'):
        show(kind, '12345', 3)
        check(kind + ': number keys', '5' in keys() and 'q' not in keys())
        tap(LEFT); cursor(kind + ': Left', 2)
        tap('7'); cursor(kind + ': types a digit', 3, '127345')

    show('webterm')
    for k in arrows(): tap(k)
    tap('l'); tap(UP)
    f = field(); check('web terminal inside an app: arrows reach its empty box', f['text'] == 'Left Up Down Right Up ' and f['in'], f)

    show('shell', '  ', 2)
    for i, k in enumerate(arrows()):
        tap(k); f = field(); check('terminal app with a pretend box: gets ' + NAMES[k], f['sent'] == i + 1, f)

    show('busy', 'ab', 2)
    burst([DEL, 'x', DEL, 'y', LEFT, 'z', DEL, 'w']); time.sleep(4)
    cursor('frozen app: Backspace, arrows and letters stay in order', 2, 'awy')

    show('frozen', 'ab', 2)
    taps = plan([LEFT, 'x', DEL, RIGHT, 'y', LEFT, DEL, 'z'] * 2)
    sh('logcat -c -b events; input tap %d %d' % box(0)); time.sleep(1.5)      # the app now hangs for 12 seconds
    sh('; '.join('input tap %d %d' % t for t in taps)); time.sleep(15)
    anr = [l for l in sh('logcat -d -b events').splitlines() if 'am_anr' in l and PKG in l]
    check('hung app: the keyboard does not hang with it', not anr and bool(keys()), anr)
    tap('q'); f = field(); check('hung app: typing goes on after it', 'q' in f['text'] and f['in'], f)
    show('frozen', 'some words that must not all be rubbed out by a key held in a hung app', 60)
    at = keys(); sh('input tap %d %d' % box(0)); time.sleep(1.5)
    sh('input swipe %d %d %d %d 7000' % (at[DEL] * 2)); time.sleep(9)
    f = field(); check('hung app: a held Backspace does not pile up', len(f['text']) > 35, f)
    show('label', 'hi', 2); tap(ENTER); f = field()
    check('Enter is a new line where the box asks for one', f['text'] == 'hi|' and f['sent'] == 0, f)
    for k, to in ((RIGHT, 2), (LEFT, 3)):                  # three Hebrew letters, cursor at their end (the left side)
        show('single', '\u05d0\u05d1\u05d2', 3); burst([k]); cursor('right-to-left text: ' + NAMES[k], to)

    # ---- from one box to the next ----
    show('webform')
    for y, name, want in ((0, 'email', '@'), (1, 'password', 'q'), (2, 'phone', '+'), (3, 'plain', 'q'), (1, 'password again', 'q')):
        sh('input tap %d %d' % box(y)); time.sleep(2.2)
        k, secret = keys(), ' SECRET' in sh('dumpsys activity service ' + IME)
        check('web form, %s box: right keys%s' % (name, ', letters not shown big' if 'pass' in name else ''),
              want in k and secret == ('pass' in name) and (want != 'q' or '+' not in k), (secret, [i for i in k if isinstance(i, str)]))
    show('form')
    for i, want, no in ((1, '+', 'q'), (2, 'q', '+'), (0, 'q', '+')):
        sh('input tap %d %d' % box(i)); time.sleep(1.5)
        check('native form, box %d: right keys' % (i + 1), want in keys() and no not in keys())

    show('multi')
    for k in arrows(): tap(k)
    cursor('empty field: arrows stay in it', 0, '')
    show('multi', 'a😀b👨‍👩‍👧c', 0)
    tap(RIGHT, RIGHT); cursor('emoji: Right steps over a whole one', 3)

    for k, want in ((LEFT, 0), (RIGHT, 5)):             # everything selected: the cursor goes to that side of it
        show('single', 'hello', 0, 5); tap(k); cursor('selected text: ' + NAMES[k], want, 'hello')
    edges()
    show('single', 'hello', 1, 4); tap(DEL); cursor('selected text: Backspace removes it', 1, 'ho')
    show('single', 'hello', 1, 4); tap('x'); cursor('selected text: typing replaces it', 2, 'hxo')

    show('raw')
    for k in arrows(): tap(k)
    f = field(); check('terminal or game field: gets all four arrows', f['text'] == 'DPAD_LEFT DPAD_UP DPAD_DOWN DPAD_RIGHT ', f)

    # ---- the rest of the keyboard ----
    show('multi')
    burst(list('qwertyuiopasdfghjklzxcvbnm1234567890,. '))
    f = field(); check('every letter, number, comma, period, space', f['text'] == 'qwertyuiopasdfghjklzxcvbnm1234567890,. ', f)
    show('multi')
    tap(SHIFT, 'a', 'b')
    f = field(); check('shift gives one capital', f['text'] == 'Ab', f)
    show('multi')
    tap(SYM); a = ''.join(k for k in keys() if isinstance(k, str) and k != ' ')
    burst([k for k in keys() if isinstance(k, str)]); f = field()
    check('every symbol on page 1', sorted(f['text'].replace(' ', '')) == sorted(a) and len(a) > 35, f)
    tap(SYM2); check('symbols page 2', '€' in keys()); tap('€', ABC, 'k')
    f = field(); check('back to letters', f['text'].endswith('€k'), f)
    show('multi')
    hold('e', 700); hold('q', 700); hold('.', 700); hold('p', 700)
    f = field(); check('long press', f['text'] == '|%?}', f)
    show('multi')
    burst(['a']); tap(ENTER); tap('b')
    cursor('Enter makes a new line', 3, 'a|b')
    show('send', 'hi', 2); tap(ENTER)
    f = field(); check('Enter presses Send', f['sent'] == 1 and f['text'] == 'hi', f)
    show('caps'); burst(['h', 'i', '.', ' ', 'y'])
    f = field(); check('capital at the start of a sentence', f['text'] == 'Hi. Y', f)
    show('multi', 'some words to rub out', 21); hold(DEL, 1600)
    f = field(); check('holding Backspace keeps deleting', len(f['text']) < 12, f)
    show('multi', 'hello', 5); tap(GLOBE, wait=1.5); shot('switch')
    check('globe key offers the other keyboards', bool(find('^(Choose|Select|Change).*(input|keyboard)|Gboard')))
    sh('input keyevent BACK'); time.sleep(1)

    # ---- the phone around it ----
    for rot in (1, 0):
        if rot: show('multi', 'hello there', 5)          # turned with the keyboard open
        sh('settings put system accelerometer_rotation 0; settings put system user_rotation %d' % rot); time.sleep(2.5)
        for _ in range(15):                              # a slow emulator turns late
            w, h = map(int, re.search(r'cur=(\d+)x(\d+)', sh('dumpsys window displays')).groups())
            if (w > h) == bool(rot): break
            time.sleep(1)
        check('screen is turned' if rot else 'screen is upright', (w > h) == bool(rot))
        time.sleep(2)
        f = field()
        if f['at'] != 5: burst([RIGHT] * (5 - f['at']))  # turning opens the test screen anew, with its first cursor
        tap(LEFT)
        cursor('sideways: Left' if rot else 'upright again: Left', 4, 'hello there')
        out = sh('dumpsys activity service ' + IME); m = re.search(r'KEYBOARD (\d+) (\d+)x(\d+)', out)
        size = list(map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1]))
        tall = size[0] if rot else size[1]
        print('      keyboard %s of a %d px screen' % (m.group(0), tall))
        check('keyboard leaves room for the app', int(m.group(3)) < tall * (.62 if rot else .45), m.group(0))
        if SHOTS: shot('sideways' if rot else 'upright')
    was = sh('wm density').split()[-1]
    sh('wm density %d' % (int(was) * 1.35)); time.sleep(5)
    show('multi', 'hello there', 5); tap(LEFT); cursor('biggest display size: Left', 4); shot('big')
    sh('wm density reset'); time.sleep(4)
    if int(sh('getprop ro.build.version.sdk')) >= 29:
        mode = lambda m: (sh('cmd overlay enable-exclusive --category com.android.internal.systemui.navbar.' + m), time.sleep(5))
        for m in ('threebutton', 'gestural'):
            mode(m); show('multi', 'hello there', 5); shot(m)
            at, h = keys()[' '], int(re.findall(r'x(\d+)', sh('wm size'))[-1])
            check(m + ' navigation: bottom row clear of the bar', at[1] < h - 100, at)
            tap(LEFT, ' '); cursor(m + ' navigation: Left, then Space', 5, 'hell o there')
    log = sh('logcat -d -b crash')
    check('no crash', PKG not in log, log[-800:])


def edges():
    """Presses that apps pass on to the next button when nothing moves."""
    for kind in ('single', 'multi', 'login'):
        for k, want in ((UP, 0), (DOWN, 5), (LEFT, 0), (RIGHT, 5)):
            show(kind, 'hello', 0, 5); tap(k); cursor('all of a %s box selected: %s stays in it' % (kind, NAMES[k]), want, 'hello')
    show('multi', 'hello|there', 0, 8); tap(UP); cursor('part of it selected: Up', 0)
    # A Hebrew word and a space, a period, a number: the line still runs right to left.
    word = '\u05e9\u05dc\u05d5\u05dd'
    for text in (word + ' ', word + '.', '1. ' + word):
        n = len(text)
        show('single', text, n); burst([RIGHT]); cursor('right-to-left line, at its end: Right goes back (%d)' % n, n - 1)
        show('single', text, n); burst([LEFT] * 3); cursor('right-to-left line, at its end: Left stays (%d)' % n, n)
    show('single', 'call ' + word, 9); burst([RIGHT] * 3); cursor('English line ending in Hebrew: Right stays', 9)
    show('single', 'call ' + word, 0); burst([LEFT] * 3); cursor('English line ending in Hebrew: Left stays at the start', 0)


def box(i):
    """The i-th text box of a form, as the test app reports it."""
    return [tuple(map(int, m)) for m in re.findall(r'BOX\t(\d+)\t(\d+)', sh('dumpsys activity com.empireos.arrowtest/.TestActivity'))][i]


def arrows(): return ARROWS


def near(name, lo, hi):
    f = field(); check('%s -> on the right line' % name, f['at'] is not None and lo <= f['at'] <= hi and f['in'], f)


if __name__ == '__main__':
    sh('logcat -c -b crash')
    if MODE in ('setup', 'all'): setup()
    if MODE in ('fields', 'all'): fields()
    if MODE == 'edges': edges()
    if MODE in ('restart', 'all'): restart()
    print('\nAndroid %s: %d passed, %d failed%s' % (sh('getprop ro.build.version.release').strip(), passed, len(fails), ''.join('\n  - ' + f for f in fails)))
    sys.exit(1 if fails else 0)
