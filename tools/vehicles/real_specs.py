"""What every part of each source model becomes (real.py). map: source material number (survey.py) -> slot, 'X' = taken off (real marks, plates,
floors), or a list of (rule(x from the middle, u nose 0 .. tail 1, h height), slot) ending in the default slot. L = true length in metres.
Which real car each one is and who modelled it: CARS.md (never here)."""
import numpy as np


F = lambda x, u, h: u < .22      # the front end
R = lambda x, u, h: u > .8       # the rear end


def M(**k):
    """M(paint=[0], clear=[9, 12]) -> {0: 'paint', 9: 'clear', 12: 'clear'}"""
    return {n: s for s, v in k.items() for n in v}


CARS = {
    'kaiser': dict(src='981462d1', name='Kastell RS', maker='Halden', desc='turbocharged sport saloon', L=4.67, paint='#8d9296', family='sports',
                   map={**M(paint=[3], tyre=[18], rim=[0], caliper=[5], gloss=[1, 7], plast=[8], under=[2], lensr=[16], leather=[17], dark=[9, 10, 11], X=[12, 15, 13, 21]),
                        4: [(lambda x, u, h: (u > .85) & (h < .45), 'chrome'), 'gloss'], 6: [(F, 'lens'), 'clear'], 14: 'chrome', 19: [(R, 'tail'), 'head'], 20: [(R, 'lensr'), 'lens']},
                   wheel=dict(rim='twin', rimc='dark', rimr=.77), badge=[('front', .74, .036), ('rear', .98, .036)], plate_r=.80),
    'k3evo': dict(src='8fa21fe9', name='KR Evo', maker='Halden', desc='boxy eighties homologation coupe', L=4.35, paint='#b3121a', family='sports',
                    map={**M(paint=[0], tyre=[10], rim=[6], disc=[23, 24, 22], plast=[1], chrome=[3, 5, 25], clear=[9], lensr=[7], lens=[8, 14, 19], dark=[13], under=[12], head=[15], X=[11, 20, 16, 17, 18, 21]),
                         2: 'lamp_a', 4: [(F, 'head'), 'tail']},
                    wheel=dict(rim='mesh', rimr=.66), badge=[('front', .72, .034), ('rear', .84, .034)], plate_r=.62, cabin=4),
    'neun': dict(src='de1ffd34', name='Neun T', maker='Halden', desc='seventies wide-arch turbo', L=4.29, paint='#101113', family='sports',
                     map={**M(gloss=[0], paint=[3], tyre=[12], rim=[11], under=[8], clear=[10], lens=[9, 2, 7], chrome=[1], lamp_a=[6], lensr=[5], X=[4])},
                     wheel=dict(rim='five', rimc='dark', rimr=.66, dish=.05), badge=[('front', .62, .03)], plate_r=.44, cabin=2),
    'rosso': dict(src='82b38bec', name='Rosso 12', maker='Corsario', desc='wide eighties twelve-cylinder', L=4.49, paint='#b3121a', family='sports',
                  map=M(paint=[0], gloss=[6], rim=[13], tyre=[14], chrome=[7], under=[8], X=[10, 1, 2, 11, 12], clear=[9], tail=[4, 3], lamp_a=[5]),
                  wheel=dict(rim='star', rimr=.68), badge=[('front', .55, .032), ('rear', .8, .032)], plate_r=.42, cabin=2),
    'tempesta': dict(src='d76b9488', name='Tempesta', maker='Corsario', desc='hybrid wedge supercar', L=4.87, paint='#e8b500', family='sports',
                     map=M(tyre=[17], paint=[11], rimd=[10], gloss=[2, 6], plast=[3], disc=[16], tail=[8], clear=[4], caliper=[19], lens=[7], X=[12, 18, 1, 0], under=[14, 15], head=[5], chrome=[13, 9]),
                     wheel=dict(rim='turbine', rimc='dark', rimr=.77), badge=[('front', .55, .03)], plate_r=.62, cabin=2),
    'pepper': dict(src='9482f251', name='Pepper R', maker='Kitsune', desc='all-wheel-drive hot hatch', L=4.37, paint='#c81a22', family='hatch',
                   map={**M(gloss=[0], tyre=[16], paint=[2], plast=[1], tail=[4, 7], disc=[18, 17], lens=[13], clear=[3], chrome=[21], lensr=[6, 20], head=[5, 12], under=[11], caliper=[24], X=[19, 22, 23, 15]),
                        9: [(lambda x, u, h: (u < .1) & (x < .5) & (h > .4), 'X'), (F, 'head'), 'chrome'], 10: [(F, 'head'), 'X'], 8: 'tail', 14: 'tail'},
                   wheel=dict(rim='five', rimc='dark', rimr=.76), badge=[('front', .73, .036), ('rear', .92, .036)], plate_r=.82, cabin=4),
    'mirage': dict(src='d51fcd44', name='Shimmer', maker='Kitsune', desc='little open two-seater', L=3.95, paint='#123a78', family='convertible',
                  map={**M(paint=[0], dark=[1], tyre=[10], rim=[9], under=[6, 11], X=[]), 3: 'chrome', 2: [(F, 'lens'), 'lensr'], 7: 'lens', 4: 'clear', 5: 'clear', 8: 'head'},
                  wheel=dict(rim='mesh', rimr=.7), badge=[('front', .55, .03), ('rear', .7, .03)], plate_r=.46),
    'raijin': dict(src='ff8fb225', name='Raijin', maker='Kitsune', desc='nineties twin-turbo legend', L=4.60, paint='#43216b', family='sports',
                    map={**M(paint=[1], rim=[11], tyre=[9], under=[3], gloss=[2], clear=[6], lens=[0], tail=[8], X=[14, 12, 13, 7]),
                         4: [(F, 'head'), 'chrome'], 5: 'gloss', 10: 'lamp_a'},
                    wheel=dict(rim='six', rimc='dark', rimr=.74), badge=[('front', .7, .034), ('rear', .86, .03)], plate_r=.62, cabin=4),
    'sovereign': dict(src='1f614e80', name='Regalia', maker='Regent', desc='ultra-luxury saloon', L=5.55, paint='#16181d', family='luxury',
                      map=M(paint=[10], chrome=[5, 4], dark=[3], rim=[1], plast=[6], paint3=[7], head=[9, 14, 11], tail=[21, 20], tyre=[2], gloss=[12], X=[17], disc=[0], lens=[8, 16, 15], clear=[13], lensr=[18, 19]),
                      accent=(.42, .43, .45), wheel=dict(rim='star', rimr=.77), badge=[('rear', .95, .036)], plate_r=.74, cabin=4),
    'metro': dict(src='35a1d4c5', name='Midtowner', maker='Brawn', desc='plain full-size saloon', L=5.09, paint='#1a2c4a', family='fullsize',
                   map={**M(paint=[8], tyre=[9], rim=[10], chrome=[2], gloss=[21], under=[22], plast=[1], lens=[5, 23], clear=[24], lensr=[15, 6, 0, 7, 16], head=[14, 13], lamp_a=[12, 11], tail=[3, 4], X=[25, 17, 18, 19]), 20: 'chrome'},
                   wheel=dict(rim='five', rimr=.66), badge=[('front', .7, .036), ('rear', .92, .036)], plate_r=.78, cabin=4),
    'montclair': dict(src='77070028', name='Monterro SS', maker='Brawn', desc='eighties personal coupe', L=5.09, paint='#0c0d10', family='lowrider',
                  nose=-1, map=M(tyre=[9], paint=[7], lensr=[8], clear=[4], plast=[1], rim=[10], lens=[3], X=[0, 2, 6], mesh=[5]),
                  wheel=dict(rim='wire', rimc='chrome', rimr=.62), badge=[('front', .72, .034), ('rear', .8, .034)], plate_r=.86, cabin=4),
    'mainstay': dict(src='30705ef9', square=0, nose=-1, name='Mainstay', maker='Brawn', desc='square eighties saloon', L=4.90, paint='#6d5842', family='compact',
                   map={**M(chrome=[3], paint=[0], plast=[2], leather=[11], dark=[1, 13], clear=[4], head=[5], X=[9], tail=[7, 6], lamp_a=[8], lens=[10]),
                        12: [(lambda x, u, h: ((u < .33) | (u > .66)) & (h < .72) & (x > .5), 'tyre'), 'plast']},
                   wheel=dict(rim='steel', rimr=.62), badge=[('front', .72, .03)]),
    'pico': dict(src='b9604dd7', name='Pico', maker='Kitsune', desc='nineties three-door hatch', L=4.18, paint='#7fae1c', family='hatch',
                    map={**M(plast=[0], rim=[1], paint=[2], tyre=[6], chrome=[5], lensr=[4]), 3: [(lambda x, u, h: (u < .2) & (h < .75), 'lens'), 'clear']},
                    wheel=dict(rim='five', rimr=.66), badge=[('front', .66, .03), ('rear', .82, .03)], plate_r=.72, cabin=4),
    'k3s': dict(src='762b90ef', name='KR S', maker='Halden', desc='nineties sport coupe', L=4.43, paint='#e8b500', family='coupe',
                    map=M(rim=[6, 11], gloss=[8], paint=[0], tyre=[13], disc=[12], under=[1], chrome=[2, 7], tail=[9], lens=[3], X=[4, 10], head=[5], clear=[14]),
                    wheel=dict(rim='twin', rimr=.7), badge=[('front', .72, .034), ('rear', .88, .034)], plate_r=.72, cabin=4),
    'mako': dict(src='2b509d1b', name='Thresher', maker='Brawn', desc='front-engined American sports car', L=4.49, paint='#b3121a', family='sports',
                  map=M(paint=[29], tyre=[4], gloss=[6, 27, 9, 30, 32], plast=[7, 10, 8], rim=[0], caliper=[5], head=[15, 18], mesh=[13], chrome=[26, 11, 14, 1], disc=[3], dark=[28], lensr=[17, 23, 19, 22], lens=[21, 20, 25, 16], clear=[24], under=[31], X=[2, 12, 33]),
                  wheel=dict(rim='six', rimc='dark', rimr=.75), badge=[('front', .66, .034), ('rear', .84, .034)], plate_r=.62),
    'hachi': dict(src='80854ba3', name='Hachi Coupe', maker='Kitsune', desc='eighties drift coupe', L=4.20, paint='#eceae2', family='coupe',
                  map=M(tyre=[24], dark=[6, 7, 5, 8, 4], gloss=[15], rim=[25], paint=[2], caliper=[22], plast=[3], disc=[23], paint3=[18], head=[0], clear=[19], lamp_a=[11], lens=[1, 12], lensr=[13, 14], X=[9, 20, 21, 16, 10], chrome=[17]),
                  accent=(.012, .012, .014), wheel=dict(rim='five', rimc='gold', rimr=.68, dish=.05), badge=[('front', .6, .028), ('rear', .74, .028)], plate_r=.5),
    'senator': dict(src='119c5e10', nose=1, name='Chancellor E', maker='Halden', desc='executive saloon', L=4.88, paint='#101113', family='luxury',
                   map={**M(paint=[9], leather=[8, 6], rim=[12], plast=[3, 1], under=[14], dark=[7, 15], tyre=[13], disc=[0], lensr=[], X=[]), 4: 'chrome', 5: [(F, 'head'), (R, 'tail'), 'chrome'], 10: [(F, 'lens'), 'lensr'],
                        2: [(lambda x, u, h: (u < .2) & (h < .9), 'lens'), 'clear'], 11: [(F, 'lens'), 'lensr']},
                   wheel=dict(rim='multi', rimr=.73), badge=[('rear', .95, .036)], plate_r=.8),
    'civitas': dict(src='ff844e29', nose=1, name='Civitas', maker='Kitsune', desc='family saloon', L=4.63, paint='#2c4c6e', family='compact',
                    map={3: [(lambda x, u, h: ((abs(u - .19) < .1) | (abs(u - .78) < .1)) & (h < .68) & (x > .5), 'tyre'), 'plast'],
                         **M(rim=[7], paint=[2], X=[11, 15, 5], disc=[6], lens=[0], lensr=[18], tail=[17, 9], lamp_a=[4], gloss=[12], head=[14, 16], clear=[8], under=[13]), 10: [(F, 'gloss'), 'chrome'], 1: [(F, 'gloss'), 'chrome']},
                    wheel=dict(rim='turbine', rimr=.72), badge=[('front', .74, .034), ('rear', .95, .034)], plate_r=.86, cabin=4),
    'consul': dict(src='4b8ca4f0', nose=-1, name='Magnate', maker='Regent', desc='long, low nineties saloon', L=5.12, paint='#1f3a2c', family='luxury',
                   map={**M(under=[0], chrome=[1], paint=[3], X=[4], plast=[5], clear=[6], rim=[7], tyre=[8]), 2: [(lambda x, u, h: (u < .1) & (h > .5), 'lens'), (lambda x, u, h: (u < .1) & (h < .4), 'lens'), (lambda x, u, h: u < .5, 'lamp_a'), 'lensr']},
                   wheel=dict(rim='multi', rimr=.7), badge=[('front', .8, .03), ('rear', .802, .03)], plate_r=.72, cabin=4),
    'summit': dict(src='d0820434', nose=-1, name='Pinnacle', maker='Stonecrest', desc='tall luxury SUV', L=4.88, paint='#101113', family='suv',
                   map={**M(tyre=[18], paint=[11, 6], gloss=[17, 21, 1, 2], rim=[5], disc=[3], caliper=[4], mesh=[7], chrome=[20], clear=[22], plast=[13, 14, 0], X=[8, 16, 12, 23, 19, 15]),
                        9: [(F, 'head'), 'tail'], 10: [(F, 'lens'), 'lensr']},
                   wheel=dict(rim='six', rimc='dark', rimr=.74), plate_r=.86, cabin=4),
    'vireo': dict(src='72f36689', name='Vireo', maker='Kitsune', desc='plain nineties saloon', L=4.23, paint='#9aa0a6', family='compact',
                   map={**M(paint=[0], plast=[1, 3], rim=[15, 5, 18], chrome=[2, 4], tyre=[14], dark=[19], under=[13], clear=[7], disc=[17], X=[8, 16, 6], head=[12], lamp_a=[11]), 9: [(F, 'lens'), 'lensr'], 10: [(F, 'head'), 'tail']},
                   wheel=dict(rim='steel', rimr=.64), badge=[('rear', .85, .03)], plate_r=.75),
    'brougham': dict(src='e0bbaf92', name='Eldora Brougham', maker='Regent', desc='long chrome-trimmed eighties saloon', L=5.62, paint='#4e1218', family='lowrider',
                      map={**M(chrome=[3, 28], leather=[4], paint=[18], tyre=[27], under=[25], wood=[11], plast=[12], X=[9, 19, 17, 5, 6, 7, 8, 15, 2, 22, 0], clear=[21], lamp_a=[13, 26], white=[24], lensr=[16], head=[23], dark=[10, 14], tail=[20]), 1: [(F, 'lens'), 'lensr']},
                      wheel=dict(rim='wire', rimc='chrome', whitewall=True, rimr=.62), badge=[('rear', .85, .034)], plate_r=.62, tris=140000),
    'homestead66': dict(src='0a2ae2ee', name='Homestead 66', maker='Stonecrest', desc='sixties step-side pickup', L=5.0, paint='#8fc3ae', family='pickup',
                map={**M(tyre=[12], clear=[0], X=[1, 2, 3, 4, 5, 6, 7, 9, 10, 11]),
                     8: 'paint'}, nose=1, cabin=2, kind='pickup', pods=[(-.01, 1.03, -2.51, -2.23, .38, .594, 'chrome'), (-.01, .21, -2.51, -2.45, .48, .71, 'chrome'), (-.01, .94, 2.215, 2.51, .405, .63, 'chrome'), (-.01, .215, 2.45, 2.5, .54, .77, 'chrome'), (.83, .915, 2.05, 2.145, .775, .858, 'lensr'), (.868, .982, 2.08, 2.2, .63, .744, 'lensr')],
                wheel=dict(rim='steel', whitewall=True, rimr=.6), plate_r=.63),
    'vandal': dict(src='c91bea8c', nose=1, name='Vandal SC', maker='Brawn', desc='supercharged wide-body modern muscle', L=5.02, paint='#d8451b', family='muscle',
                   map={**M(paint=[3], gloss=[9], rim=[2, 1], disc=[0], clear=[4], lens=[8], lensr=[7]), 6: [(lambda x, u, h: u > .93, 'tail'), 'gloss'],
                        5: [(lambda x, u, h: ((abs(u - .2) < .1) | (abs(u - .79) < .1)) & (h < .78) & (x > .5), 'tyre'), 'plast']},
                   wheel=dict(rim='star', rimc='dark', rimr=.74), badge=[('front', .74, .036), ('rear', .8, .036)], plate_r=.5, cabin=4),
    'marauder': dict(src='915d29c2', name='Ravager 427', maker='Brawn', desc='big-block muscle coupe', L=4.87, paint='#0d2f63', family='muscle',
                     map=M(paint=[13], chrome=[0, 8], rim=[7, 6], tyre=[5], gloss=[2], mesh=[19], lensr=[15], plast=[1, 12], paint3=[14], lens=[16, 18], lamp_a=[4], clear=[11], head=[9], under=[17], tail=[10], X=[3]),
                     accent=(.012, .012, .013), wheel=dict(rim='deep', rimr=.66, dish=.05), badge=[('front', .72, .036)], plate_r=.45, cabin=4),
    # his own first car (owner, 2026-12-27: "remake mine to look like ..."; which one: CARS.md). Never sold and never in the traffic
    'supercar': dict(src='ac20678e', name='Supercar', maker='Halcyon', desc='mid-engined twin-turbo supercar', L=4.54, paint='#1c2233', family='sports', show_only=True, tris=170000,
                 map={**M(paint=[2], gloss=[0], plast=[5], clear=[1], chrome=[14], mesh=[12], head=[4], tail=[8], lensr=[9], lamp_a=[13], tyre=[18, 27, 40, 49, 19, 28, 41, 50], rim=[17, 26, 35, 44], disc=[22, 31, 36, 45],
                          X=[7, 10, 15, 16, 11, 20, 21, 23, 24, 25, 29, 30, 32, 33, 34, 37, 38, 39, 42, 43, 46, 47, 48, 51, 52]), 3: [(F, 'lens'), 'lensr'],
                      6: [(lambda x, u, h: ((x < .2) & (u > .9) & (h > .74) & (h < .79)) | ((x < .1) & (u < .1)) | (x > .94) | ((x < .23) & (u > .9) & (h < .66)), 'X'), 'chrome']},
                 wheel=dict(rim='ten', rimc='dark', rimr=.79, flush=1), badge=[('front', .56, .026)], plate_r=.585, round=['paint', 'gloss'], cabin=2),
    'vento': dict(src='ff0eb224', name='Ventara', maker='Corsario', desc='ten-cylinder mid-engined coupe', L=4.35, paint='#e9e8e3', family='sports',
                     map=M(paint=[0], disc=[29], gloss=[3, 1, 10, 26], rim=[28], chrome=[12, 22, 2], tyre=[27], caliper=[30], clear=[5, 7], lensr=[8], plast=[6, 4], dark=[25, 21], lens=[9, 14], X=[20, 15], tail=[16, 17], mesh=[24, 19, 18], under=[23], head=[11, 13]),
                     wheel=dict(rim='twin', rimc='dark', rimr=.76), badge=[('front', .545, .048)], plate_r=.52, cabin=2),
    'ronin': dict(src='1a950b81', nose=1, name='Ronin GT-X', maker='Kitsune', desc='seventies fastback coupe', L=4.46, paint='#e9e8e3', family='coupe',
                    map={**M(paint=[4], plast=[5], chrome=[6, 8, 12, 13, 16], tyre=[2], rim=[0], rimd=[1], disc=[3], X=[7, 15, 18], clear=[17], under=[9, 14]), 10: [(F, 'lens'), 'lensr'], 11: [(F, 'head'), 'tail']},
                    wheel=dict(rim='mesh', rimc='dark', rimr=.68, dish=.06), badge=[('front', .7, .03)], plate_r=.45, cabin=4),
    'eldora': dict(src='8e212317', name='Eldora 59', maker='Regent', desc='finned fifties convertible', L=5.72, paint='#e77f9d', family='convertible',
                   map={**M(tyre=[33, 6, 0], rim=[37, 3, 9, 34, 2, 8, 36, 1, 7], disc=[35, 4, 10], caliper=[32, 5, 11], paint=[16], chrome=[15, 22], plast=[12], leather=[14], clear=[29], lens=[17])},
                   wheel=dict(rim='wire', rimc='chrome', whitewall=True, rimr=.6), badge=[('front', .86, .05)], plate_r=.5),
    'skyliner': dict(src='2c60afeb', name='Nightliner', maker='Halcyon', desc='early-fifties open cruiser', L=5.2, paint='#7fb7c4', family='convertible',
                   map={**M(chrome=[1], tyre=[10], leather=[3], clear=[2], paint=[0], lensr=[7], dark=[6, 5], white=[9], X=[8, 11, 4])},
                   wheel=dict(rim='wire', rimc='chrome', whitewall=True, rimr=.6), badge=[('front', .8, .04)], plate_r=.45),
    # ---- the second lot (2026-12-27): the kinds that were still missing
    'zenith': dict(src='0646cd41', name='Zenith', maker='Corsario', desc='twin-turbo hypercar', L=4.29, paint='#0f3f8f', family='sports',
                   
                   map={0: [(lambda x, u, h: ((abs(u - .213) < .1) | (abs(u - .835) < .1)) & (h < .74) & (x > .55), 'tyre'), 'gloss'], **M(gloss=[4, 9, 22], paint=[5, 3, 15, 20, 18], lensr=[19], tail=[1], paint3=[6, 17], chrome=[13], lens=[2], clear=[10], plast=[8], disc=[11], X=[12, 14, 21, 7, 16])},
                   accent=(.02, .02, .022), wheel=dict(rim='five', rimc='dark', rimr=.78), badge=[('front', .6, .03)], plate_r=.5, cabin=2),
    'fiamma': dict(src='f94a48ce', square=5, name='Fiamma', maker='Corsario', desc='hybrid V12 flagship', L=4.70, paint='#b3121a', family='sports',
                   map=M(paint=[5], tyre=[0], rim=[1], gloss=[3, 11], clear=[6], lensr=[8], lens=[9, 15], head=[7, 13, 14], disc=[2], tail=[10], mesh=[4], dark=[12]),
                   wheel=dict(rim='star', rimc='dark', rimr=.77), badge=[('front', .55, .03)], plate_r=.45, cabin=2),
    'serrano': dict(src='c4aa1cf6', name='Serrano GT', maker='Corsario', desc='front-engined grand tourer', L=4.93, paint='#6b1016', family='coupe',
                    map={**M(gloss=[12], disc=[2], rim=[3], paint=[11], caliper=[9, 10], head=[8], tyre=[6], plast=[13], lens=[15, 16], clear=[17], lensr=[14], lamp_a=[5], X=[7, 4]),
                         0: [(lambda x, u, h: (u < .06) & (x < .12), 'X'), 'chrome'], 1: 'chrome'},
                    wheel=dict(rim='twin', rimc='dark', rimr=.77), badge=[('front', .52, .05), ('rear', .9, .03)], plate_r=.55, cabin=4),
    'ion': dict(src='c0a86cac', name='Iona', maker='Volta', desc='electric crossover', L=4.75, paint='#dfe3e6', family='electric',
                map={**M(tyre=[17], rim=[16], dark=[7, 11], paint=[14], tail=[4], plast=[9, 15], gloss=[5], caliper=[18, 2], disc=[3], clear=[6], chrome=[12, 0, 1], lens=[13]),
                     10: [(lambda x, u, h: (u < .15) & (x < .1), 'X'), 'chrome'], 8: [(R, 'lensr'), 'lens']},
                wheel=dict(rim='turbine', rimc='dark', rimr=.76), badge=[('front', .72, .034), ('rear', 1.0, .034)], plate_r=.82, cabin=4),
    'homestead': dict(src='fffd6f07', name='Homestead', maker='Stonecrest', desc='off-road crew-cab pickup', L=5.36, paint='#1d4f8c', family='pickup',
                      map={**M(tyre=[17], head=[12, 13], rim=[18], plast=[7, 5, 3, 1, 2], paint=[0], mesh=[15], clear=[4], chrome=[16, 11], gloss=[9], lens=[8], lamp_a=[14]),
                           6: [(R, 'tail'), 'dark'], 10: [(R, 'lensr'), 'lens']},
                      wheel=dict(rim='six', rimc='dark', rimr=.56, kind='offroad'), badge=[('front', 1.05, .05), ('rear', 1.0, .045)], plate_r=.62, cabin=4),
    'bastion': dict(src='5773ec04', name='Bastion', maker='Regent', desc='old-school long-wheelbase off-roader', L=4.62, paint='#3d4a38', family='offroad', spare=True,
                    map={**M(plast=[7, 2, 12, 17], paint=[4, 8], gloss=[3], chrome=[5, 0, 18], X=[22, 21], dark=[14, 13], head=[20, 11], leather=[15], tyre=[10], clear=[1], lamp_a=[9], mesh=[19], tail=[16]),
                         6: [(R, 'lensr'), 'lens']},
                    wheel=dict(rim='steel', rimr=.6, kind='offroad'), badge=[('front', 1.0, .04)], plate_r=.75),
    'nomad': dict(src='531f1205', name='Packrat', maker='Stonecrest', desc='short two-door trail rig', L=4.22, paint='#d9541e', family='offroad', spare=True,
                  map=M(tyre=[10], disc=[1], plast=[11, 13], rimd=[3], paint=[12], mesh=[7], dark=[15, 18], X=[19, 16, 8], gloss=[6], chrome=[17], head=[0], lens=[4], lamp_a=[9], tail=[5], lensr=[2], clear=[14]),
                  wheel=dict(rim='five', rimc='dark', rimr=.58, kind='offroad'), badge=[('front', 1.02, .034)], plate_r=.62, cabin=4),
    'granite': dict(src='1038fbd5', name='Basalt', maker='Halden', desc='sloping-roof luxury SUV', L=4.90, paint='#e6e6e4', family='suv',
                    map={**M(plast=[1], lamp_a=[14], paint=[7], rim=[11, 4], lensr=[6], tyre=[3], lens=[0], dark=[10], clear=[8], chrome=[9], disc=[12], X=[5, 13]),
                         2: [(lambda x, u, h: ((u < .07) & (x < .13) & (h > .55)) | ((u > .93) & (x < .09)), 'X'), 'chrome']},
                    wheel=dict(rim='twin', rimr=.72), badge=[('front', .74, .075), ('rear', 1.02, .04)], plate_r=.72, cabin=4),
    'aurel': dict(src='8a045bc6', name='Aurel', maker='Halden', desc='five-door executive fastback', L=4.97, paint='#20242b', family='fullsize',
                  map={**M(plast=[18], paint=[17], rimd=[56], rim=[40], tyre=[33], disc=[57], caliper=[58], gloss=[22, 21, 23, 26], tail=[32, 16, 15, 14, 43, *range(44, 56)], head=[27, 31, 29, 30, *range(1, 13)], dark=[39, 34, 36, 38, 37], screen=[41, 35],
                           lensr=[13], clear=[20], leather=[42], lens=[25], chrome=[59, 0], lamp_a=[28], X=[24]),
                       19: [(lambda x, u, h: ((u < .08) | (u > .92)) & (x < .24) & (h > .5), 'X'), 'chrome']},
                  wheel=dict(rim='multi', rimr=.77), badge=[('front', .68, .04), ('rear', .92, .036)], plate_r=.72),
    'seraph': dict(src='505241c8', name='Empyrean 300', maker='Halden', desc='fifties gullwing coupe', L=4.52, paint='#b9bcc0', family='classic',
                   map={**M(paint=[11], rim=[12], under=[9, 0], tyre=[13], clear=[5], lensr=[7], lens=[1], lamp_a=[4, 6], chrome=[8], X=[2, 3]),
                        10: [(lambda x, u, h: (u < .08) & (x < .13) & (h > .4), 'X'), 'chrome']},
                   wheel=dict(rim='steel', rimr=.66), badge=[('front', .52, .06)], plate_r=.45, cabin=2),
    'sixtythree': dict(src='a0330ed5', name='Eldora 63', maker='Brawn', desc='early-sixties hardtop lowrider', L=5.35, paint='#6d1220', family='lowrider', crop=lambda c: c[:, 1] < 500,
                       map={**M(chrome=[2, 1], paint=[0], paint3=[3], clear=[18, 17, 16], tyre=[19], dark=[10, 12, 13], under=[5, 7, 8, 4, 9, 15], leather=[6, 11], lensr=[25], lens=[23], lamp_a=[24], X=[14, 20, 21, 22, 26, 27])},
                       accent=(.8, .79, .75), wheel=dict(rim='wire', rimc='chrome', rimr=.62, whitewall=True), badge=[], plate_r=.45),
    'courier': dict(src='554a6a4d', name='Parcelo', maker='Kitsune', desc='small panel van, cab and delivery', L=4.73, paint='#f0f0ee', family='van',
                    map=M(plast=[5, 20], paint=[1, 2, 10, 9, 3, 13], dark=[4], rim=[18], lens=[8], chrome=[7], clear=[6, 12, 11, 14], tyre=[19], head=[16], under=[0, 15], X=[17]),
                    wheel=dict(rim='steel', rimr=.6), badge=[('front', .86, .045), ('rear', 1.0, .04)], plate_r=.72),
    'hauler': dict(src='152f6280', name='Hauler', maker='Stonecrest', desc='high-roof work van', L=5.91, paint='#f0f0ee', family='van',
                   map=M(paint=[4], plast=[2, 9, 6, 20], rim=[17], tail=[16, 10], chrome=[11, 26], lens=[22, 12], head=[14, 18], tyre=[15], lensr=[5, 8], dark=[7, 25], X=[19], mesh=[1], clear=[13, 27, 21, 24, 23], lamp_a=[0, 3]),
                   wheel=dict(rim='steel', rimr=.58), badge=[('front', 1.0, .06)], plate_r=.7),
    'altis': dict(src='4e261bd2', name='Altessa', maker='Kitsune', desc='everyday family saloon', L=4.62, paint='#7c8288', family='compact',
                  map={**M(plast=[3], paint=[2], tyre=[4], tail=[6], X=[1]), 5: 'chrome', 0: [(F, 'head'), 'chrome'],
                       7: [(lambda x, u, h: (u < .24) & (h < .95), 'lens'), 'clear']},
                  wheel=dict(rim='five', rimr=.66), badge=[('front', .78, .036), ('rear', .99, .058)], plate_r=.86),
}


