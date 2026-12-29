# リアルな魚（ニジマス）。assets/models/fish_nijimasu.blend と確認用の画像を作る。
# 使い方: blender -b --factory-startup -P tools/blender_fish.py
# 単位は m（体長 0.55）。頭は -Y、背は +Z。素材は Blender の手続き素材（テクスチャ画像なし）。
import bpy, bmesh, math, os
from mathutils import Vector

assert bpy.app.background, 'blender -b で実行する（開いているファイルを消さないため）'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
MODELS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')
L = 0.55  # 体長


def lin(c):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f((c >> s & 255) / 255) for s in (16, 8, 0)) + (1,)


# ---------- 体の形（体長を 1 とした断面表。t=0 が吻の先、t=1 が尾の付け根） ----------
T = [0, .015, .05, .10, .16, .25, .35, .45, .55, .65, .75, .85, .93, 1]
TOP = [0, .024, .046, .064, .078, .096, .106, .106, .097, .083, .068, .055, .046, .032]
BOT = [0, .018, .040, .060, .074, .098, .114, .118, .110, .094, .074, .057, .048, .034]
HW = [0, .018, .036, .048, .057, .064, .067, .066, .060, .051, .040, .029, .020, .010]


def curve(tab, t):  # なめらかな補間（接線を前後の点から決める）
    i = max(k for k in range(len(T) - 1) if T[k] <= t)
    m =lambda k: (tab[min(k + 1, len(T) - 1)] - tab[max(k - 1, 0)]) / (T[min(k + 1, len(T) - 1)] - T[max(k - 1, 0)])
    h = T[i + 1] - T[i]
    u = (t - T[i]) / h
    a, b = tab[i], tab[i + 1]
    return (a * (2 * u**3 - 3 * u**2 + 1) + h * m(i) * (u**3 - 2 * u**2 + u) + b * (-2 * u**3 + 3 * u**2) + h * m(i + 1) * (u**3 - u**2))


sig = lambda x: 1 / (1 + math.exp(-max(-30, min(30, x))))
spow = lambda v, p: math.copysign(abs(v) ** p, v)


def surf(t, th):
    """体の表面の点。th=0 が右の脇腹(+x)、90° が背、-90° が腹"""
    edge = 0.19 + 0.014 * abs(math.cos(th))  # エラぶた（ここから後ろは少し低くなる）
    k = 1 + 0.02 * sig((edge - t) / 0.004) * sig((t - 0.07) / 0.03)
    c, s = math.cos(th), math.sin(th)
    z = curve(TOP if s > 0 else BOT, t) * k * spow(s, 2 / 2.4)
    return Vector((curve(HW, t) * k * spow(c, 2 / 2.4) * L, (t - 0.5) * L, z * L))


# ---------- 部品づくり ----------
root = bpy.data.objects.new('fish_nijimasu', None)
S.collection.objects.link(root)


