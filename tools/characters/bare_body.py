"""The whole bare shape of a character (nothing hidden under clothes), as numbers: refitting clothes cut on it to other bodies (scratch/office-look3/make-refit.mjs).
    tools/characters/blender.sh -b -t 2 --python tools/characters/bare_body.py -- deandre <out.json>"""
import sys, os, json
A = sys.argv[sys.argv.index('--') + 1:]
src = open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'build_character.py')).read().split('# ---------------------------------------------------------------- materials')[0]
sys.argv = ['x', '--', A[0], '/tmp']
g = {'__file__': os.path.abspath(__file__), '__name__': 'bare'}
exec(compile(src, 'build_character', 'exec'), g)
g['wipe'](); h = g['make_body'](g['SPEC'])
json.dump([[round(c, 5) for c in (h.matrix_world @ v.co)] for v in h.data.vertices][:13380], open(A[1], 'w')); print('WROTE', A[1], len(h.data.vertices))
