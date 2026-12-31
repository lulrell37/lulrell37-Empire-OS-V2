#!/usr/bin/env python3
"""Builds app/src/main/assets/emoji.txt from Unicode's own files (free to use, Unicode License v3).

  python3 -I tools/make-emoji.py emoji-test.txt annotations.json annotationsDerived.json app/src/main/assets/emoji.txt

emoji-test.txt: https://unicode.org/Public/emoji/latest/  ·  the two json files: unicode-org/cldr-json, "en".
One line per emoji: the emoji, a tab, its search words, and (when it has them) a tab and its five skin tones. "#n" starts a tab.
"""
import json, re, sys

TONES = [chr(c) for c in range(0x1F3FB, 0x1F400)]
GROUPS = ['Smileys & Emotion', 'People & Body', 'Animals & Nature', 'Food & Drink', 'Activities', 'Travel & Places', 'Objects', 'Symbols', 'Flags']
test, a, d, out = sys.argv[1:5]
words = {}
for f, k in ((a, 'annotations'), (d, 'annotationsDerived')):
    for e, v in json.load(open(f))[k]['annotations'].items():
        words[e] = ' '.join(v.get('tts', []) + v.get('default', []))
bare = lambda e: e.replace('️', '')
groups, tones, group = {g: [] for g in GROUPS}, {}, None
for line in open(test, encoding='utf-8'):
    if line.startswith('# group:'): group = line.split(':', 1)[1].strip()
    m = re.match(r'([0-9A-F ]+?)\s*; fully-qualified\s+# \S+ E[\d.]+ (.*)', line)
    if not m or group not in groups: continue
    e = ''.join(chr(int(c, 16)) for c in m[1].split())
    used = [t for t in TONES if t in e]
    if not used: groups[group].append((e, m[2]))
    elif len(used) == 1: tones.setdefault(bare(e.replace(used[0], '')), {})[used[0]] = e
n = 0
with open(out, 'w', encoding='utf-8') as o:
    for i, g in enumerate(GROUPS):
        o.write(f'#{i}\n')
        for e, name in groups[g]:
            w = dict.fromkeys(re.findall(r"[a-z0-9']+", (name + ' ' + words.get(bare(e), '')).lower().replace('’', "'")))
            t = tones.get(bare(e), {})
            o.write(e + '\t' + ' '.join(w) + ('\t' + ' '.join(t[x] for x in TONES) if len(t) == 5 else '') + '\n')
            n += 1
print(n, 'emoji')