# ---- what makes each one ours (owner: "change name and few things like gta does"): every real letter and mark wiped off (face, x0, x1, z0, z1,
# measured with out/faces.py) and our own grille laid over the real maker's (half width, bottom, top, bars, how many)
f_, r_ = 'front', 'rear'
def G(w, z0, z1, bars='h', n=4, low=1., frame='chrome', bar=None, **k): return dict(w=w, z0=z0, z1=z1, bars=bars, n=n, low=low, frame=frame, bar=bar, **k)
OURS = {
    'kaiser': dict(grille=[G(.43, .515, .675, 'h', 5, .92, 'gloss', 'chrome')]),
    'k3evo': dict(wipe=[(r_, -.67, -.48, .72, .81), (f_, .2, .32, .57, .66)], grille=[G(.165, .505, .715, 'h', 5)]),
    'neun': dict(grille=[G(.24, .225, .345, 'h', 3, 1, 'gloss')]),
    'rosso': dict(grille=[G(.47, .53, .69, 'd', 9, 1, 'gloss', face='rear')]),
    'tempesta': dict(wipe=[(r_, -.16, .16, .755, .82), (f_, -.16, .16, .3, .38)]),
    'pepper': dict(wipe=[(r_, .2, .5, .85, .96), (r_, -.5, -.25, .85, .96), (r_, -.07, .07, .86, .98), (f_, -.11, .11, .48, .72)], grille=[G(.48, .49, .72, 'h', 3, .72)]),
    'mirage': dict(grille=[G(.34, .27, .375, 'd', 7, .75, 'gloss')]),
    'raijin': dict(wipe=[(f_, -.08, .08, .56, .67), (r_, -.29, -.18, .75, .83)], grille=[G(.29, .57, .66, 'h', 2, 1, 'gloss'), G(.3, .295, .455, 'd', 8, 1, 'gloss')]),
    'sovereign': dict(wipe=[(f_, -.07, .07, .925, 1.0), (r_, -.06, .06, .9, 1.06)], grille=[G(.37, .575, .885, 'h', 11)]),
    'metro': dict(grille=[G(.415, .585, .675, 'v', 11)]),
    'montclair': dict(grille=[G(.39, .41, .64, 'v', 15, .86)]),
    'mainstay': dict(grille=[G(.43, .585, .775, 'v', 17), G(.18, .5, .67, '', face='rear')]),
    'pico': dict(wipe=[(f_, -.07, .07, .61, .68), (r_, -.07, .07, .88, .97), (r_, -.58, -.34, .64, .73), ('side', .45, 1.06, .3, .52)]),
    'k3s': dict(grille=[G(.27, .475, .635, 'h', 5, 1, 'gloss', 'chrome')]),
    'mako': dict(wipe=[(r_, -.18, .18, .66, .73)], grille=[G(.58, .3, .465, 'h', 3, .97, 'gloss', 'chrome')]),
    'hachi': dict(wipe=[(r_, -.06, .06, .84, .9)]),
    'senator': dict(wipe=[(r_, -.08, .08, .885, 1.02), (f_, -.14, .14, .52, .75), (f_, -.05, .05, .79, .84)], grille=[G(.47, .47, .775, 'v', 15, .7)]),
    'civitas': dict(plate_r=.77, wipe=[(f_, -.3, .3, .5, .72)]),
    'consul': dict(wipe=[(r_, -.48, -.33, .68, .74), (r_, .33, .48, .68, .74)], grille=[G(.385, .525, .69, 'h', 4, .97)]),
    'summit': dict(badge=[('front', 1.06, .04), ('rear', 1.1, .04)]),
    'vireo': dict(wipe=[(r_, .18, .55, .87, .96), (r_, -.55, -.18, .87, .96), (r_, -.42, -.28, .69, .77), (f_, -.06, .12, .56, .67)], grille=[G(.25, .565, .67, 'h', 2, .8)]),
    'brougham': dict(wipe=[(f_, -.08, .08, .915, 1.02), (r_, -.08, .08, .79, .9)], grille=[G(.47, .5, .825, 'v', 21)]),
    'homestead66': dict(wipe=[(f_, -.62, .62, .82, 1.0)], grille=[G(.55, .67, .815, 'h', 3)]),
    'marauder': dict(wipe=[('side', -1.06, -.87, .56, .73), (f_, .05, .5, .49, .67), (f_, -.22, .22, .73, .8), (r_, -.68, -.38, .81, .89), (r_, -.14, .14, .67, .76), (r_, -.97, -.85, .76, .92), (r_, .85, .97, .76, .92)], grille=[G(.475, .5, .665, 'h', 3)]),
    'vento': dict(plate_out=.013, wipe=[(r_, -.16, .16, .73, .82), (r_, -.14, .14, .45, .59), (f_, -.05, .05, .51, .58)]),
    'ronin': dict(wipe=[(r_, -.3, .3, .6, .73)], grille=[G(.38, .515, .665, 'h', 3)]),
    'zenith': dict(wipe=[('side', .72, 1.14, .46, .625), (f_, -.13, .13, .69, .73), (r_, -.16, .16, .5, .69)], grille=[G(.17, .505, .665, 'h', 4, .9, 'gloss', face='rear')]),
    'serrano': dict(wipe=[(r_, -.18, .18, .885, .96)], grille=[G(.5, .285, .545, 'h', 5, .8)]),
    'ion': dict(shade=True, wipe=[(r_, -.07, .07, .99, 1.12)]),
    'homestead': dict(grille=[G(.5, .83, 1.055, 'h', 3, 1, 'gloss', 'chrome')]),
    'nomad': dict(grille=[G(.355, .8, 1.125, 'h', 5, 1, 'gloss', 'chrome')]),
    'granite': dict(wipe=[(f_, -.14, .14, .69, .97)], grille=[G(.48, .685, .955, 'h', 5, .8)]),
    'aurel': dict(wipe=[(f_, -.16, .16, .54, .72), (f_, -.27, .3, .4, .58), (r_, .38, .52, .64, .75), (r_, -.64, -.22, .56, .82), (r_, -.1, .1, .84, .95)], grille=[G(.56, .36, .685, 'h', 7, .78)]),
    'seraph': dict(wipe=[(r_, -.18, .18, .61, .74)], grille=[G(.43, .37, .55, 'h', 4, .82)]),
    'sixtythree': dict(grille=[G(.5, .575, .8, 'h', 7)]),
    'courier': dict(wipe=[(f_, -.1, .1, .85, 1.03), (r_, .3, .82, .9, 1.3), (r_, -.82, -.3, .9, 1.3), (r_, -.14, .14, 1.12, 1.45)], grille=[G(.42, .865, 1.03, 'h', 3, .55)]),
    'hauler': dict(wipe=[(f_, -.13, .13, .73, .99)], grille=[G(.55, .735, .975, 'h', 4, .78, 'gloss', 'chrome')]),
    'altis': dict(wipe=[(r_, .28, .62, .94, 1.04), (r_, -.07, .07, .93, 1.05), (f_, -.1, .1, .49, .67), (f_, -.2, .22, .29, .48)], grille=[G(.4, .48, .725, 'h', 5, .7)]),
}
for k_, v_ in OURS.items(): CARS[k_].update(v_)


