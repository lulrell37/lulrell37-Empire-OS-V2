"""Which real frame of the app is on the phone at each video frame, and when each key is hit (for the sound).

  python3 timeline.py        reads WORK/takes (made by capture.py), writes WORK/screens
"""
import json, os
import numpy as np
from PIL import Image

W = os.environ.get('WORK', '/tmp/work'); O = W + '/screens'; os.makedirs(O, exist_ok=True)
EV = {}


class Take:
    def __init__(s, name, n, shot=None):
        s.dir = f'{W}/takes/{name}/'; s.log = json.load(open(s.dir + 'log.json')); s.n, s.shot, s.at, s.ev, s.last = n, shot or name, [], [], 0
    def find(s, tag, k=0, frm=0): return [i for i, l in enumerate(s.log) if l['tag'] == tag and i >= frm][k]
    def show(s, f, i):
        if not isinstance(i, str): s.last = i
        s.at.append((f, i if isinstance(i, str) else s.dir + s.log[i]['f']))
    def hit(s, f, kind):
        l = s.log[s.last]; s.ev.append((f, kind, l.get('x', 0), l.get('y', 0)))
    def type(s, f, i, j, step=2, kind='key'):
        """Frames i..j of the take from video frame f: finger down, finger up, one video frame each."""
        for q in range(i, j + 1):
            s.show(f, q)
            if s.log[q]['tag'].endswith(':down'): s.hit(f, kind)
            f += step / 2
        return f
    def done(s):
        s.at.sort(key=lambda a: a[0]); r, cur, q = [], s.at[0][1], list(s.at)
        for f in range(s.n + 2):
            while q and q[0][0] <= f + .001: cur = q.pop(0)[1]
            r.append(cur)
        json.dump(r, open(f'{O}/{s.shot}.json', 'w')); EV[s.shot] = sorted(s.ev)


def lit(t, step, held, name):
    """The step an arrow key makes, with that key lit as it is while the finger is on it: both are the app's own pixels."""
    a = np.asarray(Image.open(t.dir + t.log[step]['f'])).copy(); b = np.asarray(Image.open(t.dir + t.log[t.find(held)]['f']))
    a[2660:2796] = b[2660:2796]; p = f'{O}/{name}.png'; Image.fromarray(a).save(p, compress_level=1); return p


t = Take('arrows', 84); s0 = t.find('s:down'); h = t.find('h'); sym = t.find('6'); L1, L2 = t.find('8'), t.find('8', 1); abc = t.find('5'); T = t.find('t', 0, abc); R1, R2 = t.find('11'), t.find('11', 1)
t.show(0, s0 - 1); t.type(4, s0, h); t.show(20, sym - 1); t.hit(20, 'tap'); t.show(25, sym)
for f, i, held in ((36, L1, 'held-left'), (42, L2, 'held-left')): t.show(f + 3, i); t.show(f, lit(t, i, held, f'lit{f}')); t.hit(f, 'arrow')
t.show(49, abc - 1); t.hit(49, 'key'); t.show(51, abc); t.show(58, T - 1); t.hit(58, 'key'); t.show(60, T); t.show(66, t.find('6:down', 1)); t.hit(66, 'key'); t.show(68, t.find('6', 1))
for f, i, held in ((72, R1, 'held-right'), (78, R2, 'held-right')): t.show(f + 3, i); t.show(f, lit(t, i, held, f'lit{f}')); t.hit(f, 'arrow')
t.done()

t = Take('ai', 84); sp = t.find('spell'); s0 = sp - 8
t.show(0, s0 - 1); t.type(2, s0, sp - 1); t.show(10, sp); i = t.find('AI writing tools:down'); t.show(18, i); t.hit(18, 'tap'); t.show(23, i + 1)
i = t.find('Spelling and grammar:down'); t.show(36, i); t.hit(36, 'tap'); t.show(41, t.find('think')); t.show(50, t.find('answer')); t.hit(50, 'chime'); i = t.find('Replace:down'); t.show(64, i); t.hit(64, 'tap'); t.show(69, t.find('done')); t.done()

t = Take('translate', 72); i = t.find('Translate:down'); t.show(0, i); t.hit(1, 'tap'); t.show(6, i + 1); end = t.type(8, i + 2, t.find('done') - 1); t.show(end, t.find('done')); print('translate typed by', end); t.done()