def put(name, bm, m, smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(m)
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o.parent = root
    S.collection.objects.link(o)
    return o


def tube(name, pts, r, m):
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r, 2, True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for q, v in zip(sp.points, pts):
        q.co = (*v, 1)
    cu.materials.append(m)
    o = bpy.data.objects.new(name, cu)
    o.parent = root
    S.collection.objects.link(o)


# ---------- 素材 ----------
def new_mat(name):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    return m, m.node_tree, m.node_tree.nodes['Principled BSDF']


def node(nt, kind, **kw):
    n = nt.nodes.new(kind)
    for k, v in kw.items():
        setattr(n, k, v)
    return n


def attr(nt, name):
    return node(nt, 'ShaderNodeAttribute', attribute_name=name).outputs['Fac']


def ramp(nt, src, stops):
    """stops = [(位置, 色 or 0〜1の数)]。数のときは白黒の値になる"""
    n = node(nt, 'ShaderNodeValToRGB')
    col = lambda c: lin(c) if isinstance(c, int) and c > 1 else (c, c, c, 1)
    els = n.color_ramp.elements
    els[0].position, els[0].color = stops[0][0], col(stops[0][1])
    els[1].position, els[1].color = stops[-1][0], col(stops[-1][1])
    for p, c in stops[1:-1]:
        e = els.new(p)
        e.color = col(c)
    nt.links.new(src, n.inputs['Fac'])
    return n.outputs['Color']


def mix(nt, a, b, fac, blend='MIX'):
    n = node(nt, 'ShaderNodeMix', data_type='RGBA', blend_type=blend)
    for sock, v in ((n.inputs[0], fac), (n.inputs[6], a), (n.inputs[7], b)):
        if isinstance(v, bpy.types.NodeSocket):
            nt.links.new(v, sock)
        elif isinstance(v, int) and v > 1:
            sock.default_value = lin(v)
        else:
            sock.default_value = v
    return n.outputs[2]


def mul(nt, a, b):
    n = node(nt, 'ShaderNodeMath', operation='MULTIPLY')
    for i, v in enumerate((a, b)):
        nt.links.new(v, n.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(n.inputs[i], 'default_value', v)
    return n.outputs[0]


def spots(nt, scale, lo, hi):
    tc = node(nt, 'ShaderNodeTexCoord').outputs['Object']
    n = node(nt, 'ShaderNodeTexNoise', noise_dimensions='3D', noise_type='FBM')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, 3, 0.55
    nt.links.new(tc, n.inputs['Vector'])
    return ramp(nt, n.outputs['Fac'], [(lo, 0.0), (hi, 1.0)])


def body_mat():
    m, nt, b = new_mat('trout_body')
    dv, tl = attr(nt, 'dv'), attr(nt, 'tl')
    base = ramp(nt, dv, [(0.0, 0xe6e0d2), (0.25, 0xd3ccb8), (0.40, 0xaea385), (0.52, 0x8f8566),
                         (0.66, 0x6f6749), (0.82, 0x534d35), (1.0, 0x3a3626)])
    band = mul(nt, ramp(nt, dv, [(0.36, 0.0), (0.48, 1.0), (0.60, 0.0)]),
               ramp(nt, tl, [(0.18, 0.0), (0.30, 0.6), (0.85, 0.6), (1.0, 0.2)]))  # 薄い赤紫の帯
    col = mix(nt, base, 0xb47a88, band)
    gill = mul(nt, ramp(nt, tl, [(0.09, 0.0), (0.13, 0.8), (0.185, 0.8), (0.20, 0.0)]),
               ramp(nt, dv, [(0.22, 0.0), (0.38, 1.0), (0.62, 1.0), (0.75, 0.0)]))  # エラぶたの赤み
    col = mix(nt, col, 0xc66a72, gill)
    sp = mul(nt, spots(nt, 330, 0.60, 0.615), mul(nt, ramp(nt, dv, [(0.36, 0.0), (0.52, 1.0)]),
                                                   ramp(nt, tl, [(0.02, 0.4), (0.20, 1.0)])))
    col = mix(nt, col, 0x101208, sp)
    vo = node(nt, 'ShaderNodeTexVoronoi')  # うろこ
    vo.inputs['Scale'].default_value = 450
    nt.links.new(node(nt, 'ShaderNodeTexCoord').outputs['Object'], vo.inputs['Vector'])
    col = mix(nt, col, ramp(nt, vo.outputs['Distance'], [(0.0, 0.9), (0.7, 1.0)]), 1.0, 'MULTIPLY')
    bump = node(nt, 'ShaderNodeBump')
    bump.inputs['Strength'].default_value, bump.inputs['Distance'].default_value = 0.08, 0.0008
    nt.links.new(vo.outputs['Distance'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], b.inputs['Normal'])
    nt.links.new(col, b.inputs['Base Color'])
    nt.links.new(ramp(nt, dv, [(0.0, 0.05), (0.35, 0.2), (0.55, 0.15), (0.75, 0.0)]), b.inputs['Metallic'])
    b.inputs['Roughness'].default_value = 0.4
    b.inputs['Coat Weight'].default_value, b.inputs['Coat Roughness'].default_value = 0.3, 0.12
    return m


def fin_mat(name, base, tip, rays, spot=0.0, white_edge=False, alpha=0.6):
    m, nt, b = new_mat(name)
    s, r = attr(nt, 'fin_s'), attr(nt, 'fin_r')
    sn = node(nt, 'ShaderNodeMath', operation='MULTIPLY')
    nt.links.new(s, sn.inputs[0])
    sn.inputs[1].default_value = rays * math.pi
    sw = node(nt, 'ShaderNodeMath', operation='SINE')
    nt.links.new(sn.outputs[0], sw.inputs[0])
    ab = node(nt, 'ShaderNodeMath', operation='ABSOLUTE')
    nt.links.new(sw.outputs[0], ab.inputs[0])
    col = mix(nt, ramp(nt, r, [(0.0, base), (1.0, tip)]), 0x3a3a2c, ramp(nt, ab.outputs[0], [(0.0, 0.35), (0.3, 0.0)]))  # すじを濃く
    if white_edge:
        col = mix(nt, col, 0xf4f1e6, ramp(nt, s, [(0.0, 0.95), (0.1, 0.0)]))
    if spot:
        col = mix(nt, col, 0x101208, mul(nt, spots(nt, 330, 0.60, 0.615), spot))
    nt.links.new(col, b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = 0.45
    nt.links.new(ramp(nt, ab.outputs[0], [(0.0, 0.95), (0.3, alpha)]), b.inputs['Alpha'])
    return m


def solid(name, c, rough=0.4, metal=0.0):
    m, nt, b = new_mat(name)
    b.inputs['Base Color'].default_value = lin(c)
    b.inputs['Roughness'].default_value, b.inputs['Metallic'].default_value = rough, metal
    return m


# ---------- 体 ----------
N, M = 96, 56
bm = bmesh.new()
dv, tl = bm.verts.layers.float.new('dv'), bm.verts.layers.float.new('tl')
rings = []
for i in range(N + 1):
    t = (1 - math.cos(math.pi * i / N)) / 2
    ring = []
    for j in range(M):
        th = 2 * math.pi * j / M
        v = bm.verts.new(surf(t, th))
        v[dv], v[tl] = 0.5 + 0.5 * math.sin(th), t
        ring.append(v)
    rings.append(ring)
for i in range(N):
    for j in range(M):
        bm.faces.new((rings[i][j], rings[i][(j + 1) % M], rings[i + 1][(j + 1) % M], rings[i + 1][j]))
bm.faces.new(rings[-1][::-1])
bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
BODY = body_mat()
put('body', bm, BODY)


# ---------- ヒレ ----------
def fin(name, F, ns, nr, m, mirror=False):
    bm = bmesh.new()
    ls, lr = bm.verts.layers.float.new('fin_s'), bm.verts.layers.float.new('fin_r')
    g = []
    for i in range(ns + 1):
        row = []
        for k in range(nr + 1):
            p = F(i / ns, k / nr)
            if mirror:
                p.x = -p.x
            v = bm.verts.new(p)
            v[ls], v[lr] = i / ns, k / nr
            row.append(v)
        g.append(row)
    for i in range(ns):
        for k in range(nr):
            bm.faces.new((g[i][k], g[i + 1][k], g[i + 1][k + 1], g[i][k + 1]))
    o = put(name, bm, m)
    md = o.modifiers.new('thick', 'SOLIDIFY')
    md.thickness, md.offset = 0.0016, 0
    return o


def fan(base, direction, length):
    return lambda s, r: base(s) + direction(s) * (length(s) * r)


M_DORSAL = fin_mat('trout_dorsal', 0x6a6550, 0x8a8470, 14, spot=1.0, alpha=0.8)
M_PAIRED = fin_mat('trout_paired', 0xc27e45, 0xdb9c5e, 14, white_edge=True, alpha=0.85)
M_ANAL = fin_mat('trout_anal', 0xbf8048, 0xd89c62, 10, white_edge=True, alpha=0.85)
M_TAIL = fin_mat('trout_tail', 0x5e5842, 0x6e6450, 24, spot=1.0, alpha=0.9)
M_ADIPOSE = fin_mat('trout_adipose', 0x4e4a36, 0x5e5842, 2, alpha=0.95)


def sm(x, w):
    return 0.55 + 0.45 * math.sin(min(1.0, (x + 0.06) / w) * math.pi / 2)


# 背びれ
fin('dorsal', fan(lambda s: surf(0.385 + 0.12 * s, math.pi / 2) - Vector((0, 0, 0.004)),
                  lambda s: Vector((0, 0.45, 1)).normalized(),
                  lambda s: 0.11 * L * (1 - 0.6 * s) * sm(s, 0.16)), 20, 8, M_DORSAL)
# あぶらびれ
fin('adipose', fan(lambda s: surf(0.855 + 0.03 * s, math.pi / 2) - Vector((0, 0, 0.002)),
                   lambda s: Vector((0, 0.5, 1)).normalized(),
                   lambda s: 0.03 * L * math.sin(math.pi * (0.1 + 0.8 * s))), 8, 4, M_ADIPOSE)
# しりびれ
fin('anal', fan(lambda s: surf(0.765 + 0.08 * s, -math.pi / 2) + Vector((0, 0, 0.004)),
                lambda s: Vector((0, 0.45, -1)).normalized(),
                lambda s: 0.10 * L * (1 - 0.5 * s) * sm(s, 0.2)), 16, 8, M_ANAL)
for sgn in (1, -1):
    mir = sgn < 0
    # むなびれ
    fin('pectoral', fan(lambda s: surf(0.215, -math.radians(48 + 24 * s)) - Vector((0.002, 0, 0)),
                        lambda s: Vector((0.35, 1.0, -0.2 - 0.25 * s)).normalized(),
                        lambda s: 0.10 * L * (0.62 + 0.38 * math.sin(math.pi * (0.2 + 0.7 * s)))), 16, 8, M_PAIRED, mir)
    # はらびれ
    fin('pelvic', fan(lambda s: surf(0.50 + 0.035 * s, -math.radians(70)) - Vector((0.002, 0, 0)),
                      lambda s: Vector((0.3, 0.8, -0.5)).normalized(),
                      lambda s: 0.085 * L * (1 - 0.45 * s) * sm(s, 0.2)), 12, 8, M_PAIRED, mir)


# 尾びれ（ゆるく二股。付け根は尾の筒に少しもぐらせる）
def tail(s, r):
    z = 2 * s - 1
    root = 0.04 * L
    return Vector((0, L / 2 - 0.03 + r * 0.17 * L * (0.9 + 0.1 * abs(z) ** 1.6),
                   z * (root + r ** 0.6 * (0.14 * L - root)) * (1 - 0.12 * r * abs(z) ** 4)))  # 早く広がる幅広の尾、角は少し丸く


fin('caudal', tail, 24, 10, M_TAIL)

# ---------- 目・鼻・口・エラ ----------
EYE_T, EYE_TH = 0.10, math.radians(20)
for sgn in (1, -1):
    p = surf(EYE_T, EYE_TH)
    c = Vector((sgn * (p.x - 0.0025), p.y, p.z))
    out = Vector((sgn, 0.12, 0.04)).normalized()
    for name, rad, off, m in (('iris', 0.0105, 0, solid('iris', 0xc9a24a, 0.3, 0.7)),
                              ('pupil', 0.0066, 0.0052, solid('pupil', 0x050505, 0.1)),
                              ('cornea', 0.0108, 0, None)):
        b = bmesh.new()
        bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=16, radius=rad)
        bmesh.ops.translate(b, verts=b.verts, vec=c + out * off)
        if m is None:
            m, nt, bs = new_mat('cornea')
            bs.inputs['Transmission Weight'].default_value, bs.inputs['Roughness'].default_value, bs.inputs['IOR'].default_value = 1, 0.0, 1.34
        put('eye_' + name, b, m)
    nose = surf(0.05, math.radians(52))
    b = bmesh.new()
    bmesh.ops.create_uvsphere(b, u_segments=12, v_segments=8, radius=0.0017)
    bmesh.ops.scale(b, vec=(0.6, 1.4, 1), verts=b.verts)
    bmesh.ops.translate(b, verts=b.verts, vec=Vector((sgn * nose.x, nose.y, nose.z)))
    put('nostril', b, solid('nostril', 0x1c1612, 0.5))

    def S_(t, th):
        q = surf(t, th)
        q.x *= sgn
        return q
    tube('mouth', [S_(0.008 + 0.11 * u / 20, math.radians(-10 - 10 * u / 20)) for u in range(21)], 0.0013, solid('mouth', 0x2a1613, 0.5))
    edge = lambda th: 0.19 + 0.014 * abs(math.cos(th))  # surf() のエラぶたの段と同じ線
    tube('gill', [S_(edge(math.radians(a)) + 0.0006, math.radians(a)) for a in range(56, -64, -6)], 0.0006, solid('gill', 0x5a3a34, 0.45))


# ---------- 確認用の撮影 ----------
def shoot(name, eye, target, lens=85, size=(1400, 800)):
    cam = bpy.data.objects.new('cam_' + name, bpy.data.cameras.new('cam_' + name))
    S.collection.objects.link(cam)
    cam.location = Vector(eye)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    S.camera = cam
    S.render.resolution_x, S.render.resolution_y = size
    S.render.filepath = os.path.join(MODELS, 'preview_fish_%s.png' % name)
    bpy.ops.render.render(write_still=True)


def light(name, kind, at, energy, size=1.0):
    d = bpy.data.lights.new(name, kind)
    d.energy = energy
    if kind == 'AREA':
        d.size = size
    o = bpy.data.objects.new(name, d)
    o.location = at
    S.collection.objects.link(o)
    o.rotation_euler = (-Vector(at)).to_track_quat('-Z', 'Y').to_euler()


light('key', 'AREA', (1.2, -1.0, 1.4), 260, 1.4)
light('fill', 'AREA', (-1.5, -0.8, 0.3), 70, 1.6)
light('rim', 'AREA', (0.2, 1.6, 1.0), 160, 0.8)
wo = bpy.data.worlds.new('studio')
wo.use_nodes = True
bg = next(n for n in wo.node_tree.nodes if n.type == 'BACKGROUND')
bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = lin(0xdfe2e4), 0.45
S.world = wo
S.render.engine = 'CYCLES'
S.cycles.samples, S.cycles.use_denoising = 64, True
S.view_settings.view_transform = 'Standard'
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MODELS, 'fish_nijimasu.blend'))
if os.environ.get('FISH_NO_RENDER') != '1':
    shoot('side', (1.7, 0, 0.06), (0, 0, 0))
    shoot('three_quarter', (1.0, -1.15, 0.5), (0, 0.02, 0))