# ---- pieces of our own on top of a car
def _bar(M, sk, C, H, s):                                              # a patrol car: light bar, spot lamp, push bar
    z = sk.hit('top', 0, .12)[0].z
    P = [C.rbox('barbase', (1.16, .27, .045), (0, .12, z + .035), M['plast'], bev=.012)]
    for sx, m in ((-1, 'red'), (1, 'blue')):
        P.append(C.softbox('bar', (.47, .25, .095), radius=.035, step=.025, mat=M[m], loc=(sx * .315, .12, z + .1)))
        P.append(C.rbox('barfoot', (.05, .16, .06), (sx * .5, .12, sk.hit('top', sx * .5, .12)[0].z + .02), M['plast'], bev=.008))
    P.append(C.softbox('barmid', (.15, .24, .085), radius=.03, step=.025, mat=M['lens'], loc=(0, .12, z + .095)))
    y = min(q[0].y for q in (sk.hit('front', x, h) for x in (0, .3) for h in (.3, .42, .5, .65)) if q) - .07
    for sx in (-.36, .36):
        P.append(C.tube('push', [(sx, y + .12, .27), (sx, y, .34), (sx, y, .72), (sx * .97, y + .05, .77)], radius=.021, mat=M['plast'], res=6))
        P.append(C.rbox('pushpad', (.045, .03, .3), (sx, y - .022, .52), M['under'], bev=.01))
    for h in (.4, .66): P.append(C.poly_tube('pushrail', [(-.36, y, h), (.36, y, h)], .019, M['plast'], closed=False))
    return P


