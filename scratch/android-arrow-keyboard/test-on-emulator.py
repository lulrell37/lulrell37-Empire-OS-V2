#!/usr/bin/env python3
"""Installs the signed keyboard on an emulator, turns it on through the real Settings screens, and types with it.

  python3 -I test-on-emulator.py <serial> [setup|fields|edges|tools|hand|ai|words|slide|size|buzz|new|locked|restart|all] [folder for screenshots]

Every key press is a real touch on the key's place on the screen; every check reads the text and the cursor back
from the app being typed into (testapp), never from the keyboard.
"""
import http.server, json, os, re, subprocess, sys, threading, time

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
        t = re.search(r' text="([^"]*)"', n)
        if t and re.search(text, t.group(1)):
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
    at = keys() or until(keys) and keys() or {}                       # a phone just restarted can take a moment to answer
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
    seen = tuple(sorted(here.items(), key=str))         # the same page in the same place has the same page behind it
    if seen in behind: return here, behind[seen], door
    sh('input tap %d %d' % here[door]); time.sleep(.35)
    there = keys(); back = ABC if door == SYM else SYM
    sh('input tap %d %d' % there[back]); time.sleep(.35)
    behind[seen] = there
    return here, there, door


behind = {}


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


def views():
    """The buttons on the keyboard that are not keys, by name."""
    d = {}
    for l in sh('dumpsys activity service ' + IME).splitlines():
        p = l.strip('\r').lstrip(' ').split('\t')
        if p[0] == 'VIEW': d.setdefault(p[1], (int(p[2]), int(p[3])))
    return d


def has(name): return any(x.startswith(name) for x in views())


def until(ok, wait=15):
    end = time.time() + wait
    while time.time() < end:
        if ok(): return True
        time.sleep(.5)
    return False


def press(name, wait=1.0, tries=20):
    for _ in range(tries):
        for n, at in views().items():
            if n == name or n.startswith(name):
                sh('input tap %d %d' % at); time.sleep(wait)
                return True
        time.sleep(.5)
    check('there is a "%s" to tap' % name, False, list(views()))      # so nothing passes because nothing was tapped
    return False


def show(kind, text='', at=0, to=None, more=''):
    global slow
    slow = kind.startswith('compose')
    # From the home screen, so no other text box is opening its keyboard at the same moment (Android drops one of the two).
    for attempt in range(3):
        sh('am force-stop com.empireos.arrowtest; input keyevent HOME'); time.sleep(.8)
        sh("am start -n com.empireos.arrowtest/.TestActivity --es field %s --es text '%s' --ei at %d --ei to %d %s" % (kind, text, at, at if to is None else to, more))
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
        if not until(keys, 8):                           # the test screen asked for the keyboard while Android was still turning, and Android dropped it
            print('      (tapping the box to get the keyboard back)'); sh('input tap %d %d' % box(0)); until(keys, 8)
        f = field()
        if f['at'] != 5: burst([RIGHT] * (5 - f['at']) if f['at'] < 5 else [LEFT] * (f['at'] - 5))  # turning opens the test screen anew, with its first cursor; a tap on the box puts it at the end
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


# ---- the tool row ----

# Block letters as straight pen strokes in a box of 1 x 1.
LETTERS = {'H': [(0, 0, 0, 1), (0, .5, .7, .5), (.7, 0, .7, 1)], 'E': [(0, 0, 0, 1), (0, 0, .6, 0), (0, .5, .5, .5), (0, 1, .6, 1)],
           'I': [(.3, 0, .3, 1)], 'M': [(0, 1, 0, 0), (0, 0, .4, .6), (.4, .6, .8, 0), (.8, 0, .8, 1)],
           'A': [(.35, 0, 0, 1), (.35, 0, .7, 1), (.15, .6, .55, .6)], 'N': [(0, 1, 0, 0), (0, 0, .65, 1), (.65, 1, .65, 0)]}


def handwrite(word, x, y, w, h, tool=''):
    return '; '.join('input %s swipe %d %d %d %d 60' % (tool, x + (i + a) * w, y + b * h, x + (i + c) * w, y + d * h)
                     for i, ch in enumerate(word) for a, b, c, d in LETTERS[ch])


class Ai(http.server.BaseHTTPRequestHandler):
    """Stands in for the Empire OS server: the same two routes, the same shapes, the key checked. `mode` is how it behaves."""
    mode, seen = 'ok', []

    def do_POST(self):
        body = json.loads(self.rfile.read(int(self.headers['content-length'])))
        Ai.seen.append((self.path, body))
        text = body['messages'][-1]['content'].split('<text>\n')[1].split('\n</text>')[0]
        if Ai.mode == 'slow': time.sleep(12)
        code, out, lead = 200, None, b''
        if self.headers['authorization'] != 'Bearer good-key': code, out = 401, {'error': 'unauthorized'}
        elif self.path == '/ai/anthropic/v1/messages':
            if Ai.mode in ('down', 'refused'): lead, out = b'     ', {'type': 'error', 'error': {'type': 'overloaded_error', 'message': 'no'}}   # late: the 200 already went
            else: out = {'content': [{'type': 'text', 'text': 'claude: ' + text.upper()}]}
        elif Ai.mode == 'refused': code, out = 403, {'error': 'x'}
        elif self.path == '/ai/xai/v1/chat/completions': out = {'choices': [{'message': {'content': 'grok: ' + text.upper()}}]}
        else: code, out = 404, {'error': 'no route'}
        if Ai.mode == 'broken': code, out = 500, {'error': 'x'}
        b = lead + json.dumps(out).encode()
        try:
            self.send_response(code); self.send_header('content-length', str(len(b))); self.end_headers(); self.wfile.write(b)
        except OSError: pass

    def log_message(self, *a): pass


def turn(rot):
    """Turns the phone with the keyboard open, and waits for it."""
    sh('settings put system accelerometer_rotation 0; settings put system user_rotation %d' % rot)
    def there():
        w, h = map(int, re.search(r'cur=(\d+)x(\d+)', sh('dumpsys window displays')).groups())
        return (w > h) == bool(rot)
    until(there, 20); time.sleep(3)
    for _ in range(4):                               # Android can drop the keyboard while it turns, and the page can still be sliding when it is tapped
        if until(keys, 8) and field()['in']: break
        sh('input tap %d %d' % box(0)); time.sleep(1.5)


def reopen(what):
    """AI again. An app can start its text box a second time a moment after the turn, which closes a tool: then once more, as anyone would."""
    press('AI writing tools', 2)
    if not any(has(w) for w in ('Casual', 'Replace', 'Try again', 'What should')): press('AI writing tools', 2)
    return has(what)


def turned_ai():
    """Turning the phone builds the keyboard anew: what the AI had open is one tap away."""
    show('multi', 'some words', 10); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); n = len(Ai.seen)
    turn(1); ok = reopen('Replace'); check('AI, phone turned: the answer is still there, not asked for again', ok and len(Ai.seen) == n, list(views()))
    if SHOTS: shot('ai-turned')
    turn(0); check('AI, turned back: still there', reopen('Replace'), list(views()))
    press('Replace'); f = field(); check('AI, phone turned: Replace still works', f['text'] == 'claude: SOME WORDS', f)
    press('AI writing tools'); check('AI: used, the next time starts over', has('Casual') and not has('Replace'), list(views()))
    press('Write it for me'); burst('ask bo'); turn(1); ok = reopen('What should'); check('AI, phone turned: a request half typed waits too', ok and len(Ai.seen) == n, list(views()))
    burst('b'); tap(ENTER, wait=2); until(lambda: has('Insert')); press('Insert'); check('AI, phone turned: and is finished and sent', 'claude: ASK BOB' in field()['text'], field())
    Ai.mode = 'slow'; press('AI writing tools'); press('Casual'); turn(0); n = len(Ai.seen); ok = reopen('Try again')
    check('AI, turned before the answer: says so, sends nothing by itself', ok and len(Ai.seen) == n, list(views())); Ai.mode = 'ok'; time.sleep(12)
    press('Try again', 2); check('AI, turned before the answer: Try again', until(lambda: has('Replace')))
    press('ABC') if has('ABC') else press('AI writing tools'); check('AI: closed by him', 'q' in keys())
    turn(1); ok = reopen('Casual'); check('AI: what he closed himself stays closed when the phone turns', ok and not has('Replace'), list(views())); press('ABC')
    press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); turn(0); tap('q', DEL); ok = reopen('Casual')
    check('AI, phone turned, and he typed on: starts over', ok and not has('Replace'), list(views())); press('ABC')
    show('multi', 'hey', 3); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace'))
    show('multi', 'you', 3); press('AI writing tools'); check('AI: another box, no turn: starts over', has('Casual') and not has('Replace'), list(views())); turn(0)
    show('multi', 'hey', 3); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); turn(1); time.sleep(15)
    turn(0); ok = reopen('Replace'); check('AI: turned, and turned back later: still there', ok, list(views())); time.sleep(15)
    show('multi', 'you', 3); press('AI writing tools'); check('AI: turned, then another box later: starts over', ok and has('Casual') and not has('Replace'), list(views())); turn(0)


def webvalues():
    """What is in each box of the web form."""
    m = re.search(r'VALUES\t(.*)', sh('dumpsys activity com.empireos.arrowtest/.TestActivity'))
    return json.loads(m.group(1)) if m else None