t = Take('emoji', 60); i = t.find('Emoji:down'); t.show(0, i); t.hit(1, 'tap'); t.show(5, i + 1)
a = [q for q, l in enumerate(t.log) if l['tag'] == 'scroll'][3:]; [t.show(6 + n, q) for n, q in enumerate(a[:13])]
i = t.find('search:down'); t.show(19, i); t.hit(19, 'tap'); t.show(23, i + 1); t.type(24, i + 2, t.find('found') - 1); t.show(33, t.find('found'))
for n, f in enumerate((36, 42, 48)): i = t.find('Found 🔥:down', n); t.show(f, i); t.hit(f, 'pop'); t.show(f + 2, i + 1)
t.done()

t = Take('pen', 96); P2 = 'pen2' if os.path.exists(f'{W}/takes/pen2/log.json') else 'pen'; new = json.load(open(f'{W}/takes/{P2}/log.json')); ink = [l for l in new if l['tag'] == 'ink']; F0, F1 = 6, 74; path = []
top = np.asarray(Image.open(t.dir + t.log[t.find('ready')]['f']))


def inked(l):
    """The writing sheet, under the chat as it was when the panel opened. (`pen2`, when there is one, is a second take of the writing alone.)"""
    p = f"{O}/ink{l['f']}"; a = np.asarray(Image.open(f"{W}/takes/{P2}/{l['f']}")).copy(); a[:2060] = top[:2060]; Image.fromarray(a).save(p, compress_level=1); return p


t.show(0, t.find('ready'))
for f in range(98):
    u = (f - F0) / (F1 - F0) * (len(ink) - 1)
    if 0 <= u <= len(ink) - 1: t.show(f, inked(ink[round(u)]))
    q = max(0, min(len(ink) - 1, u)); a, b = ink[int(q)], ink[min(len(ink) - 1, int(q) + 1)]; w = q - int(q)
    hop = ((a['x'] - b['x']) ** 2 + (a['y'] - b['y']) ** 2) ** .5 > 60       # between strokes the pen is off the glass
    lift = .25 * np.sin(np.pi * w) if hop else 0
    if f < F0: lift = .16 * (F0 - f) ** 1.2
    if f > F1: lift = .02 * (f - F1) ** 2
    path.append([a['x'] + (b['x'] - a['x']) * w + (max(0, f - F1) ** 1.6 * 4), a['y'] + (b['y'] - a['y']) * w + max(0, f - F1) ** 1.6 * 3, float(lift)])
rd = [q for q, l in enumerate(t.log) if l['tag'] == 'read']; t.show(83, rd[1]); t.hit(83, 'chime'); t.hit(F0, 'write'); t.done(); json.dump(path, open(O + '/pen_path.json', 'w'))

t = Take('layouts', 108); i = t.find('Keyboard style:down'); t.show(0, i - 1); t.show(6, i); t.hit(6, 'tap'); t.show(11, i + 1); i = t.find('Split keyboard:down'); t.show(16, i); t.hit(17, 'tap'); t.show(22, t.find('split'))
j = t.find('Keyboard style:down', 1); t.type(24, t.find('split') + 1, j - 1); t.show(44, j); t.hit(44, 'tap'); t.show(48, j + 1); i = t.find('Floating keyboard:down'); t.show(52, i); t.hit(53, 'tap'); t.show(58, t.find('float')); t.hit(58, 'swoosh')
for tag, f in (('drag', 60), ('drag2', 86)): [t.show(f + n, q) for n, q in enumerate(q for q, l in enumerate(t.log) if l['tag'] == tag)]
t.done()

t = Take('clip', 30); i = t.find('Clipboard:down'); t.show(0, i); t.hit(1, 'tap'); t.show(6, t.find('open')); i = t.find('Clip 1:down'); t.show(16, i); t.hit(16, 'tap'); t.show(20, t.find('pasted')); t.done()
t = Take('settings', 30); i = t.find('Settings:down'); t.show(0, i); t.hit(1, 'tap'); t.show(6, i + 1); [t.show(9 + n, q) for n, q in enumerate([q for q, l in enumerate(t.log) if l['tag'] == 'scroll'][3:])]; t.done()
json.dump([f'{W}/takes/pages/0002.png'], open(O + '/build.json', 'w')); json.dump([W + '/sym.png'], open(O + '/final.json', 'w'))
json.dump(EV, open(O + '/events.json', 'w'), indent=0); print({k: len(v) for k, v in EV.items()})