def _cab(M, sk, C, H, s):                                              # a cab: roof sign and a chequered band down the doors
    z = sk.hit('top', 0, .1)[0].z
    P = [C.softbox('sign', (.62, .2, .17), radius=.05, step=.025, mat=M['taxisign'], loc=(0, .1, z + .13)),
         C.rbox('signbase', (.68, .24, .035), (0, .1, z + .035), M['plast'], bev=.01)]
    for k in range(26):
        y = -.9 + k * .072
        for row in (0, 1):
            if (k + row) % 2: continue
            q = sk.hit('side', y + .036, .73 + row * .036)
            if q:
                for sx in (-1, 1): P.append(C.rbox('check', (.004, .072, .036), (sx * (q[0].x + .002), y + .036, .73 + row * .036), M['gloss'], bev=0))
    return P


def _bullets(M, sk, C, H, s):                                          # the finned one's twin tail lamps
    from mathutils import Matrix
    P = []
    for sx in (-1, 1):
        for dx in (-.044, .044):
            x = sx * .787 + dx; q = [sk.hit('rear', x + a, 1.0 + b) for a, b in ((.03, 0), (-.03, 0), (0, .03), (0, -.03))]
            y = max(h[0].y for h in q if h)
            P.append(H.turn(C.lathe('bullet', [(.0, .075), (.012, .066), (.022, .042), (.028, .012), (.029, -.05), (.0, -.05)], segs=20, mat=M['tail']),
                            Matrix.Translation((x, y, 1.0)) @ Matrix.Rotation(-1.5708, 4, 'X')))
    return P