def connect(key):
    """Types the server and key in on the app's own screen."""
    sh('am force-stop com.empireos.arrowtest; am start -n %s/.SetupActivity --ez ai true' % PKG); front('SetupActivity')
    def boxes(): return [n for n in re.findall(r'<node [^>]*>', ui()) if 'class="android.widget.EditText"' in n]
    def into(i):                                     # with the keyboard away first: it covers the lower boxes, and a tap there would be a key
        if 'mInputShown=true' in sh('dumpsys input_method'): sh('input keyevent BACK'); time.sleep(1)
        until(lambda: len(boxes()) == 3); time.sleep(.5)
        b = list(map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', boxes()[i]).groups()))
        sh('input tap %d %d' % ((b[0] + b[2]) // 2, (b[1] + b[3]) // 2)); time.sleep(1)
    into(1)
    sh('input keyevent MOVE_END; input keyevent ' + ' '.join(['DEL'] * 70) + '; input text http://127.0.0.1:8099')
    into(2); sh('input keyevent MOVE_END; input keyevent ' + ' '.join(['DEL'] * 20) + '; input text ' + key); time.sleep(1)
    hidden = key not in ui()
    sh('input keyevent BACK'); time.sleep(1)
    for turn in (1, 0): sh('settings put system user_rotation %d' % turn); time.sleep(2)       # what he pasted stays when the phone turns
    click('^Connect( again)?$'); time.sleep(3)
    return hidden


def ai():
    """The AI tools, from before the key is put in: needs a fresh `setup`."""
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 8099), Ai)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    adb('reverse', 'tcp:8099', 'tcp:8099')
    show('multi', 'some words', 10); press('AI writing tools'); check('AI: asks to be connected first', has('Connect the AI') and not Ai.seen)
    show('multi', more='--es copy good-key'); time.sleep(1); press('Clipboard'); check('AI: (the key was copied)', has('Clip 1'))
    connect('bad-key'); check('AI: a wrong key is refused, and said', 'key is wrong' in ui())
    show('multi', 'some words', 10); press('AI writing tools'); check('AI: a refused key is not kept', has('Connect the AI'))
    Ai.mode = 'refused'; connect('good-key'); u = ui(); check('AI: Claude down and Grok says no: his good key is not called wrong', 'key is wrong' not in u and 'not answering' in u); Ai.mode = 'ok'
    check('AI: the key is not shown while typed', connect('good-key')); check('AI: connects', bool(find('^Connected')))
    show('multi'); press('Clipboard'); check('AI: the key does not stay in the clipboard', not has('Clip 1'), list(views()))
    Ai.seen.clear()
    show('multi', ' some words|two ', 5); press('AI writing tools')
    if SHOTS: shot('ai')
    check('AI: nothing sent by opening it', not Ai.seen)
    press('Spelling and grammar', 2); until(lambda: has('Replace')); f = field()
    check('AI: nothing changes before he says so', f['text'] == ' some words|two ', f)
    if SHOTS: shot('ai-result')
    press('Replace'); f = field(); check('AI: replaces all of it, spaces at the ends kept', 'SOME WORDS|TWO' in f['text'] and f['text'].startswith(' claude:') and f['text'].endswith(' '), f)
    show('multi', 'keep THIS part keep', 5, 9); press('AI writing tools'); press('Polite', 2); until(lambda: has('Replace')); press('Replace')
    f = field(); check('AI: only the selected words', f['text'] == 'keep claude: THIS part keep', f)
    for kind in ('web', 'compose'):
        show(kind, 'some words', 4); press('AI writing tools'); press('Shorter', 2); until(lambda: has('Replace')); press('Replace')
        f = field(); check('AI: works in a %s box' % kind, f['text'] == 'claude: SOME WORDS', f)
    show('multi'); press('AI writing tools'); press('Casual'); check('AI: an empty box has nothing to rewrite', len(field()['text']) == 0 and not has('Stop'))
    press('Write it for me'); burst('ask bo'); tap(LEFT, LEFT, 'x', DEL); f = field(); check('AI: the request is typed in the bar, not in his text', f['text'] == '', f)
    tap(ENTER, wait=2); until(lambda: has('Insert')); press('Insert'); f = field(); check('AI: writes it for him', f['text'] == 'claude: ASK BO', f)
    Ai.mode = 'down'; show('multi', 'hey', 3); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); press('Replace')
    f = field(); check('AI: Claude down, Grok answers', f['text'] == 'grok: HEY', f)
    Ai.mode = 'broken'; show('multi', 'hey', 3); press('AI writing tools'); press('Casual', 2); check('AI: both down: says so, text untouched', until(lambda: has('Try again')) and field()['text'] == 'hey')
    Ai.mode = 'ok'; press('Try again', 2); check('AI: Try again', until(lambda: has('Replace')))
    Ai.mode = 'slow'; show('multi', 'hey', 3); press('AI writing tools'); press('Casual'); press('Stop'); time.sleep(13)
    check('AI: Stop stops it for good', has('Spelling and grammar') and field()['text'] == 'hey', list(views())); Ai.mode = 'ok'
    show('multi', 'hey', 3); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); sh('input text zz'); time.sleep(1); press('Replace')
    f = field(); check('AI: text changed meanwhile is never overwritten', f['text'] == 'heyzz', f)
    show('odd', 'some words', 4); press('AI writing tools'); press('Casual', 2); until(lambda: has('Replace')); press('Replace')
    press('Back'); press('ABC'); tap('q'); f = field(); check('AI: an editor it cannot replace in keeps its text and cursor', f['text'] == 'someq words', f)
    n = len(Ai.seen); show('password', 'hunter2', 7); press('AI writing tools'); check('AI: not in a password box', not has('Spelling') and len(Ai.seen) == n, list(views()))
    press('Translate'); check('translate: not in a password box', not has('From language'))
    press('Handwriting'); check('handwriting: not in a password box', not has('Writing area') and 'q' in keys())
    show('frozen', 'hey', 3); press('AI writing tools'); at = views()['Casual']
    sh('logcat -c -b events; input tap %d %d' % box(0)); time.sleep(1.5); sh('input tap %d %d; sleep 1; input tap %d %d' % (at * 2)); time.sleep(14)
    anr = [l for l in sh('logcat -d -b events').splitlines() if 'am_anr' in l and PKG in l]
    check('AI: with a hung app the keyboard does not hang', not anr and bool(views()), anr)
    turned_ai()
    server.shutdown()


