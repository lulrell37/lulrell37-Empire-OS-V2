"""Films the real Arrow Keyboard on an emulator, one lossless picture per touch: the pictures timeline.py puts on the phone.

  KEYBOARD=<checkout>/scratch/android-arrow-keyboard python3 capture.py emulator-5554 [take ...]

Needs: a 1440x3120 emulator with the keyboard installed and chosen, AI connected (tools/ai-forward.mjs), and one conversation open in
the messages app with its text box ready. Every picture is the app itself. In the film, some arrow-key and
pen frames join two real captures (`lit` and `inked` in timeline.py), and the handwriting was traced by a script (`pen` below).
"""
import json, math, os, re, runpy, sys, time
import numpy as np
from HersheyFonts import HersheyFonts
from PIL import Image
from scipy import ndimage

W = os.environ.get('WORK', '/tmp/work'); SCRIPT = os.environ['KEYBOARD'] + '/test-on-emulator.py'; SERIAL_, WANT = sys.argv[1], sys.argv[2:]
sys.argv = [SCRIPT, SERIAL_, 'none']; globals().update({k: v for k, v in runpy.run_path(SCRIPT).items() if not k.startswith('__')})
TAKE, LOG = None, []


def begin(name):
    global TAKE, LOG
    TAKE, LOG = f'{W}/takes/{name}', []; os.makedirs(TAKE, exist_ok=True); [os.remove(f'{TAKE}/{f}') for f in os.listdir(TAKE)]


def cap(tag, **at):
    b = adb('exec-out', 'screencap', raw=True); w, h = (int.from_bytes(b[i:i + 4], 'little') for i in (0, 4)); a = np.frombuffer(b[-w * h * 4:], np.uint8).reshape(h, w, 4)[:, :, :3]
    f = '%04d.png' % len(LOG); Image.fromarray(a).save(f'{TAKE}/{f}', compress_level=1); LOG.append(dict(f=f, tag=tag, **at)); json.dump(LOG, open(TAKE + '/log.json', 'w'))


def finger(kind, x, y): sh('input motionevent %s %d %d' % (kind, x, y))
def touch(x, y, tag, after=0.): finger('DOWN', x, y); cap(tag + ':down', x=int(x), y=int(y)); finger('UP', x, y); time.sleep(after); cap(tag, x=int(x), y=int(y))
def key(k, after=0.): touch(*keys()[k], str(k), after)
def word(s, after=0.): [key(c, after) for c in s]
def tool(name, after=.8): d = views(); touch(*d[next(n for n in [*(q for q in d if q == name), *(q for q in d if q.startswith(name))])], name, after)


def step(k):
    """An arrow repeats while it is held, so its one step is taken with a quick tap; `held-` has the same key lit."""
    x, y = keys()[k]; sh('input tap %d %d' % (x, y)); time.sleep(.05); cap(str(k), x=x, y=y)


def drag(x0, y0, x1, y1, n, tag):
    finger('DOWN', x0, y0)
    for i in range(1, n + 1): u = i / n; u = u * u * (3 - 2 * u); x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u; finger('MOVE', x, y); cap(tag, x=int(x), y=int(y))
    finger('UP', x1, y1)