_door = lambda x, u, h: (u > .3125) & (u < .7245) & (h > .265) & (h < 1.06) & (x > .795)
_m = dict(CARS['metro']); _m['map'] = dict(_m['map'])
CARS['patrol'] = dict(_m, name='Midtowner Patrol', desc='city police cruiser', paint='#101216', family='police', kind='police', street_only=True, more=_bar, badge=[], stris=42000,
                      wheel=dict(rim='steel', rimr=.64), map={**_m['map'], 8: [(_door, 'paint2'), 'paint']})
CARS['cab'] = dict(_m, name='Midtowner Cab', desc='yellow city cab', paint='#f2b705', family='taxi', kind='taxi', street_only=True, more=_cab)
def _posts(M, sk, C, H, s):                                            # a van's tall tail lamps, down the rear corners
    P = []
    for sx in (-1, 1):
        for z0, z1, m in ((.78, .92, 'amber'), (.93, 1.2, 'tail')):
            q = [h for h in (sk.hit('rear', sx * .81, z) for z in (z0, z1)) if h]
            if q: P.append(C.softbox('post', (.085, .06, z1 - z0), radius=.018, step=.02, mat=M[m], loc=(sx * .812, max(h[0].y for h in q) - .012, (z0 + z1) / 2)))
    return P