def tools():
    sdk = int(sh('getprop ro.build.version.sdk'))
    # ---- where the arrows are ----
    show('multi', 'hello', 5)
    k, v = keys(), views()
    check('letters screen: no arrow keys', not any(a in k for a in ARROWS))
    top = [n for n in ('AI writing tools', 'Emoji', 'Translate', 'Clipboard', 'Keyboard style', 'Handwriting', 'Saved logins', 'Settings') if n in v]
    check('tool row: all eight tools, in one row over the keys', len(top) == 8 and len({v[n][1] for n in top}) == 1 and v['AI writing tools'][1] < k['1'][1], v)
    tap(SYM); k = keys()
    check('numbers screen: all four arrows, over the space bar and not on top', all(a in k for a in ARROWS) and k['1'][1] < k[LEFT][1] < k[' '][1]
          and len({k[a][1] for a in ARROWS}) == 1 and views()['Emoji'][1] < k['1'][1])
    tap(SYM2); check('second symbols screen has them too', all(a in keys() for a in ARROWS))
    if SHOTS: shot('numbers')

    # ---- emoji ----
    show('multi', 'hi ', 3)
    press('Emoji', 2)
    if SHOTS: shot('emoji')
    press('Emoji 😀'); press('Emoji 😂')
    f = field(); check('emoji: typed where the cursor is', f['text'] == 'hi 😀😂', f)
    press('Backspace'); f = field(); check('emoji: Backspace takes a whole one', f['text'] == 'hi 😀', f)
    press('Flags'); check('emoji: the kinds jump', until(lambda: has('Emoji 🏁')), list(views()))
    press('Search emoji'); burst('taco'); check('emoji: search finds it', until(lambda: has('Found 🌮')), list(views()))
    if SHOTS: shot('emoji-search')
    press('Found 🌮'); f = field(); check('emoji: from the search', f['text'] == 'hi 😀🌮', f)
    press('Close emoji row'); check('emoji: back to the keys', 'q' in keys() and has('AI writing'))
    press('Emoji', 2); check('emoji: the last ones used come first', has('Emoji 🌮') and has('Recent'), list(views())[:14])
    press('People'); until(lambda: has('Emoji 👋'))
    x, y = views()['Emoji 👋']; sh('input swipe %d %d %d %d 900' % (x, y, x, y)); time.sleep(1)
    press('Found 👋🏿'); f = field(); check('emoji: hold one for its skin tones', f['text'].endswith('👋🏿'), f)
    sh('input keyevent BACK'); time.sleep(1); check('Back closes the panel, not the keyboard', 'q' in keys())

    # ---- clipboard ----
    def copy(more): show('multi', '', 0, more=more); time.sleep(1.2)
    show('multi'); press('Clipboard')                    # what an earlier run left on the phone's own clipboard
    if has('Clear all'): press('Clear all'); press('Clear all')
    copy("--es copy 'first thing'"); copy("--es copy 'second thing|two lines'"); copy('--es copysecret hunter2'); copy('--ez copypicture true')
    press('Clipboard')
    if SHOTS: shot('clipboard')
    v = [n for n in views() if n.startswith('Clip ')]
    check('clipboard: two texts and a picture, not the secret one', v == ['Clip 1 picture', 'Clip 2', 'Clip 3'], v)
    press('Clip 2'); f = field(); check('clipboard: a tap pastes it', f['text'] == 'second thing|two lines', f)
    press('Clip 1'); f = field(); check('clipboard: a picture is not forced on a box that takes none', f['text'] == 'second thing|two lines' and f['in'], f)
    press('Pin 3'); v = [n for n in views() if n.startswith('Clip ')]
    check('clipboard: a pinned one goes first', v[0] == 'Clip 1 pinned', v)
    show('chat'); press('Clipboard'); press('Clip 2 picture', 2); f = field(); check('clipboard: a picture goes into a chat', f['text'] == '[picture 64x48]', f)
    press('Delete 2'); press('Clear all'); press('Clear all'); v = [n for n in views() if n.startswith('Clip ')]
    check('clipboard: Clear all keeps the pinned one', v == ['Clip 1 pinned'], v)
    show('multi'); press('Clipboard'); press('Clip 1'); f = field(); check('clipboard: it was the right one', f['text'] == 'first thing', f)
    press('Delete 1')
    copy("--es copy 'a new one'"); press('Clipboard'); press('Delete 1'); press('Clipboard'); time.sleep(.5); press('Clipboard')
    check('clipboard: a deleted one does not come back', not has('Clip 1'), list(views()))
    copy("--es copy 'a new one'"); press('Clipboard'); check('clipboard: copied again, it is there again', has('Clip 1')); press('Clear all'); press('Clear all')
    show('multi'); press('Clipboard'); check('clipboard: nor after Clear all', not has('Clip 1'), list(views()))

    # ---- keyboard styles ----
    def style(n): press('Keyboard style'); press(n + ' keyboard', 1.5)
    show('multi', 'hello there', 5); full = card(); app = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep -c .')
    press('Keyboard style')
    if SHOTS: shot('styles')
    press('Floating keyboard', 1.5); a = card()
    check('floating: a smaller keyboard', a[2] - a[0] < (full[2] - full[0]) * .9, (full, a))
    tap('x'); f = field(); check('floating: types', f['text'] == 'hellox there', f)
    tap(LEFT); cursor('floating: Left', 5)
    x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, 5, y + 1900)); time.sleep(1.2); a = card()      # an earlier run may have left it on top
    x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 700' % (x, y, x + 200, y - 700)); time.sleep(1.2); b = card()
    check('floating: drags to another place', b[1] < a[1] - 300 and b[2] <= full[2] and b[2] - b[0] == a[2] - a[0], (a, b))
    if SHOTS: shot('floating')
    x, y = box(0); sh('input tap %d %d' % (x + 200, y)); time.sleep(1); f = field()
    check('floating: a tap beside it goes to the app', f['at'] == 12 and f['in'] and bool(keys()), f)
    sh('input swipe 500 %d 500 %d 500' % (b[3] + 200, b[3] + 260)); check('floating: stays when the app is touched under it', bool(keys()))
    show('single', 'again', 5); c = card(); check('floating: remembered, same place', c == b, (b, c))
    x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, 5, 5)); time.sleep(1); c = card()
    check('floating: never leaves the screen', c[0] >= 0 and c[1] >= 0, c)
    press('Back to standard'); check('floating: its button goes back to standard', card() == full, (card(), full))
    style('Split'); k = keys()
    check('split: an empty middle, no key lost', k['y'][0] - k['t'][0] > (k['t'][0] - k['r'][0]) * 1.8 and all(c in k for c in 'qwertyuiopasdfghjklzxcvbnm1234567890'), k)
    if SHOTS: shot('split')
    burst('split it'); f = field(); check('split: types', f['text'] == 'againsplit it', f)
    tap(LEFT, LEFT); cursor('split: arrows on its numbers screen', 11)
    style('Standard'); check('standard again', card() == full)

    # ---- settings ----
    press('Settings')
    if SHOTS: shot('settings')
    press('Capital letter at the start of a sentence: On'); check('settings: switches', has('Capital letter at the start of a sentence: Off'))
    show('caps'); burst('a'); f = field(); check('settings: no automatic capital when off', f['text'] == 'a', f)
    press('Settings'); press('Capital letter at the start of a sentence: Off')
    show('caps'); burst('a'); f = field(); check('settings: capital again when on', f['text'] == 'A', f)
    press('Settings'); x, y = views()['Vibrate on tap: On']; sh('input swipe %d %d %d %d 300' % (x, y + 400, x, y)); time.sleep(1)
    h = card(); press('Keyboard height: Standard'); t = card(); check('settings: a taller keyboard', t[3] - t[1] > h[3] - h[1] + 50, (h, t))
    press('Keyboard height: Tall'); press('Keyboard height: Low'); check('settings: and back', card() == h)
    press('ABC'); check('settings: ABC goes back to the keys', 'q' in keys())
    if sdk >= 34:                                        # older ones keep no record of short sounds
        clicks = lambda: re.findall(r'start: \{ \[ ok : (\d+)', sh("dumpsys media.metrics | grep '^audio.track:'"))
        sh('settings put system sound_effects_enabled 0'); was = clicks(); tap('a'); time.sleep(1); check('settings: sound off, no click', clicks() == was, clicks())
        press('Settings'); press('Sound on tap: Off'); press('ABC'); was = clicks(); tap('a'); time.sleep(1)
        check('settings: sound on clicks, also with the phone\'s own touch sounds off', clicks() != was, clicks())
        press('Settings'); press('Sound on tap: On'); press('ABC'); sh('settings put system sound_effects_enabled 1')

    # ---- saved logins ----
    sh('settings put secure autofill_service com.empireos.arrowtest/.LoginService'); time.sleep(1)
    second = lambda: sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SECOND').strip().split('\t')[-1]
    show('signin')
    if sdk >= 30:
        check('logins: show by themselves in the top row', until(lambda: has('Saved login') and not has('Saved logins')), list(views()))
        time.sleep(1.5)
        if SHOTS: shot('logins')
        x, y = views()['Show tools']; sh('input swipe %d %d %d %d 400' % (x + 700, y, x + 200, y)); time.sleep(1.5)
        if SHOTS: shot('logins-scrolled')
        sh('input tap %d %d' % (x, y)); time.sleep(1); check('logins: scrolled ones never cover the button beside them', has('AI writing tools'), list(views()))
        show('signin'); until(lambda: has('Saved login') and not has('Saved logins')); time.sleep(1.5)
        press('Saved login'); f = field(); check('logins: a tap fills name and password', f['text'] and second().startswith('demo-pass'), (f, second()))
        show('signin'); until(lambda: has('Show tools')); press('Show tools'); check('logins: the tools are one tap away', has('AI writing tools'))
        press('Saved logins'); press('Fill this box', 2); check('logins: Fill this box asks for them again', until(lambda: has('Saved login') and not has('Saved logins')), list(views()))
        show('multi', 'x', 1); press('Saved logins'); press('Fill this box', 3); check('logins: says so when none come', 'q' in keys() and has('Message'), list(views()))
        show('multi', 'x', 1); check('logins: gone in the next box', has('Saved logins') and not has('Show tools'), list(views()))
    else:
        time.sleep(1.5); check('logins: Android\'s own menu shows them (Android 10 has no row for them)', bool(find('^demo.user$')))
        click('^demo.user$'); time.sleep(1); f = field(); check('logins: a tap fills name and password', f['text'] == 'demo.user' and second() == 'demo-pass-0', (f, second()))
        show('multi', 'x', 1)
    press('Saved logins'); check('logins: names the password app in use', has('Logins from Arrow Test'), list(views()))
    press('Choose where logins come from', 3); check('logins: opens the phone\'s page for choosing it', bool(re.search('settings', sh('dumpsys window | grep mCurrentFocus'))), sh('dumpsys window | grep mCurrentFocus'))
    sh('settings delete secure autofill_service')

    ai()

    # ---- translate (the first time downloads the language from Google) ----
    show('multi', 'Bob', 3); press('Translate', 2); until(lambda: has('Download') or has('Type here'))
    if has('Download'): press('Download'); check('translate: downloads the language', until(lambda: has('Type here to translate'), 120))
    burst('good morning'); time.sleep(3); f = field(); t = f['text']
    check('translate: his box fills with the other language', t.lower().replace('¡', '').startswith('bob buen'), f)
    if SHOTS: shot('translate')
    burst([DEL] * 7); time.sleep(2.5); f = field(); check('translate: follows what he changes', f['text'].startswith('Bob ') and f['text'] != t, f); t = f['text']
    tap(ENTER); time.sleep(1); f = field(); check('translate: Enter keeps it', f['text'] == t, f)
    burst('thanks'); time.sleep(2.5); f = field(); check('translate: the next piece goes after it, with a space', f['text'].lower() == t.lower() + ' gracias', f); t = f['text']
    tap(ENTER); burst('good night'); tap(ENTER, wait=0); burst('dog'); time.sleep(3); f = field()
    check('translate: words typed right after Enter are not lost', f['text'].lower().replace('¡', '').startswith(t.lower() + ' buenas noches') and 'perro' in f['text'].lower(), f)
    tap(ENTER); t = f['text']; at = plan('cat') + [views()['Close translate']]
    sh('; '.join('input tap %d %d' % p for p in at)); time.sleep(2.5); f = field()
    check('translate: closed right after the last letter, it still goes in', f['text'].lower().startswith(t.lower() + ' gat'), f); t = f['text']
    press('Translate', 2); until(lambda: has('Type here'))
    x, y = box(0); sh('input tap %d %d' % (x - 340, y)); time.sleep(1.5); burst('dog'); time.sleep(2.5); f = field()
    check('translate: cursor moved: the finished piece is left alone', t.split(' ')[-1] in f['text'] and 'perro' in f['text'].lower(), f)
    press('Close translate'); tap('q'); f = field(); check('translate: closed, keys type as always', 'q' in f['text'] and 'perro' in f['text'].lower(), f)
    show('multi', 'keep', 4); press('Translate', 2); until(lambda: has('Type here')); burst('dog'); time.sleep(2.5); tap(ENTER); time.sleep(.5); tap(DEL, DEL); f = field()
    check('translate: piece finished, Backspace works on his own box', f['text'].lower() == 'keep per', f)
    tap(LEFT, LEFT); cursor('translate: and so do the arrows', 6); tap(ABC); hold(DEL, 900); f = field()
    check('translate: and a held Backspace', len(f['text']) < 7 and f['text'].endswith('er'), f)
    show('multi', 'keep this', 9); press('Translate', 2); until(lambda: has('Type here')); burst('dog'); time.sleep(2); hold(DEL, 3000); time.sleep(1); f = field()
    check('translate: Backspace held to empty the bar stops there', f['text'].strip() == 'keep this' and has('Type here'), f)
    press('Close translate')
    show('multi', '', 0, more="--es copy 'good morning'"); time.sleep(1); press('Translate', 2); until(lambda: has('Type here')); press('Paste to translate', 3); f = field()
    if SHOTS: shot('translate-paste')
    check('translate: words copied elsewhere can be pasted in', f['text'].lower().replace('¡', '').startswith('buen'), f)
    press('Clear what you typed', 1.5); f = field(); check('translate: Clear empties the bar and takes its words out of his box', f['text'] == '' and not has('Clear what'), (f, list(views())))
    press('Close translate'); show('multi', '', 0, more='--ez copypicture true'); time.sleep(1); press('Translate', 2); until(lambda: has('Type here')); press('Paste to translate', 1.5); f = field()
    check('translate: a copied picture is nothing to paste, and it says so', f['text'] == '' and has('Message'), (f, list(views())))
    press('Close translate')
    show('send'); press('Translate', 2); until(lambda: has('Type here')); burst('dog'); time.sleep(2.5); tap(ENTER, ENTER); f = field()
    check('translate: a second Enter is the app\'s own Send', f['sent'] == 1 and f['text'].lower().startswith('perr'), f)
    show('send'); press('Translate', 2); until(lambda: has('Type here')); at = plan(['c', 'a', 't', ENTER, ENTER]); sh('; '.join('input tap %d %d' % p for p in at)); time.sleep(3)
    s = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip(); f = field()
    check('translate: Enter twice at once sends the words, not an empty box', f['sent'] == 1 and 'gat' in s.lower(), (f, s))
    show('send'); press('Translate', 2); until(lambda: has('Type here')); at = plan(['s', ENTER, ENTER, 't', 'w', 'o']); burst('three cat'); until(lambda: 'gat' in field()['text'].lower())
    sh('; '.join('input tap %d %d' % p for p in at)); time.sleep(3)
    s = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip(); f = field()
    check('translate: the same with half of it already in his box, and he types on', f['sent'] == 1 and s.lower().endswith('gatos') and f['text'].lower().endswith('dos'), (f, s))
    show('sendbutton'); press('Translate', 2); until(lambda: has('Type here')); burst('dog'); until(lambda: 'perro' in field()['text'].lower())
    click('^GO$'); burst('two cats'); time.sleep(3); f = field(); s = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip()
    check('translate: after the app\'s own Send button the next message starts clean, whole', s.lower().endswith('perro') and f['text'].lower() == 'dos gatos', (f, s))
    show('multi'); press('Translate', 2); until(lambda: has('Type here')); at = plan('dog') + [views()['Swap languages']]
    sh('; '.join('input tap %d %d' % p for p in at)); time.sleep(4); f = field()
    check('translate: Swap right after the last letter: that word still goes the way it was typed', f['text'].lower() == 'perro', f)
    press('Swap languages', 2)
    show('web'); press('Translate', 2); until(lambda: has('Type here')); burst('good morning my friend'); time.sleep(3); f = field()
    check('translate: in a web page', f['text'].lower().startswith('buen'), f)
    press('Close translate')
    show('webform'); press('Translate', 2); until(lambda: has('Type here')); at = plan('dog')
    sh('; '.join('input tap %d %d' % p for p in at) + '; input tap %d %d' % box(1)); time.sleep(3)
    check('translate: a password box on the same page shuts it', 'q' in keys() and not has('Type here') and has('AI writing') and webvalues()[1] == '', (list(views()), webvalues()))
    sh('input tap %d %d' % box(0)); time.sleep(2); press('Translate', 2); check('translate: and it works in the next one', until(lambda: has('Type here')))
    for rot in (1, 0):
        show('multi', 'Bob', 3) if rot else None
        if rot: press('Translate', 2); until(lambda: has('Type here')); burst('dog'); time.sleep(2)
        turn(rot)
        for n in ('Emoji', 'Clipboard', 'Keyboard style', 'Settings', 'Handwriting'):
            press(n); check('%s: %s opens and closes' % ('sideways' if rot else 'upright', n), has('ABC')); press('ABC')
        if rot and SHOTS: press('Emoji', 2); shot('sideways-emoji'); press('Emoji')

    hand()
    log = sh('logcat -d -b crash'); check('tools: no crash', PKG not in log, log[-800:])


