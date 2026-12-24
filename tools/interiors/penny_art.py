"""The head on the giant penny (cave_finds.py bc_penny): a height field drawn here, line by line: a bearded man in profile, facing right, in a coat and bow tie.
    python3.11 tools/interiors/penny_art.py preview.png       a lit picture of it"""
import subprocess, sys, math, random
import numpy as np
N = 1024


def raster(draw, stroke=None):
    """shapes in a 1000-unit square -> N x N, 0..1. draw = magick path strings; stroke = line width (else filled)"""
    a = ['magick', '-size', '%dx%d' % (N, N), 'xc:black', '-fill', 'none' if stroke else 'white', '-stroke', 'white' if stroke else 'none'] + (['-strokewidth', str(stroke)] if stroke else [])
    a += ['-draw', 'scale %f,%f ' % (N / 1000, N / 1000) + ' '.join(("stroke-linecap round " if stroke else '') + "path '%s'" % d for d in draw)] + ['-depth', '16', 'gray:-']
    return np.frombuffer(subprocess.run(a, capture_output=True, check=True).stdout, '>u2' if sys.byteorder == 'big' else '<u2').reshape(N, N).astype(np.float32) / 65535


def blur(a, s):
    f = np.fft.rfftfreq(N)[None, :]; g = np.fft.fftfreq(N)[:, None]; s = s * N / 1000; return np.fft.irfft2(np.fft.rfft2(a) * np.exp(-2 * (math.pi * s) ** 2 * (f * f + g * g)), (N, N)).astype(np.float32)


HEAD = 'M 432,196 C 500,176 575,190 612,226 C 634,248 640,284 644,316 C 647,332 655,342 655,356 C 655,368 646,374 648,388 C 654,412 684,446 699,470 C 706,482 698,492 684,495 C 672,497 666,500 668,508 C 672,516 682,522 680,532 C 678,540 668,542 668,548 C 670,556 676,562 672,574 C 668,584 676,592 684,604 C 696,640 690,692 664,722 C 640,746 596,742 566,726 C 552,744 548,762 556,790 L 430,900 L 330,800 C 350,752 356,700 346,640 C 306,612 272,574 262,512 C 256,430 270,330 318,262 C 346,224 386,206 432,196 Z'
COAT = 'M 330,742 C 300,776 250,796 196,822 C 168,836 150,860 140,890 L 140,1000 L 800,1000 L 792,960 C 776,900 740,846 690,812 C 650,792 604,786 566,768 C 520,820 400,820 330,742 Z'
HAIR = 'M 640,262 C 612,206 540,176 452,186 C 380,194 320,222 288,284 C 254,352 244,440 256,512 C 268,576 306,618 350,640 C 372,628 384,600 390,574 C 396,556 400,540 406,520 C 420,512 440,470 440,440 C 452,420 470,400 480,372 C 500,352 508,330 540,318 C 580,306 622,300 640,262 Z'
BEARD = 'M 470,470 C 462,520 462,560 440,596 C 430,640 470,700 540,726 C 590,748 650,744 672,716 C 694,684 696,636 682,602 C 670,590 640,596 616,598 C 590,600 566,588 548,566 C 524,540 500,520 492,470 Z'