CARS['courier'].update(more=_posts)
CARS['eldora'].update(more=_bullets, wipe=[(f_, -.2, .2, .83, 1.02), (r_, -.95, -.6, .58, .72), (r_, .6, .95, .58, .72)])
CARS['skyliner'].update(wipe=[(f_, -.18, .18, .77, .88), (r_, -.24, .24, .84, .97)])
CARS['skyliner']['map'][2] = [(lambda x, u, h: u < .12, 'lens'), (lambda x, u, h: u > .9, 'lens'), 'clear']


# ---- working vehicles made from the same real ones
def _band(C, sk, mat, y0, y1, z0, z1, off=.004):                       # a stripe laid on both sides of the car
    import bpy
    Y = [y0 + (y1 - y0) * i / 60 for i in range(61)]; Z = [z0, (z0 + z1) / 2, z1]; out = []
    X = [[(sk.hit('side', y, z) or [None])[0] for y in Y] for z in Z]
    for sx in (-1, 1):
        V, F, ix = [], [], {}
        for i, z in enumerate(Z):
            for j, y in enumerate(Y):
                if X[i][j] is not None and X[i][j].x > .6: ix[i, j] = len(V); V.append((sx * (X[i][j].x + off), y, z))
        for i in range(2):
            for j in range(60):
                q = [ix.get(k) for k in ((i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j))]
                if None not in q and max(abs(V[a][0] - V[b][0]) for a in q for b in q) < .05: F.append(q if sx > 0 else q[::-1])
        if F:
            me = bpy.data.meshes.new('band'); me.from_pydata(V, [], F); me.materials.append(mat); out.append(C.link(bpy.data.objects.new('band', me)))
    return out


def _flash(C, M, y, z, w, mats=('red', 'red')):
    P = [C.rbox('barbase', (w, .26, .05), (0, y, z), M['plast'], bev=.012)]
    for sx, m in zip((-1, 1), mats): P.append(C.softbox('bar', (w / 2 - .06, .23, .1), radius=.035, step=.03, mat=M[m], loc=(sx * w / 4, y, z + .07)))
    return P


def _medic(M, sk, C, H, s):                                            # an ambulance: stripes, flashers front, sides and back
    red = C.pbr('stripe_red', color=(.62, .02, .02), rough=.3, coat=1.0, rough_tex=False, normal_tex=False)
    P = _band(C, sk, red, -1.62, 2.72, .94, 1.12) + _band(C, sk, red, -1.45, 2.72, 1.17, 1.21) + _band(C, sk, red, -.5, 2.6, 2.02, 2.1)
    top = lambda y: sk.hit('top', 0, y)[0].z
    P += _flash(C, M, -1.02, top(-1.02) + .05, 1.35) + _flash(C, M, 2.55, top(2.55) + .03, 1.35)
    for sx in (-1, 1):
        for y in (-.3, 1.05, 2.4):
            q = sk.hit('side', y, 2.25)
            if q: P.append(C.softbox('side_flash', (.05, .2, .09), radius=.02, step=.025, mat=M['red'], loc=(sx * (q[0].x + .012), y, 2.25)))
    return P


def _box(M, sk, C, H, s):                                              # a box truck: our own box, frame, guards and rear step on the van's cab
    white = C.pbr('box_white', color=(.8, .8, .78), rough=.42, rough_tex=False, normal_tex=False)
    y0, y1, w, z0, z1 = -.44, 3.0, 2.16, .86, 2.86
    ym, l = (y0 + y1) / 2, y1 - y0
    P = [C.rbox('box', (w, l, z1 - z0), (0, ym, (z0 + z1) / 2), white, bev=.03), C.rbox('cabback', (1.82, .08, 1.5), (0, -.545, 1.42), M['paint'], bev=.03)]
    for sx in (-1, 1):
        for z in (z0 + .03, z1 - .03): P.append(C.rbox('rail', (.05, l + .03, .075), (sx * w / 2, ym, z), M['rim'], bev=.01))
        for y in (y0 + .02, y1 - .02): P.append(C.rbox('corner', (.07, .07, z1 - z0), (sx * (w / 2 - .02), y, (z0 + z1) / 2), M['rim'], bev=.012))
        for k in range(9): P.append(C.rbox('rib', (.012, .03, z1 - z0 - .2), (sx * (w / 2 + .003), y0 + .35 + k * .345, (z0 + z1) / 2), white, bev=.004))
        P.append(C.rbox('frame', (.08, 3.5, .16), (sx * .42, 1.2, .66), M['under'], bev=.01))
        P.append(C.rbox('sidestep', (.05, 1.25, .1), (sx * .96, .42, .5), M['plast'], bev=.012)); P.append(C.rbox('stephang', (.04, .06, .36), (sx * .96, .42, .68), M['plast'], bev=.01))
        P.append(C.rbox('flap', (.28, .015, .42), (sx * .84, 2.24, .44), M['plast'], bev=.004))
        P.append(C.softbox('rtail', (.26, .05, .1), radius=.015, step=.02, mat=M['tail'], loc=(sx * .82, y1 + .02, .76))); P.append(C.softbox('mark', (.03, .1, .04), radius=.01, step=.015, mat=M['amber'], loc=(sx * (w / 2 + .012), y0 + .12, z0 + .1)))
        P.append(C.softbox('mark2', (.1, .03, .04), radius=.01, step=.015, mat=M['tail'], loc=(sx * .9, y1 + .012, z1 - .09)))
    for k in range(9): P.append(C.rbox('slat', (w - .2, .016, .012), (0, y1 + .003, z0 + .12 + k * .22), M['rim'], bev=.004))
    P += [C.rbox('pull', (.16, .04, .05), (0, y1 + .02, z0 + .2), M['chrome'], bev=.01), C.rbox('rearstep', (1.9, .16, .08), (0, y1 + .02, .52), M['plast'], bev=.015), C.rbox('plate', (.31, .012, .155), (0, y1 + .03, .76), M['white'], bev=.004)]
    return P