def hand():
    """Handwriting on the sheet and with the pen on the text box (the first time downloads the reader from Google)."""
    sdk = int(sh('getprop ro.build.version.sdk'))
    def caps(t): return re.sub('(?i)hi|man', lambda m: m[0].upper(), t)       # the reader takes a drawn HI for Hi now and then; these checks are about where words go
    plain = globals()['field']
    def field(): f = plain(); f['text'] = caps(f['text']); return f
    def sent(): return caps(sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip())
    show('multi', 'ok', 2); press('Handwriting', 2); until(lambda: has('Download') or has('Writing area'))
    if has('Download'): press('Download'); check('handwriting: downloads the reader', until(lambda: has('Writing area'), 120))
    x, y = views()['Writing area']
    sh(handwrite('HI', x - 300, y - 110, 160, 200)); time.sleep(3); f = field(); check('handwriting: a finger writes HI', f['text'] == 'ok HI', f)
    sh(handwrite('MAN', x - 350, y - 110, 200, 200, 'stylus')); time.sleep(3); f = field(); check('handwriting: a pen writes MAN', f['text'] == 'ok HI MAN', f)
    press('Reading 2'); g = field(); check('handwriting: another reading takes its place', g['text'].startswith('ok HI ') and g['text'] != f['text'], g)
    def then(word, w, button): sh(handwrite(word, x - 350, y - 110, w, 200) + '; input tap %d %d' % views()[button]); time.sleep(3)
    then('HI', 160, 'Space'); f = field(); check('handwriting: Space tapped at once still goes after the word', f['text'] == g['text'] + ' HI ', f)
    then('MAN', 200, 'Backspace'); g = field(); check('handwriting: Backspace rubs out what is not typed yet', g['text'] == f['text'], g)
    x, y = views()['Writing area']; dx, dy = views()['Backspace']; sh(handwrite('MAN', x - 350, y - 110, 200, 200) + '; input swipe %d %d %d %d 1800' % (dx, dy, dx, dy)); time.sleep(3); g = field()
    check('handwriting: Backspace held to rub it out never runs on into his text', g['text'] == f['text'], g)
    then('MAN', 200, 'ABC'); g = field(); check('handwriting: ABC tapped at once, the word is still typed', g['text'] == f['text'] + 'MAN', g)
    show('send'); press('Handwriting', 2); until(lambda: has('Writing area')); then('HI', 160, 'Enter'); s = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip(); f = field()
    check('handwriting: Enter tapped at once sends it with the word in it', f['sent'] == 1 and s.endswith('HI'), (f, s))
    show('send'); e = keys()[ENTER]; press('Handwriting', 2); until(lambda: has('Writing area'))
    sh(handwrite('HI', x - 350, y - 110, 160, 200) + '; input tap %d %d; sleep .15; input tap %d %d' % (*views()['ABC'], *e)); time.sleep(3); s = sh('dumpsys activity com.empireos.arrowtest/.TestActivity | grep SENT').strip(); f = field()
    check('handwriting: ABC and Send tapped at once: the word is in the message', f['sent'] == 1 and s.endswith('HI'), (f, s))
    if SHOTS: press('Handwriting', 2); sh(handwrite('HI', x - 300, y - 110, 160, 200)); shot('handwriting')
    show('webform'); press('Handwriting', 2); until(lambda: has('Writing area')); x, y = views()['Writing area']; p = box(1)
    for w in ('HI', 'MAN'): sh(handwrite(w, x - 350, y - 110, 160, 200)); time.sleep(3)
    f = webvalues(); check('handwriting: no gaps in an email address', f[0].upper() == 'HIMAN', f); show('webform'); press('Handwriting', 2); until(lambda: has('Writing area'))
    sh(handwrite('HI', x - 300, y - 110, 160, 200) + '; input tap %d %d' % p); time.sleep(3); check('handwriting: a word that could not go in is said', has('Message'), list(views())); time.sleep(4); press('Emoji', 2); press('Emoji 😀'); press('Emoji')
    sh('input tap %d %d' % box(3)); time.sleep(1.5); f = webvalues()
    check('handwriting: a word never lands in the password box tapped after it', f[1] in ('', '😀') and 'HI' not in f[1], f)
    show('webform'); press('Handwriting', 2); until(lambda: has('Writing area'))
    sh(handwrite('HI', x - 300, y - 110, 160, 200) + '; input tap %d %d; input tap %d %d' % (*views()['Space'], *box(1))); time.sleep(3); f = webvalues()
    check('handwriting: nor does the Space tapped behind it', f[1] == '', f)
    show('webform'); sh('input tap %d %d' % box(3)); time.sleep(1.5); press('Handwriting', 2); until(lambda: has('Writing area')); p = box(4)
    sh(handwrite('HI', x - 300, y - 110, 160, 200) + '; input tap %d %d' % p); time.sleep(3); f = webvalues()
    check('handwriting: nor in another box of the same kind', f[4] == '', f)
    show('webform'); sh('input tap %d %d' % box(3)); time.sleep(1.5); press('Handwriting', 2); until(lambda: has('Writing area')); p = box(4)
    sh(handwrite('HI', x - 300, y - 110, 160, 200) + '; input tap %d %d; input tap %d %d' % (*views()['Space'], *p)); time.sleep(3); f = webvalues()
    check('handwriting: nor the Space tapped behind it', f[4] == '', f)
    sh(handwrite('HI', x - 300, y - 110, 160, 200)); time.sleep(3); f = webvalues(); check('handwriting: and the next word goes in that one', f[4] == 'HI', f)
    if sdk >= 34:
        show('multi', 'ok', 2); x, y = box(0)
        sh('input stylus swipe %d %d %d %d 60' % (x, y, x, y + 5)); time.sleep(2)         # the first touch wakes the reader
        show('multi', 'ok', 2); sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus')); until(lambda: 'HI' in field()['text'], 10)       # the emulator draws slowly: strokes can reach the keyboard seconds late
        f = field(); check('pen right on the text box: writes there', f['text'] == 'ok HI', f)
        sh('input stylus tap %d %d' % keys()['q']); time.sleep(1); f = field(); check('pen: still taps the keys after', f['text'] == 'ok HIq', f)
        sh(handwrite('MAN', x - 300, y - 40, 160, 180, 'stylus')); until(lambda: 'MAN' in field()['text'], 10); f = field(); check('pen: and writes again', f['text'] == 'ok HIq MAN', f)
        show('multi', 'ok', 2); q, w = keys()['q'], keys()['w']; sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus') + '; sleep .25; input tap %d %d; input tap %d %d' % (q + w)); until(lambda: 'q' in field()['text'], 8); time.sleep(1); f = field()
        check('pen: keys tapped right behind a word never get in front of it', f['text'] in ('ok HI', 'ok HIw', 'ok HIqw'), f)      # Android holds taps back while the pen writes
        show('send'); x2, y2 = box(0); e = keys()[ENTER]; sh(handwrite('HI', x2 - 300, y2 - 40, 160, 180, 'stylus') + '; sleep .25; input tap %d %d' % e); until(lambda: field()['text'], 8); time.sleep(1.5)
        s = sent(); f = field(); check('pen: Enter right behind a word never sends without it', f['text'] == 'HI' and (f['sent'] == 0 or s.endswith('HI')), (f, s))
        n = f['sent']; tap(ENTER); f = field(); check('pen: and the next Enter sends', f['sent'] == n + 1, f)
        show('multi', 'ok', 2); c = keys()[',']; sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus') + '; sleep .3; input tap %d %d; sleep .3; ' % c + handwrite('MAN', x - 300, y - 40, 160, 180, 'stylus')); until(lambda: 'MAN' in field()['text'], 10); f = field()
        if sdk == 34: check('pen: a comma tapped between two quick words stays between them', f['text'] == 'ok HI, MAN', f)
        show('password', '', 0); sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus')); time.sleep(3); f = field()
        check('pen: writes nothing in a password box', f['text'] == '', f)
        sh('am force-stop ' + PKG); sh('ime enable ' + IME); sh('ime set ' + IME); time.sleep(2)
        show('multi', 'ok', 2); time.sleep(3); sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus')); until(lambda: 'HI' in field()['text'], 12); f = field()
        check('pen: the first word after the keyboard starts fresh is not lost', f['text'] == 'ok HI', f)
        # The translate bar open and empty: the keys are for his own text box, so they wait for the word there too.
        show('send'); press('Translate', 2); until(lambda: has('Type here') or has('Download'))
        if has('Download'): press('Download'); until(lambda: has('Type here'), 120)
        x2, y2 = box(0); e = keys()[ENTER]
        sh(handwrite('HI', x2 - 300, y2 - 40, 160, 180, 'stylus') + '; sleep .3; input tap %d %d' % e); until(lambda: field()['text'], 8); time.sleep(1.5); f, s = field(), sent()
        check('pen: Enter behind a word, translate bar open: never sends without it', f['text'] == 'HI' and (f['sent'] == 0 or s.endswith('HI')), (f, s))
        show('multi', 'ok', 2); c = keys()[',']; t = views()['Translate']
        sh(handwrite('HI', x - 300, y - 40, 160, 180, 'stylus') + '; (sleep .1; input tap %d %d) & sleep .22; input tap %d %d; wait' % (c + t)); until(lambda: 'HI' in field()['text'], 10); until(lambda: has('Type here')); time.sleep(2); f = field()
        check('pen: a comma that waited goes in his text, not in the bar opened after it', f['text'] in (('ok HI,',) if sdk == 34 else ('ok HI', 'ok HI,')) and has('Type here') and not has('Clear what'), (f, list(views())))
        show('multi', 'ok', 2); c = keys()[',']       # the pen rests, Android calls it a palm; a comma; then a word
        sh('input stylus motionevent DOWN %d %d; input stylus motionevent MOVE %d %d; input stylus motionevent MOVE %d %d; input stylus motionevent CANCEL %d %d; input tap %d %d; ' % (x, y, x, y + 30, x, y + 60, x, y + 60, *c)
           + handwrite('HI', x - 300, y - 40, 160, 180, 'stylus')); until(lambda: 'HI' in field()['text'], 10); time.sleep(1); f = field()
        check('pen: a palm, a comma, a word: in that order', f['text'] in (('ok, HI',) if sdk == 34 else ('ok, HI', 'ok HI')), f)