def ready():
    for q in ('Close translate', 'Close emoji row', 'ABC'):
        if has(q): press(q)
    for _ in range(4):
        if keys(): break
        n = [n for n in re.findall(r'<node [^>]*>', ui()) if 'EditText' in n]
        if n: a, b, c, d = map(int, re.search(r'bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"', n[-1]).groups()); sh('input tap %d %d' % (a + 200, (b + d) // 2)); time.sleep(3)
    if 'q' not in keys(): sh('input tap %d %d' % keys()[ABC]); time.sleep(.5)
    clear(); time.sleep(.5)


def clear(): [sh('input keyevent MOVE_END; input keyevent ' + ' '.join(['DEL'] * 45)) for _ in range(3)]


def pages(): begin('pages'); cap('letters'); key(SYM); key(ABC)


def arrows():
    begin('arrows'); time.sleep(.6); cap('start'); word('built from scrach'); key(SYM, .3); step(LEFT); step(LEFT); key(ABC, .3); key('t'); key(SYM, .3); step(RIGHT); step(RIGHT); time.sleep(.4); cap('end')
    for k, n in ((LEFT, 'left'), (RIGHT, 'right')): finger('DOWN', *keys()[k]); time.sleep(.2); cap('held-' + n); finger('UP', *keys()[k])


def ai():
    begin('ai'); word('we bilt this hole thing our self'); time.sleep(1.5); cap('spell'); tool('AI writing tools'); tool('Spelling and grammar', .05); end = time.time() + 60
    while not has('Replace') and time.time() < end: cap('think')
    time.sleep(.5); cap('answer'); tool('Replace', 1); time.sleep(1); cap('done')


def translate(): begin('translate'); cap('start'); tool('Translate', 1); word('this changes everything', .45); time.sleep(1.5); cap('done')


def emoji():
    begin('emoji'); word('done '); tool('Emoji', 1.2); drag(720, 2750, 720, 2250, 16, 'scroll'); time.sleep(1); cap('rest'); touch(*views()['Search emoji'], 'search', 1.2); word('fire'); time.sleep(.5); cap('found'); [tool('Found 🔥', .3) for _ in range(3)]


def layouts():
    begin('layouts'); word('split it'); tool('Keyboard style', 1); tool('Split keyboard', 1.2); cap('split'); word(' in two'); tool('Keyboard style', 1); tool('Floating keyboard', 1.5); cap('float')
    x, y = views()['Move keyboard']; drag(x, y, x - 130, y - 900, 24, 'drag'); time.sleep(.5); x, y = views()['Move keyboard']; drag(x, y, x + 200, y + 350, 18, 'drag2'); tool('Keyboard style', 1); tool('Standard keyboard', 1.2)


def clip():
    for t in ('Meet me at the studio at 6', '123 Main Street, Suite 4', 'Built from scratch. Every key.'):
        clear(); sh("input text '%s'" % t.replace(' ', '%s')); time.sleep(.5); sh('input keycombination 113 29'); time.sleep(.3); sh('input keycombination 113 31'); time.sleep(.6)
    clear(); time.sleep(4); begin('clip'); cap('start'); tool('Clipboard', 1); time.sleep(3); cap('open'); tool('Clip 1', .6); time.sleep(.5); cap('pasted')


def pen():
    """Writes "Empire" with a finger along a round single-line script, and lets the app read it."""
    h = HersheyFonts(); h.load_default_font('scripts'); st = [list(s) for s in h.strokes_for_text('Empire')]
    def smooth(p):
        for _ in range(4): p = [p[0]] + [q for a, b in zip(p, p[1:]) for q in ((a[0] * .75 + b[0] * .25, a[1] * .75 + b[1] * .25), (a[0] * .25 + b[0] * .75, a[1] * .25 + b[1] * .75))] + [p[-1]]
        return p
    st = [smooth(s) if len(s) > 2 else s for s in st]; press('Handwriting', 3); until(lambda: has('Writing area'), 60); X, Y = views()['Writing area']; P = np.array([p for s in st for p in s]); lo, hi = P.min(0), P.max(0); k = min(1150 / (hi - lo)[0], 430 / (hi - lo)[1])
    begin('pen'); cap('ready')
    for s in st:
        q = (np.array(s) - (lo + hi) / 2) * k + (X, Y); d = np.r_[0, np.cumsum(np.hypot(*np.diff(q, axis=0).T))]; at = np.linspace(0, d[-1], max(3, round(d[-1] / 9)) + 1); pts = [(float(np.interp(a, d, q[:, 0])), float(np.interp(a, d, q[:, 1]))) for a in at]
        finger('DOWN', *pts[0]); cap('ink', x=pts[0][0], y=pts[0][1])
        for i in range(3, len(pts), 3): sh(';'.join('input motionevent MOVE %d %d' % p for p in pts[i - 2:i + 1])); cap('ink', x=pts[i][0], y=pts[i][1])
        sh('input motionevent MOVE %d %d; input motionevent UP %d %d' % (*pts[-1], *pts[-1]))
    for _ in range(8): cap('read'); time.sleep(.3)


def settings(): begin('settings'); cap('start'); tool('Settings', 1); drag(720, 2800, 720, 2300, 18, 'scroll'); time.sleep(.8); cap('end')


def keycaps():
    """The keyboard's own picture of its number page, and where each key is on it: the keycaps in the 3D shots."""
    t = f'{W}/takes/arrows/'; log = json.load(open(t + 'log.json')); a = np.asarray(Image.open(t + next(l['f'] for l in log if l['tag'] == 'end'))); Image.fromarray(a).save(W + '/sym.png')
    page = np.asarray(Image.open(f"{W}/takes/pages/{json.load(open(f'{W}/takes/pages/log.json'))[2]['f']}")).astype(int).sum(2) > 20; page[:2200] = False
    r = [[s[1].start, s[0].start, s[1].stop, s[0].stop] for s in ndimage.find_objects(ndimage.label(page)[0])]; json.dump([q for q in r if q[2] - q[0] > 90 and q[3] - q[1] > 90], open(W + '/sym_rects.json', 'w'))


if __name__ == '__main__':
    sh('settings put secure long_press_timeout 9000')                  # a finger held for its picture is not a long press
    for name in WANT or ('pages', 'arrows', 'ai', 'translate', 'emoji', 'layouts', 'settings', 'clip', 'pen'): ready(); globals()[name](); print(name, len(LOG), 'pictures', flush=True)
    if not WANT: keycaps()
