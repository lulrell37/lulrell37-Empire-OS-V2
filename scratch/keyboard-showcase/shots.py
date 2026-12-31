# The shots, run inside scene.py. Each returns (pose for frame f, things that move, how many frames).

def cams(f, ks):
    """ks: (frame, (target x, y, z, distance, yaw, pitch, roll, blur)); the focus stays on the target."""
    x, y, z, d, yaw, pit, rol, bl = path(f, ks); look((x, y, z), d, yaw, pit, rol, blur=bl)


def studio(warm=1.0, cool=1.0, table=True):
    """Two long softboxes and a rim behind: their edges run along the glass and the metal."""
    light('key', (-9, 3, 7), (0, -3, 0), (2.2, 16), 420 * cool, (.86, .92, 1)); light('gold', (9, -6, 4), (0, -4, 0), (1.4, 14), 420 * warm, (1, .66, .30))
    light('rim', (0, 15, 5), (0, 0, 0), (12, 1.6), 520 * cool, (.9, .94, 1))
    if table: floor()


def sweep(x=0, y=-4.6, power=300, size=(1.1, 9), z=5): return light('sweep', (x, y, z), (x, y, 0), size, power, (1, .84, .62))


def hook():
    """Four gold arrow keys in the dark; each one goes down on the beat."""
    studio(1.2, .55); k = [o for o in caps() if o['arrow']]
    loft('plate', (-3.95, -7.15, 3.95, -3.1), .3, [(0, -.5), (0, -.09), (.04, -.05)], [DARK, FRAME])
    s = sweep(0, -5.9, 260, (.7, 5), 4); dst, d = dust(90, ((-7, 7), (-10, 1), (-.3, 7)))
    hits = [6, 18, 30, 42]
    def at(f):
        for i, o in enumerate(k):
            u = f - hits[i]; down = math.exp(-max(0, u) / 4.5) if u >= 0 else ease(1 + u / 2.5)
            o.location = Vector(o['home']) + Vector((0, 0, -.17 * down))
        s.location = (mix(-6.5, 6.5, ease(span(f, -4, 56))), -5.9, 3.6); dst(f)
        cams(f, [(0, (-2.75, -5.93, .25, 4.1, 34, 47, 24, .10)), (18, (-1.2, -5.93, .25, 4.6, 26, 45, 19, .10)), (42, (1.5, -5.93, .25, 5.4, -10, 47, -4, .11)), (60, (.4, -5.93, .2, 9.2, -3, 36, 0, .13))])
    return at, [*k, s, *d], 60