def read():
    """Older phones' uiautomator can't see a keyboard: the words are read from a picture of the screen (tesseract, ImageMagick)."""
    v = views(); at = [v[n] for n in v if n == 'His word' or n.startswith('Suggestion ')]; png = adb('exec-out', 'screencap', '-p', raw=True); out = []
    for x, y in at:
        im = subprocess.run(['convert', 'png:-', '-crop', '330x84+%d+%d' % (x - 165, y - 42), '+repage', '-alpha', 'off', '-colorspace', 'gray', '-negate', '-resize', '300%', '-bordercolor', 'white', '-border', '40', 'png:-'], input=png, capture_output=True).stdout
        for how in ('7', '8', '13'):       # one line; one word; as it comes
            t = subprocess.run(['tesseract', '-', '-', '--psm', how, '-l', 'eng'], input=im, capture_output=True).stdout.decode().strip().replace('\u2019', "'")
            t = re.sub(r'(?<=\w) (?=\w\b)', '', t) if re.fullmatch(r'\W*\w( \w)+\W*', t) else t
            if t: break
        if t: out.append(re.sub('^["\u201c\u201d]+(.*?)["\u201c\u201d]+$', '\u201c\\1\u201d', t))
    return out


def said():
    """The words on the row, read off the screen as he sees them."""
    if int(sh('getprop ro.build.version.sdk')) < 30: return read()
    sh('uiautomator dump --windows /sdcard/w.xml'); x = sh('cat /sdcard/w.xml')
    out = []
    for n in re.findall(r'<node [^>]*>', x):
        d = re.search(r'package="%s"' % PKG, n) and re.search(r' text="([^"]+)"', n)
        if d and 'TextView' in n: out.append(d.group(1).replace('&#8220;', '\u201c').replace('&apos;', "'"))
    return out[:3]


def drag(points, ms=16, tool=''):
    """One finger along these points, with every point its own touch event."""
    c = ['input %smotionevent DOWN %d %d' % (tool, *points[0])] + ['input %smotionevent MOVE %d %d' % (tool, *p) for p in points[1:]] + ['input %smotionevent UP %d %d' % (tool, *points[-1])]
    sh('; '.join(c)); time.sleep(.6)


def standard():
    show('multi')
    if has('Back to standard'): press('Back to standard')