def _posts2(M, sk, C, H, s):                                           # a stretch limousine: pillars between the long side windows, a boomerang aerial
    P = []
    for y in (.02, .92):
        for sx in (-1, 1):
            pts = [q[0] for q in (sk.hit('side', y, z) for z in (.96, 1.05, 1.15, 1.25, 1.33)) if q and q[0].x > .3]
            if len(pts) > 1: P.append(C.poly_tube('post', [(sx * (p.x - .012), y, p.z) for p in pts], .05, M['paint'], closed=False, sides=10))
    return P


CARS['courier']['sfam'] = CARS['hauler']['sfam'] = 'cargovan'
CARS['nomad']['sfam'] = CARS['bastion']['sfam'] = 'suv'
CARS['ion']['sfam'] = 'crossover'; CARS['granite']['sfam'] = 'crossover'; CARS['seraph']['sfam'] = 'sports'
CARS['zenith']['stris'] = CARS['hauler']['stris'] = 34000
_h = CARS['hauler']; _back = lambda x, u, h: u > .404
CARS['medic'] = dict(_h, name='Hauler Medic', desc='city ambulance', paint='#f4f4f2', family='ambulance', sfam='ambulance', street_only=True, more=_medic, badge=[])
CARS['boxer'] = dict(_h, name='Hauler Box', desc='box truck', paint='#e9e9e6', family='boxtruck', sfam='boxtruck', street_only=True, more=_box, plate_r=None,
                     map={k: v if k in (15, 17) else [(_back, 'X'), v] if isinstance(v, str) else [(_back, 'X'), *v] for k, v in _h['map'].items()}, nose=None)
CARS['stretch'] = dict(CARS['brougham'], name='Eldora Stretch', desc='stretch limousine', paint='#0c0d10', family='limo', sfam='limo', street_only=True, stretch=(.454, 1.85), more=_posts2)


def _crawl(M, sk, C, H, s):
    """The trail truck: what a lift shows. Two solid axles with their diffs, a coil and a shock at every corner, links, shafts, steering; sliders, a skid
    plate, a winch and a light bar. susp_* move in the game (src/crawler.js): arm, shock and boot swing with their axle, a coil is squeezed."""
    import math
    P, z1 = [], .16 + s['lift'] + .1
    tube = lambda n, a, b, r, m, k=12: C.poly_tube(n, [a, b], r, M[m], closed=False, sides=k)
    for i, (_, y, r, x1, x0) in enumerate((s['axles'][0], s['axles'][1])):
        d = -1 if i == 0 else 1; dx = .2 if i == 0 else 0.
        P.append(tube('axle', (-x0 - .1, y, r), (x0 + .1, y, r), .05, 'susp_arm', 16))
        P.append(C.softbox('diff', (.3, .3, .3), radius=.12, step=.04, mat=M['susp_arm'], loc=(dx, y, r)))
        P.append(H.turn(C.lathe('cover', [(0, .03), (.07, .028), (.115, .012), (.13, 0), (.13, -.02)], segs=28, mat=M['susp_shock']), H.Matrix.Translation((dx, y + d * .15, r)) @ H.Matrix.Rotation(-d * math.pi / 2, 4, 'X')))
        for k in range(10):
            a = k * math.tau / 10
            P.append(H.turn(C.lathe('covb', [(0, .012), (.009, .012), (.009, 0)], segs=6, mat=M['susp_arm']), H.Matrix.Translation((dx + .112 * math.cos(a), y + d * .163, r + .112 * math.sin(a))) @ H.Matrix.Rotation(-d * math.pi / 2, 4, 'X')))
        for sx in (-1, 1):
            cx, cy, top = sx * (x0 - .17), y - d * .02, r + .5
            n, turns = 110, 6.5
            P.append(C.poly_tube('coil', [(cx + .068 * math.cos(math.tau * turns * t / n), cy + .068 * math.sin(math.tau * turns * t / n), r + .06 + (top - r - .06) * t / n) for t in range(n + 1)], .0105, M['susp_coil'], closed=False, sides=7))
            P.append(C.rbox('perch', (.17, .17, .025), (cx, cy, r + .05), M['susp_arm'], bev=.006)); P.append(C.rbox('tower', (.2, .2, .05), (cx, cy, top + .02), M['under'], bev=.01))
            sy = y - d * .2
            P += [tube('shock', (sx * (x0 - .05), sy, r + .02), (sx * (x0 - .13), sy + d * .04, r + .32), .032, 'susp_shock'), tube('rod', (sx * (x0 - .13), sy + d * .04, r + .3), (sx * (x0 - .17), sy + d * .06, r + .56), .013, 'chrome'),
                  tube('boot', (sx * (x0 - .115), sy + d * .032, r + .26), (sx * (x0 - .135), sy + d * .043, r + .35), .04, 'susp_boot')]
            # the lower link runs back to the middle of the frame, a rod end at each end
            P.append(tube('link', (sx * (x0 - .16), y, r - .07), (sx * (x0 - .3), y - d * .95, z1 + .02), .026, 'susp_arm'))
            P.append(tube('up', (sx * .2, y, r + .13), (sx * .42, y - d * .75, z1 + .14), .02, 'susp_arm'))
        P.append(tube('prop', (dx, y - d * .15, r + .02), (dx * .6, y - d * 1.35, z1 + .04), .032, 'susp_shock'))
        if i == 0:
            P.append(tube('tie', (-x0 - .02, y - .17, r - .03), (x0 + .02, y - .17, r - .03), .019, 'susp_shock')); P.append(tube('drag', (x0 - .03, y - .2, r + .02), (-.38, y - .2, z1 + .1), .017, 'susp_shock'))
            P.append(tube('damper', (-.3, y - .21, r - .02), (.12, y - .21, r - .02), .026, 'susp_coil'))
        P.append(tube('trackbar', (-x0 + .12, y + d * .11, r + .1), (x0 - .14, y + d * .11, r + .3), .018, 'susp_arm'))
    # the frame rails, the box between them, the sliders
    y0, y1 = s['axles'][0][1], s['axles'][1][1]
    for sx in (-1, 1):
        P.append(C.rbox('rail', (.075, s['L'] * .86, .14), (sx * .44, 0, z1 + .12), M['under'], bev=.012))
        P.append(tube('slider', (sx * .9, y0 + .72, z1 + .07), (sx * .9, y1 - .72, z1 + .07), .035, 'plast', 14))
        for t in (.12, .5, .88): P.append(tube('arm', (sx * .44, y0 + .72 + (y1 - y0 - 1.44) * t, z1 + .1), (sx * .9, y0 + .72 + (y1 - y0 - 1.44) * t, z1 + .07), .024, 'plast'))
        P.append(tube('exhaust', (sx * .3 if sx > 0 else -.22, y0 + 1.1, z1 + .02), (sx * .3 if sx > 0 else -.22, y1 - .5, z1 + .02), .03, 'chrome'))
    P.append(C.softbox('gearbox', (.34, 1.05, .3), radius=.07, step=.06, mat=M['under'], loc=(0, (y0 + y1) / 2 - .25, z1 + .12)))
    P.append(C.rbox('skid', (.62, .7, .02), (0, y0 - .38, z1 + .02), M['susp_shock'], bev=.006))
    # the winch and its hook in the bumper, a bar of lamps over the windscreen
    f = min(q[0].y for q in (sk.hit('front', x, z1 + h) for x in (0, .25) for h in (.2, .3, .4)) if q)
    P += [H.turn(C.lathe('drum', [(0, .16), (.05, .16), (.05, -.16), (0, -.16)], segs=22, mat=M['susp_shock']), H.Matrix.Translation((0, f - .02, z1 + .33)) @ H.Matrix.Rotation(math.pi / 2, 4, 'Y')),
          C.rbox('fair', (.3, .03, .1), (0, f - .085, z1 + .33), M['susp_shock'], bev=.01), C.rbox('slot', (.2, .034, .03), (0, f - .087, z1 + .33), M['under'], bev=.005)]
    for sx in (-1, 1):
        P.append(H.turn(C.poly_tube('hook', [(.045 * math.cos(math.tau * t / 18), .045 * math.sin(math.tau * t / 18), 0) for t in range(18)], .014, M['susp_coil'], sides=8), H.Matrix.Translation((sx * .42, f - .05, z1 + .27)) @ H.Matrix.Rotation(math.pi / 2, 4, 'Y')))
    yb = -.62; q = sk.hit('top', 0, yb); zt = q[0].z + .07
    P.append(C.rbox('ledbar', (1.12, .07, .075), (0, yb, zt), M['gloss'], bev=.012))
    for k in range(14): P.append(C.rbox('led', (.066, .006, .05), (-.49 + k * .0754, yb - .037, zt), M['head'], bev=.004))
    for sx in (-.5, .5): P.append(C.rbox('ledfoot', (.03, .05, .09), (sx, yb, zt - .05), M['under'], bev=.004))
    return P