def build():
    """Every key of the real layout hangs in the dark, then they lock down in waves, the arrows last; the screen comes on underneath."""
    phone(); light('key', (-10, 2, 9), (0, -4, 1), (4, 18), 1150, (.86, .92, 1)); light('fill', (3, -15, 11), (0, -5, 1), (7, 7), 330, (1, .92, .84)); light('gold', (9, -9, 5), (0, -4, 1), (2, 14), 800, (1, .66, .30)); light('rim', (2, 17, 7), (0, -3, 1), (14, 2.4), 300, (.9, .94, 1)); floor()
    k = caps(); rnd = random.Random(11); s = sweep(0, -4.6, 110, (2.2, 9)); dst, d = dust(54, ((-9, 9), (-14, 8), (.5, 11)), (.008, .024)); land = {}
    plain = [o for o in k if not o['arrow']]; plain.sort(key=lambda o: (o['row'] + rnd.random() * 1.3, o['home'][0] * (1 if o['row'] % 2 else -1)))
    for i, o in enumerate(plain): land[o.name] = 22 + i * 1.36
    for i, o in enumerate([o for o in k if o['arrow']]): land[o.name] = 72 + 6 * i
    for o in k:
        h = o['home']; o['from'] = [h[0] * 1.25 + rnd.uniform(-1.3, 1.3), h[1] * 1.0 + .6 + rnd.uniform(-2.0, 2.4), rnd.uniform(1.4, 7.0)]; o['spin'] = [rnd.uniform(-1.5, 1.5), rnd.uniform(-1.5, 1.5), rnd.uniform(-1.0, 1.0)]
        if o['arrow']: o['from'] = [h[0] * 1.15, h[1] + .4, 4.6]; o['spin'] = [-.7, .12 * h[0], 0]
    def at(f):
        for i, o in enumerate(k):
            l = land[o.name]; u = (f - (l - 13)) / 13; h, a = Vector(o['home']), Vector(o['from']); w = 1 - (min(1, max(0, u)) ** 2.6)             # falls faster and faster, then stops dead
            z = -.13 * math.exp(-(f - l) / 2.6) * math.cos((f - l) * .9) if f > l else 0
            a = a + Vector((.10 * math.sin(f * .05 + i), .10 * math.sin(f * .06 + i * 2), -.012 * f))
            o.location = h + (a - h) * w + Vector((0, 0, z + .02)); t = 1 + .012 * f; o.rotation_euler = [x * w * t for x in o['spin']]
            sink = ease(span(f, 102, 118)); o.scale = (1, 1, max(.002, 1 - sink)); o.location.z -= .03 * sink
            if f >= 118: o.location.z = -3
        s.location = (mix(-7, 7, ease(span(f, 60, 104))), -4.8, 5.2); dst(f)
        cams(f, [(0, (-.3, -3.6, 2.6, 15.2, -34, 46, -12, .20)), (40, (0, -3.6, 1.2, 15.6, -16, 44, -6, .18)), (72, (0, -3.7, .3, 15.8, 2, 42, 0, .15)), (96, (0, -3.7, .2, 15.0, 13, 38, 4, .14)), (110, (0, -2.6, 0, 17.0, 8, 26, 2, .13)), (132, (0, .4, 0, 27.5, 0, 6, 0, .10))])
    return at, [*k, s, *d], 132


def feature(ks, warm=1.0, cool=1.0, n=46, extra=None):
    """The phone on the table, the camera moving over the real screen."""
    phone(); studio(warm, cool); dst, d = dust(n, ((-8, 8), (-13, 9), (.6, 9)))
    more, things = extra() if extra else (lambda f: None, [])
    def at(f): dst(f); more(f); cams(f, ks)
    return at, [*d, *things], ks[-1][0]


def arrows():
    return feature([(0, (-.4, -2.5, 0, 17.2, -20, 31, -7, .14)), (30, (-.42, -3.15, 0, 14.0, -7, 26, -2, .11)), (58, (-.36, -3.15, 0, 13.3, 3, 23, 1, .10)), (84, (.1, -2.85, 0, 15.0, 12, 24, 4, .11))])


def ai():
    return feature([(0, (.3, -2.6, 0, 16.8, 22, 27, 6, .13)), (36, (0, -2.9, 0, 15.9, 9, 21, 2, .11)), (62, (0, -2.9, 0, 15.6, 1, 17, 0, .09)), (84, (0, -2.7, 0, 15.0, -6, 17, -2, .09))], cool=.22)


def translate():
    return feature([(0, (0, -2.7, 0, 16.8, -4, 38, 0, .14)), (36, (0, -2.7, 0, 16.0, -13, 28, -4, .12)), (72, (0, -2.6, 0, 15.2, -18, 21, -5, .11))])