def words():
    """The three words on top, Space putting a slip right, Backspace taking that back."""
    standard(); press('Settings')
    if has('Words I taught'): press('Words I taught')          # an earlier run's
    show('multi'); burst('tgere'); time.sleep(.5); w = said()
    check('words: three of them, over the tool row', len(w) == 3 and w[1] == 'there' and views()['Suggestion 2'][1] < views()['Emoji'][1], (w, views()))
    if SHOTS: shot('words')
    seen = []
    show('multi')
    for c in 'about':
        burst(c); time.sleep(.3); seen.append(tuple(said()))
    check('words: new at every letter', len(set(seen)) == 5 and all(len(s) == 3 for s in seen) and 'about' in seen[2] + seen[3], seen)
    show('multi'); burst('keyb'); time.sleep(.4); press('Suggestion 2'); f = field(); check('words: a tap puts one in, with a space', f['text'] == 'keyboard ' and f['at'] == 9, f)
    burst(','); f = field(); check('words: a comma closes up to it', f['text'] == 'keyboard,', f)
    show('multi'); burst('keyb'); time.sleep(.4); press('Suggestion 2'); burst([' ', 'o']); f = field(); check('words: his own Space after it is not a second one', f['text'] == 'keyboard o', f)
    show('multi', 'one tgere two', 6); time.sleep(.6); press('Suggestion 2'); f = field(); check('words: cursor in the middle of a word: all of that word', f['text'] == 'one there two' and f['at'] == 9, f)
    show('caps'); burst('tge'); time.sleep(.4); w = said(); check('words: with his capital', w[1] == 'The', w)

    show('multi'); burst('tgere '); f = field(); check('autocorrect: Space puts a slip right', f['text'] == 'there ' and f['at'] == 6, f)
    tap(DEL); f = field(); check('autocorrect: one Backspace brings his word back', f['text'] == 'tgere', f)
    burst(' tgere '); f = field(); check('autocorrect: and now it is his word, everywhere', f['text'] == 'tgere tgere ', f)
    press('Settings'); press('Words I taught'); press('ABC')
    show('multi'); burst('tgere '); tap(DEL); burst(', '); f = field(); check('autocorrect: Backspace, then a comma: left as it is', f['text'] == 'tgere, ', f)
    burst('tgere '); f = field(); check('autocorrect: but not learned for good', f['text'] == 'tgere, there ', f)
    show('multi'); burst('hsppen, wjat'); f = field(); check('autocorrect: also with a comma behind it', f['text'] == 'happen, wjat', f)
    burst(' '); tap(DEL, DEL); f = field(); check('autocorrect: the second Backspace is an ordinary one', f['text'] == 'happen, wja', f)
    show('multi'); burst('ypur'); time.sleep(.4); press('His word'); f = field(); check('words: his own, tapped, stays', f['text'] == 'ypur ', f)
    burst('ypur '); f = field(); check('words: and is known from then on', f['text'] == 'ypur ypur ', f)
    press('Settings'); press('Words I taught'); press('ABC'); burst('tgere '); f = field(); check('settings: forgets them again', f['text'] == 'ypur ypur there ', f)
    show('multi'); burst('cant '); tap(DEL); burst(' cant '); f = field(); check('autocorrect: also takes no for an answer on its short list', f['text'] == 'cant cant ', f)
    press('Settings'); press('Words I taught'); press('ABC')
    # Only what he is typing himself is put right: not a paste, not an old word he goes back to.
    show('multi', 'suerte mucha', 12); burst(' '); f = field(); check('autocorrect: not words that were already there', f['text'] == 'suerte mucha ', f)
    show('multi', '', 0, more="--es copy 'tgere'"); time.sleep(1.2); press('Clipboard'); press('Clip 1'); press('ABC'); burst(' '); f = field(); check('autocorrect: not what he pasted', f['text'] == 'tgere ', f)
    show('multi', 'tgere', 5); burst(' x'); tap(DEL, DEL); burst(' '); f = field(); check('autocorrect: nor one he comes back to with Backspace', f['text'] == 'tgere ', f)
    show('caps'); burst('yesterdsy '); f = field(); check('autocorrect: a one-line box that did not ask: not even with a capital', f['text'] == 'Yesterdsy ', f)
    show('web'); burst('hello'); n = field()['text']; check('web box: his capital by itself', n.lower().startswith('hello'), n)
    show('multi', 'tgere', 5); tap(LEFT, RIGHT, ABC); burst(' '); f = field(); check('autocorrect: not a word he moved back to', f['text'] == 'tgere ', f)
    show('multi', 'tge', 3); burst('re '); f = field(); check('autocorrect: a word he went on with is his', f['text'] == 'there ', f)
    show('multi'); burst('my parents'); hold('c', 700); burst(' '); f = field(); check("autocorrect: parents' keeps its mark", f['text'] == "my parents' ", f)
    # The cursor moved away after a word went in: what is there is another word and another space.
    def to(at): b = box(0); cur = field()['at']; tap(*([LEFT] * (cur - at))); tap(ABC)
    show('multi', 'the best one ', 13); burst('tgere '); to(4); tap(DEL); f = field(); check('autocorrect: Backspace somewhere else is an ordinary one', f['text'] == 'thebest one there ', f)
    show('multi', 'I want keyb', 11); time.sleep(.5); press('Suggestion 2'); to(2); burst([',']); f = field(); check('words: a comma somewhere else is just a comma', f['text'] == 'I ,want keyboard ', f)
    show('multi', 'I want keyb', 11); time.sleep(.5); press('Suggestion 2'); to(2); burst([' ']); f = field(); check('words: a Space somewhere else too', f['text'] == 'I  want keyboard ', f)
    show('multi'); burst('keyb'); time.sleep(.4); press('Suggestion 2'); tap(SYM, '!'); f = field(); check('words: ! from the other page closes up', f['text'] == 'keyboard!', f)
    show('multi'); burst('bsck agsin shoyld '); f = field(); check('autocorrect: a whole line typed fast', f['text'] == 'back again should ', f)
    show('multi'); burst('lol nah bruh gonna hello the '); f = field(); check('autocorrect: leaves real words and slang alone', f['text'] == 'lol nah bruh gonna hello the ', f)
    show('multi'); burst('livestreams iphones ofc barista '); f = field(); check('autocorrect: newer words and plurals too', f['text'] == 'livestreams iphones ofc barista ', f)
    show('multi', '@', 1); burst('tgere '); f = field(); check('autocorrect: not a name behind an @', f['text'] == '@tgere ', f)
    show('multi', 'a.', 2); burst('tgere '); f = field(); check('autocorrect: not a piece of an address', f['text'] == 'a.tgere ', f)
    show('multi', 'my friend ', 10); tap(SHIFT, 't'); burst('gere '); f = field(); check('autocorrect: not a name he gave a capital', f['text'] == 'my friend Tgere ', f)
    show('single'); burst('tgere'); time.sleep(.4); n = has('Suggestion 2'); burst(' '); f = field(); check('one-line box that did not ask for it: words, but nothing changed', n and f['text'] == 'tgere ', (n, f))
    for kind in ('password', 'email', 'login', 'number', 'raw'):
        show(kind); burst('123' if kind == 'number' else 'tge') if kind != 'raw' else None; time.sleep(.4)
        check('words: no row in a %s box' % kind, not has('Suggestion') and 'WORDS 0' in sh('dumpsys activity service ' + IME), list(views()))
    for kind in ('web', 'webedit', 'compose'):
        show(kind); burst('tgere'); time.sleep(.8); n = has('Suggestion 2'); press('Suggestion 2'); f = field(); check(kind + ': a tap puts the word in', n and f['text'].rstrip('|').lower() in ('there ', 'there\xa0'), f)          # web boxes ask for a capital
        burst('hsppen'); time.sleep(.5); burst(' '); time.sleep(.4); f = field(); print('      %s after Space: %r' % (kind, f['text']))
        check(kind + ': Space works', f['text'].replace('\xa0', ' ').rstrip('|').lower() in ('there happen ', 'there hsppen '), f)
    show('busy'); burst('tgere hsppen '); time.sleep(4); f = field(); check('a phone that stutters: no letter lost or doubled', f['text'] in ('there happen ', 'tgere happen ', 'there hsppen ', 'tgere hsppen '), f)
    show('multi', 'hello there', 0, 5); time.sleep(.5); check('something selected: no words', not has('Suggestion'))
    show('multi'); press('Translate', 2); until(lambda: has('Type here') or has('Download'))
    if has('Download'): press('Download'); until(lambda: has('Type here'), 150)
    burst('hsppy'); time.sleep(.5); n = has('Suggestion 2'); burst(' '); until(lambda: field()['text'].lower().startswith('feliz'), 6); f = field(); check('translate bar: words there too, and Space puts a slip right', n and f['text'].lower().startswith('feliz'), (n, f))
    tap(DEL); until(lambda: field()['text'].lower() == 'hsppy', 5); f = field()
    check('translate bar: Backspace brings it back', f['text'].lower() == 'hsppy', f); press('Close translate')
    show('multi'); press('Settings'); press('Autocorrect when I tap Space: On'); press('ABC'); burst('tgere '); f = field(); check('settings: autocorrect off', f['text'] == 'tgere ', f)
    press('Settings'); press('Autocorrect when I tap Space: Off'); press('Suggest three words while I type: On'); press('ABC'); burst('tge'); time.sleep(.4)
    check('settings: words off, the row is gone', not has('Suggestion')); press('Settings'); press('Suggest three words while I type: Off'); press('ABC'); burst('r'); time.sleep(.4); check('settings: and back', has('Suggestion'))


def slide():
    """Holding the space bar and moving sideways moves the cursor."""
    dp = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160; standard()
    def along(way, hold=True, dy=0, steps=12):
        x, y = keys()[' ']; x -= int(max(-60, min(60, way / 2)) * dp)          # room on both sides
        if hold: sh('input motionevent DOWN %d %d; sleep .5; ' % (x, y) + '; '.join('input motionevent MOVE %d %d' % (x + way * dp * i / steps, y + dy * dp * i / steps) for i in range(1, steps + 1)) + '; input motionevent UP %d %d' % (x + way * dp, y + dy * dp))
        else: sh('input swipe %d %d %d %d 120' % (x, y, x + way * dp, y + dy * dp))
        time.sleep(.6)
    long = 'the quick brown fox jumps over the lazy dog and runs'
    for kind in ('multi', 'single', 'compose', 'compose1', 'web', 'webinput', 'webedit', 'password'):
        show(kind, long, 30); along(-60); a = field()
        check('%s: slide left moves the cursor left, no space typed' % kind, a['at'] < 28 and a['at'] == a['end'] and a['text'] == long and a['in'], a)
        along(90); b = field(); check('%s: slide right, back past it' % kind, b['at'] > a['at'] + 3 and b['text'] == long and b['in'], (a, b))
        burst('x'); c = field(); check('%s: types where it stopped' % kind, c['text'] == long[:b['at']] + 'x' + long[b['at']:], (b, c))
    show('multi', 'hello', 3); along(-160); cursor('never past the start', 0, 'hello'); along(170); cursor('never past the end', 5, 'hello')
    along(60, dy=-90); cursor('up over the letters on the way: still only the cursor', 5, 'hello')
    show('multi', 'a\U0001F600b\U0001F468\u200d\U0001F469\u200d\U0001F467c', 13); along(-34); f = field(); check('whole emoji at a time', f['at'] in (0, 1, 3, 4, 12), f)
    show('multi', 'hello there', 2, 7); along(-14, steps=4); f = field(); check('something selected: lets go of it', f['at'] == f['end'] <= 2 and f['text'] == 'hello there', f)
    show('multi', '\u05d0\u05d1\u05d2\u05d3\u05d4', 2); along(24); f = field(); check('Hebrew: right is towards its start', f['at'] < 2, f)
    show('multi', 'ab', 2); tap(' '); f = field(); check('a tap is still a space', f['text'] == 'ab ', f)
    hold(' ', 900); f = field(); check('held still and let go: a space', f['text'] == 'ab  ', f)
    x, y = keys()[' ']; sh('input swipe %d %d %d %d 90' % (x, y, x + 14 * dp, y + 3 * dp)); time.sleep(.4); f = field(); check('a quick tap that drifts: a space, not a slide', f['text'] == 'ab   ', f)
    show('webinput', 'hey', 1); along(-110); along(-110); f = field(); check('web box: sliding on past its start stays in it', f['at'] == 0 and f['in'], f); along(110); along(110); f = field(); check('web box: and past its end', f['at'] == 3 and f['in'], f)
    show('raw'); along(-40); f = field(); check('terminal or game: arrows', f['text'].startswith('DPAD_LEFT DPAD_LEFT') and 'RIGHT' not in f['text'], f)
    show('number', '123456789', 5); tap('1'); x, y = keys()[' ']; drag([(x, y)] + [(x - i * 4 * dp, y) for i in range(1, 10)]); f = field(); check('number pad: its space bar too', f['at'] < 6 and f['text'] == '1234516789', f)
    show('multi', long, 30); press('Keyboard style'); press('Split keyboard', 1.5); along(-40); f = field(); check('split keyboard', f['at'] < 29 and f['text'] == long, f)
    press('Keyboard style'); press('Standard keyboard', 1.5)
    if SHOTS:
        x, y = keys()[' ']; sh('input motionevent DOWN %d %d; sleep .5; input motionevent MOVE %d %d' % (x, y, x - 30 * dp, y)); shot('slide'); sh('input motionevent UP %d %d' % (x - 30 * dp, y))
    show('frozen', long, 30); at = keys()[' ']; sh('input tap %d %d' % box(0)); time.sleep(1.5); sh('input swipe %d %d %d %d 900' % (*at, at[0] - 200, at[1])); time.sleep(14); f = field()
    check('hung app: a slide does no harm', f['text'] == long and f['in'] and bool(keys()), f)