def face():
    q = random.Random(5); inside = raster([HEAD]); coat = raster([COAT]) * (1 - inside); H = np.zeros((N, N), np.float32)
    pill = lambda m, S: sum(w * blur(m, s) for s, w in S) * m
    H += pill(inside, ((5, .25), (22, .35), (70, .75))) + pill(coat, ((4, .16), (20, .22), (60, .30)))
    # the skull under the skin: brow, cheekbone, the hollow of the cheek and temple, the eye in its socket, the nose's wing, the mouth
    add = lambda d, s, k: k * blur(raster(d), s)
    H += add(['M 566,330 C 600,318 640,326 654,350 C 640,366 600,360 572,362 Z'], 7, .17) + add(['M 500,440 C 540,424 600,436 622,464 C 600,486 540,486 506,474 Z'], 13, .20) - add(['M 520,498 C 560,500 590,520 596,552 C 566,560 530,540 516,520 Z'], 13, .24) - add(['M 500,330 C 530,330 548,360 540,392 C 516,400 496,380 494,356 Z'], 13, .13)
    H += -add(['M 574,368 C 600,362 632,366 640,380 C 634,402 600,408 578,396 Z'], 7, .20) + add(['M 588,380 C 602,370 622,372 630,382 C 620,394 600,396 588,390 Z'], 3.2, .13) + add(['M 580,372 C 600,360 624,362 634,374'], 1.2, 0)
    H += .10 * blur(raster(['M 580,378 C 596,366 620,366 634,378', 'M 584,394 C 600,402 618,400 630,392'], 5), 1.4) - .10 * blur(raster(['M 572,404 C 592,416 612,414 626,406', 'M 560,384 L 540,378', 'M 562,392 L 544,396'], 4), 2.2)
    H += .13 * blur(raster(['M 560,344 C 590,326 626,328 652,346'], 13), 3) + .07 * blur(raster([f'M {566 + 9 * k},{346 - 5 * math.sin(k * .34)} l 12,-9' for k in range(9)], 3), 1.)
    H += add(['M 640,380 C 652,410 684,444 698,472 C 690,486 668,482 654,474 C 644,446 634,410 630,390 Z'], 6, .14) + add(['M 634,456 C 652,448 672,462 670,480 C 656,492 636,486 630,472 Z'], 4, .13) - .16 * blur(raster(['M 630,452 C 620,466 622,482 634,492', 'M 656,488 C 664,484 672,484 680,488'], 6), 2.6)
    H += add(['M 628,516 C 650,506 672,512 680,526 C 664,534 640,534 622,530 Z'], 4, .10) - .20 * blur(raster(['M 676,535 C 654,532 636,536 616,544'], 6), 2.2) + add(['M 632,542 C 650,538 668,542 672,556 C 656,566 640,562 630,556 Z'], 4, .10) - .11 * blur(raster(['M 618,480 C 602,500 596,528 602,560'], 8), 4)
    # the ear
    H += add(['M 446,404 C 472,388 498,404 496,440 C 494,476 474,508 456,506 C 444,500 440,470 440,444 Z'], 5, .17) - add(['M 456,424 C 472,412 484,424 482,446 C 478,468 466,480 458,476 C 452,460 450,440 456,424 Z'], 4, .20) + .10 * blur(raster(['M 452,430 C 466,408 490,414 490,444 C 488,470 474,492 462,496', 'M 470,440 C 474,452 470,464 462,470'], 6), 1.8)
    # hair and beard: locks laid along curves, each a ridge with its own small ridges
    hm, bm = blur(raster([HAIR]), 3), blur(raster([BEARD]), 5); H += .16 * blur(raster([HAIR]), 9) + .10 * blur(raster([BEARD]), 10)
    def locks(L, w, k, m, s): return k * blur(raster(L, w), s) * m
    cx, cy = 452, 400; A, B2, C2 = [], [], []
    for r in range(18):
        for j in range(13):
            a = math.pi * (1.02 + .98 * j / 12) if r > 4 else math.pi * (.62 + 1.36 * j / 12); R = 60 + r * 10.5; x, y = cx + (R + 8) * math.cos(a) * .98 + q.gauss(0, 5), cy + (R + 14) * math.sin(a) * 1.02 + q.gauss(0, 5); t = a - math.pi / 2 - .35; l = q.uniform(34, 62); c = q.uniform(-14, 14)
            d = f'M {x:.0f},{y:.0f} q {l * .5 * math.cos(t) - c * math.sin(t):.0f},{l * .5 * math.sin(t) + c * math.cos(t):.0f} {l * math.cos(t):.0f},{l * math.sin(t):.0f}'; (A if (r + j) % 2 else B2).append(d); C2.append(d)
    for k in range(110):
        x, y = q.uniform(262, 400), q.uniform(430, 610); l = q.uniform(30, 60); d = f'M {x:.0f},{y:.0f} q {q.uniform(-16, 4):.0f},{l * .5:.0f} {q.uniform(0, 22):.0f},{l:.0f}'; (A if k % 2 else B2).append(d)
    H += locks(A, 13, .20, hm, 4.2) - locks(B2, 7, .13, hm, 3.0) + locks(A, 3.5, .075, hm, 1.1) - locks(B2, 2.6, .075, hm, 1.1) + locks([d.replace('M ', 'M ', 1) for d in A], 1.6, .05, hm, .8)
    A, B2 = [], []
    for k in range(230):
        t = q.random(); x = q.uniform(446, 690); y = q.uniform(480, 720); dx = (x - 500) * .10 + q.uniform(-14, 10); l = q.uniform(24, 52); d = f'M {x:.0f},{y:.0f} q {dx + q.uniform(-14, 14):.0f},{l * .5:.0f} {dx * .4:.0f},{l:.0f}'; (A if k % 2 else B2).append(d)
    H += locks(A, 10, .15, bm, 3.2) - locks(B2, 6, .12, bm, 2.6) + locks(A, 3, .07, bm, 1.0) - locks(B2, 2.4, .05, bm, .9)
    # collar, bow tie, lapels, the coat's folds
    H += add(['M 336,744 C 390,800 500,806 556,766 L 566,796 C 500,840 380,836 322,776 Z'], 3, .20) + add(['M 540,800 C 566,782 604,790 616,820 C 606,846 574,850 552,838 C 544,858 520,872 496,862 C 488,836 506,808 540,800 Z'], 4, .22) - .16 * blur(raster(['M 544,804 C 552,816 552,828 548,840', 'M 560,808 C 578,812 592,820 604,820', 'M 532,814 C 520,826 510,842 506,854'], 6), 2)
    H += add(['M 322,780 C 380,850 470,900 530,1000 L 420,1000 C 380,920 320,860 268,812 Z'], 4, .15) + add(['M 612,846 C 640,880 660,930 664,1000 L 720,1000 C 716,930 700,870 668,824 Z'], 4, .13) - .16 * blur(raster(['M 330,790 C 390,856 480,908 540,1000', 'M 270,820 C 330,870 384,930 420,1000', 'M 200,860 C 220,910 226,950 224,1000', 'M 610,850 C 640,884 658,934 662,1000', 'M 740,880 C 752,920 756,960 756,1000'], 7), 3.4)
    return H, np.maximum(inside, coat)


if __name__ == '__main__':
    H, _ = face(); gy, gx = np.gradient(H * 60); n = np.stack([-gx, -gy, np.ones_like(H)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); L = np.array([-.55, -.6, .58]); s = np.clip(n @ (L / np.linalg.norm(L)), 0, 1); a = (np.clip(.12 + .88 * s, 0, 1) * 255).astype(np.uint8)
    subprocess.run(['magick', '-size', '%dx%d' % (N, N), '-depth', '8', 'gray:-', sys.argv[1]], input=a.tobytes(), check=True)