def emoji():
    def fires():
        """The emoji he taps comes up off the glass."""
        i = image(f'{WORK}/fire.png'); m = bpy.data.materials.new('fire'); m.use_nodes = True; t = m.node_tree; t.nodes.clear()
        o, x, e, tr, im = (t.nodes.new('ShaderNode' + n) for n in ('OutputMaterial', 'MixShader', 'Emission', 'BsdfTransparent', 'TexImage')); im.image = i; e.inputs['Strength'].default_value = 1.05
        t.links.new(im.outputs['Color'], e.inputs['Color']); t.links.new(im.outputs['Alpha'], x.inputs[0]); t.links.new(tr.outputs[0], x.inputs[1]); t.links.new(e.outputs[0], x.inputs[2]); t.links.new(x.outputs[0], o.inputs[0])
        rnd = random.Random(5); fl = []
        for j in range(20):
            q = plane('fire', 1, 1, m); q['t'] = [38, 44, 50][j % 3] + rnd.uniform(-1, 3); q['x'] = rnd.uniform(-3.3, 3.3); q['s'] = rnd.uniform(.45, 1.15); q['v'] = rnd.uniform(.16, .42); q['r'] = rnd.uniform(-.5, .5); q['up'] = rnd.uniform(.12, .30); fl.append(q)
        def at(f):
            for q in fl:
                a = f - q['t']; g = back(a / 7) if a > 0 else 0
                q.scale = [max(.0001, q['s'] * g)] * 3; q.location = (-1.9 + (q['x'] + 1.9) * out(a / 16) if a > 0 else 0, -3.0 + q['up'] * max(0, a), .25 + q['v'] * max(0, a)) if a > 0 else (0, -3, -2)
                q.rotation_euler = (.35, 0, q['r'] + .02 * a * q['r'])
        return at, fl
    return feature([(0, (0, -2.9, 0, 16.4, 16, 30, 5, .13)), (30, (0, -2.8, 0, 15.8, 5, 24, 1, .11)), (60, (0, -2.4, .3, 16.4, -9, 29, -3, .13))], cool=.4, extra=fires)


def pen():
    """A pen writes; the ink is the app's own."""
    P = json.load(open(f'{WORK}/screens/pen_path.json'))
    def stylus():
        parts = []; root = bpy.data.objects.new('pen', None); sc.collection.objects.link(root); root.rotation_mode = 'QUATERNION'
        for r0, r1, z0, z1, m in ((.022, .05, 0, .16, DARK), (.05, .15, .16, .62, GOLDM), (.165, .19, .62, 1.6, DARK), (.19, .19, 1.6, 8.6, mat('barrel', (.012, .011, .01), .3, .2, 1)), (.195, .195, 1.75, 1.83, GOLDM), (.195, .195, 8.3, 8.6, GOLDM)):
            bpy.ops.mesh.primitive_cone_add(radius1=r0, radius2=r1, depth=z1 - z0, location=(0, 0, (z0 + z1) / 2), vertices=64); o = bpy.context.object; o.data.materials.append(m); bpy.ops.object.shade_smooth_by_angle(); o.parent = root; o.visible_glossy = False; parts.append(o)      # its reflection in the glass read as a scratch
        def at(f):
            x, y, lift = P[min(max(int(f), 0), len(P) - 1)]; p = px(x, y, .012 + lift); root.location = p
            d = Vector((.62 + .05 * math.sin(f * .21), -.50 + .05 * math.sin(f * .33), .74)).normalized(); root.rotation_quaternion = d.to_track_quat('Z', 'Y')
        return at, [root]
    a, b = (lambda i: px(P[i][0], P[i][1]))(8), (lambda i: px(P[i][0], P[i][1]))(70)
    return feature([(0, (a.x + .5, a.y + .6, 0, 7.6, -30, 46, -10, .10)), (34, (-1.0, a.y + .85, 0, 9.5, -19, 40, -6, .09)), (56, (-.3, a.y + .95, 0, 12.4, -9, 34, -3, .09)), (74, (0, -2.9, 0, 15.2, -1, 28, 0, .10)), (96, (0, -2.7, 0, 15.6, 4, 23, 1, .10))], extra=stylus)


def layouts():
    return feature([(0, (0, -2.9, 0, 16.4, -11, 27, -3, .12)), (44, (0, -2.9, 0, 15.8, 9, 21, 3, .10)), (62, (0, -.6, 0, 18.6, 7, 19, 2, .12)), (84, (0, 2.3, 0, 21.4, -4, 19, -1, .13)), (108, (0, 2.1, 0, 22.0, -12, 20, -4, .14))])


def clip():
    return feature([(0, (0, -2.8, 0, 16.2, 17, 22, 5, .12)), (30, (0, -2.7, 0, 15.0, 9, 19, 3, .10))], cool=.3)


def settings():
    return feature([(0, (-.05, -3.0, 0, 17.6, -13, 23, -4, .12)), (30, (-.02, -2.95, 0, 16.4, -6, 19, -2, .10))])