def card(): return list(map(int, re.search(r'CARD (\d+) (\d+) (\d+) (\d+)', sh('dumpsys activity service ' + IME)).groups()))


def sizing(): return 'SIZING' in sh('dumpsys activity service ' + IME)


def size():
    """The floating keyboard, pulled bigger and smaller."""
    dp = int(re.findall(r'(\d+)', sh('wm density'))[-1]) / 160
    show('multi', 'hello there', 5)
    if has('Back to standard'): press('Back to standard')
    full = card(); press('Keyboard style'); press('Floating keyboard', 1.5)
    w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1])
    x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, x, h * .8)); time.sleep(1)
    press('Resize keyboard'); check('resize: the frame opens', sizing())
    if has('Reset'): press('Reset')
    a = card()
    if SHOTS: shot('resize')
    def pull(x, y, dx, dy): x = max(4, min(w - 5, x)); sh('input swipe %d %d %d %d 600' % (x, y, max(1, min(w - 2, x + dx * dp)), max(1, min(h - 2, y + dy * dp)))); time.sleep(.8); return card()
    b = pull(a[2], a[1], -60, 0); check('resize: the right side in: narrower, the left stays', abs(b[2] - (a[2] - 60 * dp)) < 6 * dp and abs(b[0] - a[0]) <= 2 and abs(b[3] - a[3]) <= 2, (a, b))
    c = pull(b[0], b[1], 0, -80); check('resize: the top up: taller, the bottom stays', abs(c[1] - (b[1] - 80 * dp)) < 6 * dp and abs(c[3] - b[3]) <= 2 and abs(c[2] - b[2]) <= 2, (b, c))
    d = pull(c[0], c[3], 40, 60); check('resize: a corner does both at once', d[0] > c[0] + 20 and d[3] > c[3] + 20 and abs(d[1] - c[1]) <= 2 and abs(d[2] - c[2]) <= 2, (c, d))
    e = pull((d[0] + d[2]) // 2, d[1] + 50 * dp, -20, -40); check('resize: by its middle it moves, same size', (e[2] - e[0], e[3] - e[1]) == (d[2] - d[0], d[3] - d[1]) and e[1] < d[1], (d, e))
    if SHOTS: shot('resize-tall')
    for _ in range(3): e = card(); e = pull(e[0] + 45 * dp, e[1] + 50 * dp, 400, 0)
    e = pull(e[0], (e[1] + e[3]) // 2, -70, 0)              # it was at its narrowest
    s = pull(e[2], (e[1] + e[3]) // 2, -50, 0)
    check('resize: against the edge of the screen a pull is not Back', sizing() and e[2] > w - 40 and abs(s[2] - (e[2] - 50 * dp)) < 8 * dp, (e, s)); e = s
    press('Done'); check('resize: Done closes the frame', not sizing()); f = field(); check('resize: none of it typed anything', f['text'] == 'hello there' and f['in'], f)
    tap('x'); f = field(); check('resize: the keys work at the new size', f['text'] == 'hellox there', f)
    burst('qpalzm'); f = field(); check('resize: the outer keys too', f['text'] == 'helloxqpalzm there', f)
    show('single', 'again'); check('resize: remembered', card() == e, (card(), e))
    show('password'); g = card(); press('Resize keyboard'); g2 = pull(g[2], g[3], 0, 40); press('Done'); check('resize: in a password box, without the words, follows the finger too', abs(g2[3] - g[3] - 40 * dp) < 6 * dp and abs(g2[1] - g[1]) <= 2, (g, g2))
    show('multi', 'hi', 2); press('Resize keyboard'); a = card(); b = pull(a[0], a[3], 600, -900); check('resize: never too small to type on', b[2] - b[0] >= 239 * dp and b[3] - b[1] >= 220 * dp, b)
    if SHOTS: shot('resize-small')
    press('Done'); burst('small'); f = field(); check('resize: smallest: types', f['text'] == 'hismall', f)
    if SHOTS: shot('small')
    press('Resize keyboard'); a = card(); b = pull(a[2], a[3], 900, 900); b = pull(b[0], b[1], -900, -1900)
    check('resize: never off the screen', b[0] >= 0 and b[1] >= 0 and b[2] <= w and b[3] <= h and b[3] - b[1] < h * .85, b)
    if SHOTS: shot('resize-big')
    sh('input keyevent BACK'); time.sleep(1); check('resize: Back closes the frame, not the keyboard', not sizing() and bool(keys()))
    burst('big'); f = field(); check('resize: biggest: types', f['text'] == 'hismallbig', f)
    press('Resize keyboard'); press('Reset'); press('Done'); x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, x, y - 300)); time.sleep(1); a = card()
    show('multi', 'hi', 2); press('Settings'); p = card(); x, y = views()['Resize keyboard']; q = pull(x, y, -30, 0); q = pull(q[0] + 24 * dp, q[3] - 15 * dp, 30, 0); press('ABC'); q = card()
    check('resize: with a panel open the height stays', abs((q[3] - q[1]) - (a[3] - a[1])) <= 3 and abs((p[3] - p[1]) - (a[3] - a[1])) <= 3, (a, p, q))
    press('Resize keyboard'); press('Reset'); press('Done'); a = card()
    x, y = views()['Resize keyboard']; b = pull(x, y, -30 if a[0] > 40 * dp else 30, 40); check('resize: its corner button, pulled, sizes at once', b[3] > a[3] + 60 and abs(b[2] - a[2]) <= 2 and not sizing(), (a, b))
    x, y = views()['Move keyboard']; sh('input swipe %d %d %d %d 500' % (x, y, x, y - 200)); time.sleep(1); c = card(); check('resize: moving it leaves the size', (c[2] - c[0], c[3] - c[1]) == (b[2] - b[0], b[3] - b[1]), (b, c))
    press('Resize keyboard'); sh('input tap %d %d' % box(0)); time.sleep(1); check('resize: a tap on his text goes to the app', field()['in'] and bool(card()))
    if sizing(): press('Done')
    turn(1); time.sleep(1); s = card(); check('resize: sideways it has its own size and fits', s[3] - s[1] < min(w, h) * .85 and s[1] >= 0, s); turn(0); time.sleep(1); check('resize: upright again: his size', (card()[2] - card()[0], card()[3] - card()[1]) == (c[2] - c[0], c[3] - c[1]), (c, card()))
    press('Back to standard'); check('resize: the standard keyboard is untouched', card() == full, (card(), full))


def knocks():
    """When the phone's motor was asked by this keyboard, and really played."""
    d = sh('dumpsys vibrator_manager')
    if 'startTime' not in d and 'mCurrentVibration' not in d and int(sh('getprop ro.build.version.sdk')) < 31:
        # Before Android 12 the list also holds the ones that were refused: only the one playing now counts (its silent tail is 5 s).
        return [l.split('startTime')[-1] for l in sh('dumpsys vibrator').splitlines() if 'mCurrentVibration=' in l and PKG in l]
    lines = [l for l in d.splitlines() if PKG in l and 'ignored' not in l.lower()]
    # From Android 12 they are listed apart by kind: put in the order they were played, by the first clock time on each line.
    times = [re.search(r'\d\d:\d\d:\d\d\.\d+', l) for l in lines]
    return sorted({t.group(0) for t in times if t})


def buzz():
    """A knock for every single press: each key, each button, with the phone's own touch vibration on or off."""
    standard(); tap('q'); time.sleep(.5)
    if not knocks() and int(sh('getprop ro.build.version.sdk')) < 31 and PKG not in sh('dumpsys vibrator'):      # Android 10's emulator: no motor (hwservicemanager: no IVibrator), so nothing to count
        print('NOT CHECKED HERE  vibration: this phone has no motor'); return
    seconds = any('.' not in k[:20] for k in knocks()[-1:])      # Android 11 writes whole seconds down: one press per second there
    def one(name, act):
        if seconds: time.sleep(1.1)
        last = knocks()[-1:]; act(); time.sleep(.5); now = knocks()[-1:]; return bool(now) and now != last
    for off in (0, 1):
        sh('settings put system haptic_feedback_enabled %d' % (1 - off)); sh('settings put system haptic_feedback_intensity %d' % (0 if off else 2)); time.sleep(.5)
        quiet = []
        for page in ('letters', 'symbols 1', 'symbols 2'):
            if page == 'symbols 1': tap(SYM)
            if page == 'symbols 2': tap(SYM2)
            for k, at in keys().items():
                if k in (ABC, SYM, SYM2, GLOBE): continue
                if not one(k, lambda: sh('input tap %d %d' % at)): quiet.append((page, k))
        for k in (SYM, SYM2, ABC):
            if k not in keys(): tap(SYM if SYM in keys() else ABC)
            if k in keys() and not one(k, lambda: sh('input tap %d %d' % keys()[k])): quiet.append(k)
        check('vibration: every key on every page, phone\'s own touch vibration %s' % ('off' if off else 'on'), not quiet, quiet)
    if ABC in keys(): tap(ABC)
    # Two thumbs: the next press comes before the last knock has ended, and still gets its own.
    show('multi'); a, b = keys()['q'], keys()['p']; last = (knocks() or [''])[-1]
    for _ in range(8): sh('input tap %d %d & input tap %d %d & input tap %d %d & wait' % (*a, *b, *a)); time.sleep(.1)
    time.sleep(.5); new = len([k for k in knocks() if k > last]); typed = len(field()['text'])       # (taps this close together can cancel each other: as many knocks as letters)
    if seconds: print('NOT CHECKED HERE  vibration in fast typing: this Android writes whole seconds down')
    else: check('vibration: fast typing, a knock for every letter', typed > 12 and new >= typed, (new, typed))
    # On newer ones battery saver leaves vibration alone unless its maker says so: made to say so here.
    sh('settings put global battery_saver_constants vibration_disabled=true,disable_vibration=true; cmd battery unplug; dumpsys battery unplug; cmd power set-mode 1; settings put global low_power 1'); time.sleep(3); d = sh('dumpsys vibrator_manager; dumpsys vibrator')
    said = re.search(r'(mLowPowerMode|mBatterySaverMode|batterySaverMode) ?= ?(\w+)', d)               # what the motor's own service thinks
    saver = bool(said) and said.group(2) == 'true'
    check('vibration: also with battery saver on', saver and one('q', lambda: sh('input tap %d %d' % a)), saver); sh('cmd power set-mode 0; settings put global low_power 0; settings delete global battery_saver_constants; cmd battery reset; dumpsys battery reset')
    for mode in ('priority', 'none'):         # Do Not Disturb, and its total silence
        sh('cmd notification set_dnd ' + mode); time.sleep(1); zen = sh('settings get global zen_mode').strip() in ('1', '2', '3')
        if seconds or int(sh('getprop ro.build.version.sdk')) < 31: check('vibration: also in Do Not Disturb (%s)' % mode, zen and one('q', lambda: sh('input tap %d %d' % a)), zen); continue
        last, had = (knocks() or [''])[-1], len(field()['text'])
        for _ in range(8): sh('input tap %d %d' % a); time.sleep(.3)
        time.sleep(1); new, typed = len([k for k in knocks() if k > last]), len(field()['text']) - had
        check('vibration: also in Do Not Disturb (%s), a knock for every letter' % mode, zen and typed >= 6 and new == typed, (zen, new, typed))
    sh('cmd notification set_dnd off')
    show('multi'); burst('tge'); time.sleep(.5); quiet = []
    def tapped(name): at = [v for n, v in views().items() if n.startswith(name)][0]; return one(name, lambda: sh('input tap %d %d' % at))
    if not tapped('Suggestion 2'): quiet.append('a word')
    for t in ('Emoji', 'Emoji 😀', 'Backspace', 'Flags', 'ABC', 'Clipboard', 'ABC', 'Keyboard style', 'ABC', 'Settings', 'ABC', 'AI writing tools', 'ABC', 'Handwriting', 'ABC', 'Saved logins', 'ABC', 'Translate', 'Close translate'):
        if not tapped(t): quiet.append(t)
        time.sleep(.5)
    check('vibration: every button of the tools', not quiet, quiet)
    if not seconds:
        def count(act): last = (knocks() or [''])[-1]; act(); time.sleep(.7); return len([k for k in knocks() if k > last])
        press('Emoji'); press('People'); y = [at for n, at in views().items() if n == 'Emoji 👋'][0]
        n = count(lambda: sh('input swipe %d %d %d %d 900' % (*y, *y))); check('vibration: an emoji held for its other colours, once', n == 1 and has('Found 👋🏽'), (n, list(views())[:30])); press('ABC')
        if int(sh('getprop ro.build.version.sdk')) >= 30:
            was = sh('settings get secure autofill_service').strip(); sh('settings put secure autofill_service com.empireos.arrowtest/.LoginService'); time.sleep(1); show('signin')
            check('vibration: a saved login', until(lambda: has('Saved login') and not has('Saved logins')) and (time.sleep(1.5) or count(lambda: press('Saved login')) == 1) and bool(field()['text']), field())
            sh('settings put secure autofill_service %s' % was if was not in ('', 'null') else 'settings delete secure autofill_service')
    g = keys(); a = one('globe', lambda: sh('input tap %d %d' % g[GLOBE])); sh('input keyevent BACK'); time.sleep(1); check('vibration: the globe key', a)
    show('number'); quiet = [k for k, at in keys().items() if k not in (ABC, GLOBE) and not one(k, lambda: sh('input tap %d %d' % at))]; check('vibration: the number pad', not quiet, quiet)
    sh('cmd audio set-ringer-mode SILENT'); show('multi'); check('vibration: also with the phone on silent', one('q', lambda: tap('q'))); sh('cmd audio set-ringer-mode NORMAL')
    show('multi'); press('Settings'); press('Vibrate on tap: On'); press('ABC'); check('vibration: off is off', not one('q', lambda: tap('q'))); press('Settings'); check('vibration: turning it on is felt', tapped('Vibrate on tap: Off')); press('ABC'); check('vibration: and on again', one('q', lambda: tap('q')))
    sh('settings put system haptic_feedback_enabled 1'); sh('settings delete system haptic_feedback_intensity')


def keyguard(): return bool(re.search(r'(KeyguardShowing|mIsShowing|showing)=true', sh('dumpsys window policy | grep -iE -A6 "keyguard"') + sh('dumpsys activity activities | grep -i keyguardshowing')))


def locked():
    """Someone else holding his locked phone, and the first unlock after a restart, when private storage is still shut."""
    show('multi', 'x', 1, more='--es copy private'); time.sleep(1)
    sh('locksettings set-password abcd'); time.sleep(1)
    show('multi', '', 0, more='--ez overlock true')
    sh('input keyevent SLEEP'); time.sleep(2); sh('input keyevent WAKEUP'); time.sleep(3)
    if not keys(): sh('input tap %d %d' % box(0)); time.sleep(2)
    check('lock screen: the test really is on it', keyguard())
    for t in ('Clipboard', 'AI writing tools', 'Saved logins', 'Settings'):
        press(t); check('lock screen: %s stays shut' % t, 'q' in keys() and not has('Clip ') and not has('Connect'), list(views()))
    tap('q'); f = field(); check('lock screen: typing works', f['text'].endswith('q'), f)
    sh('am force-stop com.empireos.arrowtest'); adb('reboot'); time.sleep(15); adb('wait-for-device')
    until(lambda: sh('getprop sys.boot_completed').strip() == '1', 200); time.sleep(20)
    sh('input keyevent WAKEUP'); sh('input keyevent 82'); time.sleep(3)
    w, h = map(int, re.findall(r'(\d+)x(\d+)', sh('wm size'))[-1])
    if not keys(): sh('input swipe %d %d %d %d 300' % (w // 2, h * .8, w // 2, h * .2)); time.sleep(3)
    check('first unlock after a restart: this keyboard is there', until(lambda: 'q' in keys(), 30))
    if SHOTS: shot('first-unlock')
    for t in ('Clipboard', 'AI writing tools', 'Translate', 'Handwriting', 'Saved logins', 'Settings', 'Emoji'): press(t)
    press('ABC'); check('first unlock: the tools do no harm', 'q' in keys())
    shut = keyguard(); burst('abcd'); tap(ENTER)
    check('first unlock: his password typed on it opens the phone', shut and until(lambda: not keyguard()), shut)
    time.sleep(4); sh('locksettings clear --old abcd'); time.sleep(2)
    show('multi'); press('Clipboard'); check('clipboard: still there after a restart', has('Clip 1'), list(views()))
    press('Clip 1'); f = field(); check('clipboard: and pastes', f['text'] == 'private', f); press('Delete 1')
    log = sh('logcat -d -b crash'); check('locked: no crash', PKG not in log, log[-800:])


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
    if MODE in ('tools', 'all'): tools()
    if MODE == 'hand': hand()
    if MODE in ('words', 'new', 'all'): words()
    if MODE in ('slide', 'new', 'all'): slide()
    if MODE in ('size', 'new', 'all'): size()
    if MODE in ('buzz', 'new', 'all'): buzz()
    if MODE == 'ai': ai()
    if MODE in ('locked', 'all'): locked()
    if MODE == 'edges': edges()
    if MODE in ('restart', 'all'): restart()
    print('\nAndroid %s: %d passed, %d failed%s' % (sh('getprop ro.build.version.release').strip(), passed, len(fails), ''.join('\n  - ' + f for f in fails)))
    sys.exit(1 if fails else 0)
