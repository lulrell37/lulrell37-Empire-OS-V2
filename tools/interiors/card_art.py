"""The giant playing card in the Batcave (cave_finds.py bc_card): a jester of our own, drawn like an old court card, the same half twice.
    python3 tools/interiors/card_art.py out.png      1024 x 1434"""
import math, subprocess, sys
INK, RED, GRN, GLD, PUR, BONE = '#1b1512', '#9d1f1c', '#2f6b3c', '#c9962f', '#4a2a63', '#e9dfc6'


def p(d, f='none', s=INK, w=5, **k): return '<path d="%s" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round" %s/>' % (d, f, s, w, ' '.join('%s="%s"' % (a.replace('_', '-'), b) for a, b in k.items()))
def bell(x, y, r=17): return '<circle cx="%s" cy="%s" r="%s" fill="%s" stroke="%s" stroke-width="4"/>' % (x, y, r, GLD, INK) + p('M %s,%s h %s M %s,%s v %s' % (x - r, y + 2, 2 * r, x, y + 2, r - 2), w=3) + '<circle cx="%s" cy="%s" r="3.5" fill="#fff4cf"/>' % (x - r * .4, y - r * .45)


def half():
    o = []
    # shoulders: a motley coat, split down the middle, lozenges on one side and stripes on the other
    o.append('<clipPath id="cl"><path d="M 512,470 C 420,476 330,500 262,560 C 214,602 190,660 178,717 L 512,717 Z"/></clipPath><clipPath id="cr"><path d="M 512,470 C 604,476 694,500 762,560 C 810,602 834,660 846,717 L 512,717 Z"/></clipPath>')
    o.append('<g clip-path="url(#cl)"><rect x="150" y="450" width="370" height="280" fill="%s"/>' % GRN + ''.join(p('M %d,%d l 32,48 l -32,48 l -32,-48 Z' % (160 + 64 * i + 32 * (j % 2), 440 + 48 * j), GLD if (i + j) % 3 else BONE, w=3) for i in range(7) for j in range(6) if (i + j) % 2 == 0) + '</g>')
    o.append('<g clip-path="url(#cr)"><rect x="500" y="450" width="370" height="280" fill="%s"/>' % PUR + ''.join(p('M %d,440 C %d,540 %d,620 %d,730 l 26,0 C %d,620 %d,540 %d,440 Z' % (x, x + 26, x + 44, x + 60, x + 72, x + 52, x + 22), RED, w=3) for x in range(500, 880, 58)) + '</g>')
    o += [p('M 512,470 C 420,476 330,500 262,560 C 214,602 190,660 178,717 M 512,470 C 604,476 694,500 762,560 C 810,602 834,660 846,717 M 512,520 V 717', w=7)] + [bell(512, y, 12) for y in (610, 668)]
    # the ruff: points of linen, each with its fold and a bell
    n = 11
    for k in range(n):
        a = math.radians(-8 + 196 * k / (n - 1)); x, y = 512 + 190 * math.cos(a), 470 + 98 * math.sin(a); b0, b1 = a - .17, a + .17
        o.append(p('M %.0f,%.0f L %.0f,%.0f L %.0f,%.0f Z' % (512 + 96 * math.cos(b0), 452 + 42 * math.sin(b0), x, y, 512 + 96 * math.cos(b1), 452 + 42 * math.sin(b1)), RED if k % 2 else BONE, w=4)); o.append(p('M %.0f,%.0f L %.0f,%.0f' % (512 + 104 * math.cos(a), 454 + 46 * math.sin(a), x, y), w=2)); o.append(bell(round(x), round(y), 11))
    # the cap: three horns, each its own cloth
    o += [p('M 420,262 C 372,170 296,120 206,150 C 160,166 140,214 152,262 C 190,226 250,226 292,266 C 330,300 360,330 404,344 Z', GRN, w=7), p('M 604,262 C 652,170 728,120 818,150 C 864,166 884,214 872,262 C 834,226 774,226 732,266 C 694,300 664,330 620,344 Z', RED, w=7), p('M 410,276 C 420,176 470,120 540,74 C 586,60 620,84 634,120 C 596,112 580,140 588,176 C 596,216 612,240 616,276 Z', PUR, w=7)]
    o += [p('M 392,300 C 350,220 290,176 214,180 M 376,322 C 330,262 280,214 196,204', w=3), p('M 632,300 C 674,220 734,176 810,180 M 648,322 C 694,262 744,214 828,204', w=3), p('M 452,260 C 462,190 500,140 560,104 M 500,262 C 504,200 524,160 566,128', w=3)]
    o += [bell(152, 280, 21), bell(872, 280, 21), bell(646, 138, 21)]
    # the face: long, chalk white, a hooked nose, arched brows, a grin too wide for it
    o.append(p('M 404,300 C 398,360 410,414 446,456 C 470,486 492,502 512,504 C 532,502 554,486 578,456 C 614,414 626,360 620,300 C 580,276 444,276 404,300 Z', '#f3ecdc', w=6))
    o += [p('M 402,304 C 440,276 584,276 622,304 L 626,280 C 584,250 440,250 398,280 Z', GLD, w=5)] + ['<circle cx="%d" cy="%d" r="7" fill="%s" stroke="%s" stroke-width="2.5"/>' % (420 + 30.6 * k, 283 - 14 * math.sin(math.pi * (k + .3) / 6.6), RED if k % 2 else GRN, INK) for k in range(7)]
    for s in (-1, 1):
        X = lambda x: 512 + s * x
        o += [p('M %d,344 C %d,312 %d,306 %d,330' % (X(22), X(44), X(78), X(94)), w=8), p('M %d,358 C %d,342 %d,342 %d,356 C %d,372 %d,372 %d,358 Z' % (X(26), X(42), X(66), X(82), X(66), X(42), X(26)), '#fffaf0', w=4), '<circle cx="%d" cy="357" r="8.5" fill="%s"/><circle cx="%d" cy="354" r="2.6" fill="#fff"/>' % (X(52) + 5, INK, X(52) + 7)]
        o += [p('M %d,374 C %d,384 %d,384 %d,374' % (X(34), X(48), X(62), X(76)), w=2.5), p('M %d,398 C %d,404 %d,416 %d,432' % (X(66), X(80), X(88), X(84)), w=3.5), p('M %d,318 l %d,-12 M %d,314 l %d,-13' % (X(60), 0, X(72), s * 2), w=2), '<ellipse cx="%d" cy="396" rx="15" ry="11" fill="%s" opacity=".55"/>' % (X(74), RED), p('M %d,384 l %d,14 l %d,-14 l %d,-14 Z' % (X(52) - 7, 7, 7, -7), GRN if s < 0 else PUR, w=2)]
    o += [p('M 506,352 C 502,380 488,400 490,410 C 498,420 520,422 532,412 C 534,402 524,398 520,390', '#f3ecdc', w=4.5), p('M 432,420 C 462,448 562,448 592,420 C 584,462 548,482 512,482 C 476,482 440,462 432,420 Z', INK, w=5), p('M 440,426 C 470,449 554,449 584,426 C 578,444 552,454 512,455 C 472,454 446,444 440,426 Z', '#fbf5e4', w=2.5)]
    o += [p('M %d,%d v %d' % (x, 437 + 5 * (1 - abs(x - 512) / 70), 15 - abs(x - 512) * .09), w=2) for x in range(460, 570, 13)] + [p('M 424,412 C 428,418 430,422 438,424 M 600,412 C 596,418 594,422 586,424', RED, RED, 5), p('M 500,492 C 508,496 516,496 524,492', w=2.5)]
    # the stick he holds: his own head on it, small
    o += [p('M 742,717 C 748,660 752,600 756,520', s=INK, w=20), p('M 742,717 C 748,660 752,600 756,520', s=GLD, w=11), p('M 728,452 C 722,488 738,520 757,522 C 778,520 792,488 786,452 Z', '#f3ecdc', w=5), p('M 726,456 C 704,420 686,424 676,446 C 694,444 704,468 728,470 Z', RED, w=4), p('M 788,456 C 810,420 828,424 838,446 C 820,444 810,468 786,470 Z', GRN, w=4), p('M 728,456 C 734,424 744,404 760,392 C 770,414 780,430 786,456 Z', GLD, w=4), bell(676, 452, 9), bell(838, 452, 9), bell(760, 388, 9), p('M 742,472 h 8 M 764,472 h 8 M 740,494 C 750,506 764,506 774,494', w=4)]
    o += [p('M 716,612 C 704,592 716,572 740,570 C 768,566 790,574 792,592 C 796,622 776,640 748,638 C 730,636 722,626 716,612 Z', '#f3ecdc', w=5), p('M 726,590 C 746,584 772,584 790,592 M 724,606 C 746,602 772,602 792,608 M 730,622 C 748,618 770,618 786,624', w=3), p('M 700,640 C 740,622 800,630 822,664 L 800,717 L 690,717 Z', RED, w=6), p('M 696,650 C 740,634 796,640 818,672', s=GLD, w=9)]
    return '<g transform="translate(512 717) scale(.885) translate(-512 -717)">%s</g>' % ''.join(o)