def halo(z=-14, y=-1, size=40, power=.13):
    """A warm haze far behind, so the phone and the keys stand against it."""
    m = bpy.data.materials.new('halo'); m.use_nodes = True; t = m.node_tree; t.nodes.clear(); N = lambda n: t.nodes.new('ShaderNode' + n)
    c, v, g, p, e, o = N('TexCoord'), N('VectorMath'), N('TexGradient'), N('Math'), N('Emission'), N('OutputMaterial'); g.gradient_type = 'SPHERICAL'; v.operation = 'MULTIPLY_ADD'; v.inputs[1].default_value = (2, 2, 0); v.inputs[2].default_value = (-1, -1, 0)
    p.operation = 'POWER'; p.inputs[1].default_value = 2.2; q = N('Math'); q.operation = 'MULTIPLY'; q.inputs[1].default_value = power; e.inputs['Color'].default_value = (1, .56, .22, 1)
    for a, b in ((c.outputs['UV'], v.inputs[0]), (v.outputs[0], g.inputs[0]), (g.outputs[1], p.inputs[0]), (p.outputs[0], q.inputs[0]), (q.outputs[0], e.inputs['Strength']), (e.outputs[0], o.inputs[0])): t.links.new(a, b)
    w = plane('halo', size, size, m); w.location = (0, y, z); return w


def final():
    """The phone stands up in the dark and the keys come off the glass around it."""
    phone(); k = caps(); rnd = random.Random(4); halo()
    light('key', (-12, 5, 11), (0, 0, 1), (5, 22), 1500, (.86, .92, 1)); light('gold', (12, -3, 6), (0, 0, 1), (3, 20), 2300, (1, .66, .30)); light('rim', (0, 15, -8), (0, 0, 0), (18, 4), 2600, (1, .8, .55)); light('fill', (-7, -14, 15), (0, -5, 0), (6, 6), 420, (1, .9, .8))
    fl = plane('floor', 160, 160, FLOOR); fl.rotation_euler = (-math.pi / 2, 0, 0); fl.location = (0, -8.75, 0)
    dst, d = dust(70, ((-14, 14), (-8, 16), (-10, 9)), (.008, .026))
    for o in k:
        a = math.atan2(o['home'][1] + 4.6 + rnd.uniform(-.8, .8), o['home'][0] + rnd.uniform(-.8, .8)); r = rnd.uniform(5.0, 7.4)
        o['to'] = [r * math.cos(a) * .92, -1.2 + r * math.sin(a) * 1.05, rnd.uniform(.6, 7.0)]; o['spin'] = [rnd.uniform(-.75, .75), rnd.uniform(-.75, .75), rnd.uniform(-.5, .5)]
        if abs(o['to'][0]) < 4.3: o['to'][0] = math.copysign(rnd.uniform(4.3, 6.2), o['to'][0])                     # nothing floats in front of the screen
        if o['arrow']: o['to'] = [o['home'][0] * 1.16, -6.5, 4.8]; o['spin'] = [-.36, .07 * o['home'][0], 0]
    space = max(k, key=lambda o: o.dimensions.x if not o['arrow'] else 0); space['to'] = [5.7, -4.6, 1.5]
    def at(f):
        u = out(span(f, 5, 46)); v = max(0, f - 5)
        for i, o in enumerate(k):
            h, t = Vector(o['home']), Vector(o['to']); o.location = h.lerp(t, u) + Vector((.05 * math.sin(f * .045 + i), .10 * math.sin(f * .05 + i * 1.7), .06 * math.sin(f * .04 + i * .6))) * u
            o.rotation_euler = [x * u + (0 if o['arrow'] else x * v * .004) for x in o['spin']]; g = u if o['arrow'] else 0; o.scale = [1 + .12 * g] * 3
        dst(f); cams(f, [(0, (0, -3.4, 0, 14.6, 0, 8, 0, .10)), (12, (0, -2.4, 0, 18.5, 3, 5, 0, .12)), (44, (0, 1.2, .6, 28.0, 12, 1, 0, .16)), (108, (0, 1.9, .6, 29.6, -11, 0, 0, .16))])
    return at, [*k, *d], 108


SHOTS = dict(hook=hook, build=build, arrows=arrows, ai=ai, translate=translate, emoji=emoji, pen=pen, layouts=layouts, clip=clip, settings=settings, final=final)