def _plateback(M, sk, C, H, s):                                        # the panel between the tail lamps that carries the plate
    y = max(q[0].y for q in (sk.hit('rear', x, z) for x in (-.42, .42) for z in (.52, .7)) if q) - .03
    return [C.rbox('pback', (.455, .03, .215), (-.015, y, .6), M['paint'], bev=.006), C.rbox('plate', (.31, .008, .155), (0, y + .021, .595), M['plate'], bev=.003), C.rbox('pframe', (.325, .006, .17), (0, y + .017, .595), M['gloss'], bev=.004)]


def _sealed(M, sk, C, H, s):                                           # round sealed-beam lamps: a chrome bezel, the lens domed in it
    P = []
    for q in (-1, 1):
        x, z = q * .73, .75; h = [sk.hit('front', x + a, z + b) for a, b in ((.1, 0), (-.1, 0), (0, .1), (0, -.1), (0, 0))]; y = min(g[0].y for g in h if g)
        for nm, pr, m in (('bez', [(.088, -.004), (.093, .016), (.106, .019), (.117, .010), (.120, -.03)], 'chrome'), ('len', [(0, .017), (.03, .0155), (.06, .010), (.088, .0)], 'head'), ('cup', [(0, -.012), (.09, -.012)], 'chrome')):
            o = C.lathe(nm, pr, segs=40, mat=M[m], cap=False); P.append(H.turn(o, H.Matrix.Translation((x, y, z)) @ H.Matrix.Rotation(np.pi / 2, 4, 'X')))
    return P


CARS['homestead66'].update(more=_sealed)
def _bar(C, name, path, ring, mat):
    """a bumper: one section carried round the car's end in plan. path = (x, y, outward x, outward y), ring = (out, z)"""
    return C.loft(name, [[(x + ox * o, y + oy * o, z) for o, z in ring] for x, y, ox, oy in path], mat=mat, cap_start=True, cap_end=True, closed=True)


def _bumpers(M, sk, C, H, s):                                         # the source's own were broken in the middle: a pressed chrome bar at each end, a rubber strip along it, a filler panel behind
    P = []; X0 = -.017
    for e, y0 in ((1, 2.40), (-1, -2.41)):
        half = [(0, 0, 0, 1), (.40, .004, 0, 1), (.76, .016, .03, 1), (.86, .026, .16, .98), (.915, .052, .5, .86), (.945, .10, .86, .5), (.957, .16, 1, .1), (.962, .27, 1, 0)]
        path = [(X0 - x, y0 - e * d, -ox, e * oy) for x, d, ox, oy in half[::-1]] + [(X0 + x, y0 - e * d, ox, e * oy) for x, d, ox, oy in half[1:]]
        P.append(_bar(C, 'bump', path, [(-.05, .305), (.012, .300), (.030, .318), (.036, .372), (.036, .410), (.028, .462), (.012, .478), (-.05, .482)], M['chrome']))
        P.append(_bar(C, 'bumprub', path, [(.030, .374), (.045, .378), (.047, .391), (.045, .404), (.030, .408)], M['gloss']))
        z0, z1, y = (.43, .506, 2.318) if e > 0 else (.43, .568, -2.30)
        dy = abs(y0) - abs(y); P.append(_bar(C, 'bfill', [(X0 + (x - X0) * .93, py - e * dy, ox, oy) for x, py, ox, oy in path], [(-.06, z0), (0, z0), (.004, z0 + .01), (.004, z1 - .006), (-.002, z1), (-.06, z1)], M['paint']))
        if e > 0: P.append(C.rbox('btrim', (1.70, .02, .014), (X0, 2.331, .511), M['chrome'], bev=.004))
        for q in (-1, 1): P.append(C.rbox('bguard', (.05, .035, .17), (X0 + q * .33, y0 + e * .045, .39), M['gloss'], bev=.010))
    return P


CARS['k3evo']['pods'] = CARS['k3evo'].get('pods', []) + [(-.01, .175, -2.3, -1.9, .5, .72, 'X')]        # the twin grilles behind ours
CARS['marauder']['pods'] = CARS['marauder'].get('pods', []) + [(.45, .66, 2.3, 2.358, .834, .857, 'X')]  # letters on the tail
CARS['tempesta']['pods'] = CARS['tempesta'].get('pods', []) + [(.22, .52, -2.42, -2.3, .31, .345, 'X:plast')]  # its name in the nose slats
CARS['senator']['pods'] = CARS['senator'].get('pods', []) + [(-.01, .62, -2.6, -1.9, .4, .82, 'X:chrome'), (-.01, .1, -2.6, -1.9, .5, .76, 'X')]       # the real maker's star and frame, behind our grille
CARS['mainstay']['pods'] = CARS['mainstay'].get('pods', []) + [(-.01, .226, 2.22, 2.37, .43, .705, 'X'), (-.01, 1.03, 2.09, 2.48, .25, .522, 'X:chrome'), (-.01, 1.03, -2.48, -2.09, .25, .5645, 'X:chrome')]
CARS['mainstay'].update(more=lambda *a: _plateback(*a) + _bumpers(*a), grille=[g for g in CARS['mainstay']['grille'] if g.get('face') != 'rear'])
for _k in ('mirage', 'eldora', 'skyliner'): CARS[_k]['open'] = True                                    # top down: the street copy keeps its seats
CARS['homestead']['shade'] = True
_hs = CARS['homestead']; _up = .30
CARS['crawler'] = dict(_hs, name='Homestead Trail', desc='lifted trail truck', paint='#c4531a', lift=_up, tall=1.24, more=_crawl, tris=130000, stris=42000, plate_r=_hs['plate_r'] + _up,
                       badge=[(f, z + _up, r) for f, z, r in _hs['badge']], grille=[dict(g, z0=g['z0'] + _up, z1=g['z1'] + _up) for g in _hs.get('grille', [])],
                       wheel=dict(_hs['wheel'], rimr=.5, rimc='dark'))