def corner(): return ''.join('<text x="92" y="%d" font-family="DejaVu Serif" font-weight="bold" font-size="66" text-anchor="middle" fill="%s">%s</text>' % (128 + 62 * i, INK, c) for i, c in enumerate('JOKER')) + p('M 92,408 l 22,34 l -22,34 l -22,-34 Z', RED, w=4)


def svg():
    W, H = 1024, 1434; h = half(); turn = lambda s: '<g transform="rotate(180 %d %d)">%s</g>' % (W / 2, H / 2, s)
    wear = ''.join('<ellipse cx="%d" cy="%d" rx="%d" ry="%d" fill="#6b4a22" opacity=".05"/>' % (x, y, a, b) for x, y, a, b in ((200, 220, 260, 190), (820, 1180, 300, 260), (780, 300, 160, 240), (260, 1100, 200, 130), (512, 1400, 520, 60)))
    return '<svg xmlns="http://www.w3.org/2000/svg" width="%d" height="%d" viewBox="0 0 %d %d"><rect width="%d" height="%d" fill="#e6dabd"/><clipPath id="fr"><rect x="168" y="52" width="688" height="1330"/></clipPath><rect x="168" y="52" width="688" height="1330" fill="#efe6cf"/><g clip-path="url(#fr)">%s%s</g><path d="M 168,717 H 856" stroke="%s" stroke-width="9"/><path d="M 168,717 H 856" stroke="%s" stroke-width="3"/><rect x="168" y="52" width="688" height="1330" fill="none" stroke="%s" stroke-width="7"/><rect x="158" y="42" width="708" height="1350" fill="none" stroke="%s" stroke-width="3"/>%s%s%s</svg>' % (W, H, W, H, W, H, h, turn(h).replace('#cl', '#cl').replace('id="c', 'id="x'), INK, GLD, INK, RED, corner(), turn(corner()), wear)


if __name__ == '__main__': subprocess.run(['magick', '-background', 'none', 'svg:-', sys.argv[1]], input=svg().encode(), check=True)
