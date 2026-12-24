# リアルな魚。assets/models/fish_<id>.blend と確認用の画像 preview_fish_<id>_*.png を作る。
# 使い方: blender -b --factory-startup -P tools/blender_fish.py -- yamame   （id は下の FISH。省くと nijimasu）
# 単位は m。どの魚も体長 0.55 で形を作り、最後に実物の体長（len）へ縮める。頭は -Y、背は +Z。素材は Blender の手続き素材（テクスチャ画像なし）。
import bpy, bmesh, math, os, sys
from mathutils import Vector

assert bpy.app.background, 'blender -b で実行する（開いているファイルを消さないため）'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
MODELS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')
L = 0.55  # 形を作るときの体長

# ---------- 魚ごとの設定（ニジマスが基準。ほかの魚は違うところだけ書く） ----------
# depth/width: 体高・体幅の倍率 / eye: 目の大きさの倍率 / mouth: 口の長さ / fork: 尾の切れこみ
# base: 腹(0)→背(1) の色 / band・gill: 帯とエラの赤み（色, 強さ） / black: 黒点の (細かさ, しきい値)
# parr: 小判形の模様 (数, 色, 濃さ) / dots: 丸い点 [(細かさ, 半径, 出る割合, 色, 腹側の端, 背側の端)]
# ヒレ: (付け根の色, 先の色, 黒点の濃さ, 前のふちを白く)
NIJIMASU = dict(
    len=0.55, depth=1, width=1, eye=1, mouth=0.11, fork=0.1,
    base=[(0.0, 0xe6e0d2), (0.25, 0xd3ccb8), (0.40, 0xaea385), (0.52, 0x8f8566), (0.66, 0x6f6749), (0.82, 0x534d35), (1.0, 0x3a3626)],
    band=(0xb47a88, 0.6), gill=(0xc66a72, 0.8), black=(330, 0.60), parr=None, dots=[],
    dorsal=(0x6a6550, 0x8a8470, 1.0, False), paired=(0xc27e45, 0xdb9c5e, 0.0, True), anal=(0xbf8048, 0xd89c62, 0.0, True),
    tail=(0x5e5842, 0x6e6450, 1.0, False), adipose=(0x4e4a36, 0x5e5842))
YAMAME = dict(
    NIJIMASU, len=0.25, depth=1.02, width=0.92, eye=1.3, mouth=0.095, fork=0.22,
    base=[(0.0, 0xe8e6de), (0.25, 0xd2d0c4), (0.40, 0xa8a896), (0.52, 0x858772), (0.66, 0x5f624a), (0.82, 0x444832), (1.0, 0x2c3022)],
    band=(0xb08a88, 0.25), gill=(0xb98a86, 0.35), black=(200, 0.63), parr=(8, 0x2c3a48, 0.8),
    dorsal=(0x605d48, 0x7c7458, 0.35, False), paired=(0xb08a4a, 0xcfae72, 0.0, False), anal=(0xb08a50, 0xcfae78, 0.0, True),
    tail=(0x5a5844, 0x70684e, 0.0, False), adipose=(0x55543a, 0x7a6038))
FISH = {
    'nijimasu': NIJIMASU,
    'yamame': YAMAME,
    # アマゴ: ヤマメに朱点
    'amago': dict(YAMAME, dots=[(85, 0.25, 0.9, 0xc81e08, 0.36, 0.84)]),
    # イワナ: 黒点なし、背と脇に白っぽい点、腹は橙がかり、ヒレの前のふちが白い
    'iwana': dict(
        NIJIMASU, len=0.30, depth=0.88, width=1.02, eye=1.15, mouth=0.13, fork=0.08,
        base=[(0.0, 0xdcc9a4), (0.22, 0xcbb287), (0.36, 0x94825c), (0.50, 0x665c42), (0.66, 0x4a4432), (0.82, 0x363226), (1.0, 0x25231b)],
        band=(0x8a6a4a, 0.15), gill=(0x9a7a58, 0.25), black=None,
        dots=[(95, 0.27, 0.75, 0x9c9478, 0.34, 0.97), (110, 0.22, 0.45, 0xb8701c, 0.26, 0.5)],
        dorsal=(0x4c4632, 0x6a6048, 0.0, False), paired=(0xa8602c, 0xbf7a3e, 0.0, True), anal=(0xa8602c, 0xbf7a3e, 0.0, True),
        tail=(0x4a4430, 0x655638, 0.0, False), adipose=(0x443f2d, 0x5a5038)),
}
ID = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else 'nijimasu'
P = FISH[ID]


def lin(c):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f((c >> s & 255) / 255) for s in (16, 8, 0)) + (1,)


# ---------- 体の形（体長を 1 とした断面表。t=0 が吻の先、t=1 が尾の付け根） ----------
T = [0, .015, .05, .10, .16, .25, .35, .45, .55, .65, .75, .85, .93, 1]
TOP = [0, .024, .046, .064, .078, .096, .106, .106, .097, .083, .068, .055, .046, .032]
BOT = [0, .018, .040, .060, .074, .098, .114, .118, .110, .094, .074, .057, .048, .034]
HW = [0, .018, .036, .048, .057, .064, .067, .066, .060, .051, .040, .028, .016, .002]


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
    z = curve(TOP if s > 0 else BOT, t) * k * P['depth'] * spow(s, 2 / 2.4)
    x = curve(HW, t) * k * P['width'] * spow(c, 2 / 2.4)
    y = t - 0.5 + 0.022 * max(0, (t - 0.9) / 0.1) ** 2 * (1 - s * s)  # 尾の付け根は後ろへ丸くふくらむ
    return Vector((x * L, y * L, z * L))


# ---------- 部品づくり ----------
root = bpy.data.objects.new('fish_' + ID, None)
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


def calc(nt, op, a, b=0.0):
    n = node(nt, 'ShaderNodeMath', operation=op)
    for i, v in enumerate((a, b)):
        nt.links.new(v, n.inputs[i]) if isinstance(v, bpy.types.NodeSocket) else setattr(n.inputs[i], 'default_value', v)
    return n.outputs[0]


def mul(nt, a, b):
    return calc(nt, 'MULTIPLY', a, b)


def spots(nt, scale, lo, hi):
    tc = node(nt, 'ShaderNodeTexCoord').outputs['Object']
    n = node(nt, 'ShaderNodeTexNoise', noise_dimensions='3D', noise_type='FBM')
    n.inputs['Scale'].default_value, n.inputs['Detail'].default_value, n.inputs['Roughness'].default_value = scale, 3, 0.55
    nt.links.new(tc, n.inputs['Vector'])
    return ramp(nt, n.outputs['Fac'], [(lo, 0.0), (hi, 1.0)])


def dots(nt, scale, radius, rate):
    """丸い点。升目ごとに1つ、rate の割合だけ出す"""
    vo = node(nt, 'ShaderNodeTexVoronoi')
    vo.inputs['Scale'].default_value = scale
    nt.links.new(node(nt, 'ShaderNodeTexCoord').outputs['Object'], vo.inputs['Vector'])
    rnd = node(nt, 'ShaderNodeSeparateColor')
    nt.links.new(vo.outputs['Color'], rnd.inputs[0])
    return mul(nt, ramp(nt, vo.outputs['Distance'], [(radius * 0.75, 1.0), (radius, 0.0)]), calc(nt, 'LESS_THAN', rnd.outputs[0], rate))


def parr(nt, dv, tl, count):
    """体の横に並ぶ小判形の模様（パーマーク）"""
    no = node(nt, 'ShaderNodeTexNoise')  # ふちと並びを少しゆらす
    no.inputs['Scale'].default_value = 22
    nt.links.new(node(nt, 'ShaderNodeTexCoord').outputs['Object'], no.inputs['Vector'])
    wob = calc(nt, 'SUBTRACT', no.outputs['Fac'], 0.5)
    x = calc(nt, 'ADD', mul(nt, calc(nt, 'SUBTRACT', tl, 0.22), count / 0.76), mul(nt, wob, 0.9))
    u = calc(nt, 'DIVIDE', calc(nt, 'SUBTRACT', calc(nt, 'FRACT', x), 0.5), 0.33)
    v = calc(nt, 'DIVIDE', calc(nt, 'ADD', calc(nt, 'SUBTRACT', dv, 0.52), mul(nt, wob, 0.12)), 0.27)
    d = calc(nt, 'SQRT', calc(nt, 'ADD', mul(nt, u, u), mul(nt, v, v)))
    return mul(nt, ramp(nt, d, [(0.7, 1.0), (1.0, 0.0)]), ramp(nt, tl, [(0.21, 0.0), (0.23, 1.0), (0.97, 1.0), (0.98, 0.0)]))


def body_mat():
    m, nt, b = new_mat('fish_body')
    dv, tl = attr(nt, 'dv'), attr(nt, 'tl')
    base = ramp(nt, dv, P['base'])
    band = mul(nt, ramp(nt, dv, [(0.36, 0.0), (0.48, 1.0), (0.60, 0.0)]),
               ramp(nt, tl, [(0.18, 0.0), (0.30, P['band'][1]), (0.85, P['band'][1]), (1.0, P['band'][1] / 3)]))  # 薄い赤紫の帯
    col = mix(nt, base, P['band'][0], band)
    gill = mul(nt, ramp(nt, tl, [(0.09, 0.0), (0.13, P['gill'][1]), (0.185, P['gill'][1]), (0.20, 0.0)]),
               ramp(nt, dv, [(0.22, 0.0), (0.38, 1.0), (0.62, 1.0), (0.75, 0.0)]))  # エラぶたの赤み
    col = mix(nt, col, P['gill'][0], gill)
    if P['parr']:
        col = mix(nt, col, P['parr'][1], mul(nt, parr(nt, dv, tl, P['parr'][0]), P['parr'][2]))
    if P['black']:
        scale, lo = P['black']
        sp = mul(nt, spots(nt, scale, lo, lo + 0.015), mul(nt, ramp(nt, dv, [(0.36, 0.0), (0.52, 1.0)]),
                                                           ramp(nt, tl, [(0.02, 0.4), (0.20, 1.0)])))
        col = mix(nt, col, 0x101208, sp)
    for scale, radius, rate, c, lo, hi in P['dots']:
        area = mul(nt, ramp(nt, dv, [(lo, 0.0), (lo + 0.06, 1.0), (hi - 0.02, 1.0), (hi, 0.0)]), ramp(nt, tl, [(0.17, 0.0), (0.24, 1.0)]))
        col = mix(nt, col, c, mul(nt, mul(nt, dots(nt, scale, radius, rate), area), 0.85))
    col = mix(nt, col, P['tail'][0], ramp(nt, tl, [(0.95, 0.0), (1.0, 0.85)]))  # 尾びれの色へなじませる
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


def fm(part, rays, alpha):
    base, tip, spot, edge = P[part]
    return fin_mat('fish_' + part, base, tip, rays, spot, edge, alpha)


M_DORSAL, M_PAIRED, M_ANAL, M_TAIL = fm('dorsal', 14, 0.8), fm('paired', 14, 0.85), fm('anal', 10, 0.85), fm('tail', 24, 0.9)
M_ADIPOSE = fin_mat('fish_adipose', *P['adipose'], 2, alpha=0.95)


def rnd(s, front=0.35, back=0.35):
    """ヒレの先の前後の角を丸める"""
    arc = lambda x: math.sqrt(1 - (1 - min(1.0, x)) ** 2)
    return (0.6 + 0.4 * arc(s / front)) * (0.55 + 0.45 * arc((1 - s) / back))


# 背びれ
fin('dorsal', fan(lambda s: surf(0.385 + 0.12 * s, math.pi / 2) - Vector((0, 0, 0.004)),
                  lambda s: Vector((0, 0.45, 1)).normalized(),
                  lambda s: 0.11 * L * (1 - 0.6 * s) * rnd(s)), 48, 8, M_DORSAL)
# あぶらびれ
fin('adipose', fan(lambda s: surf(0.855 + 0.03 * s, math.pi / 2) - Vector((0, 0, 0.002)),
                   lambda s: Vector((0, 0.5, 1)).normalized(),
                   lambda s: 0.03 * L * math.sin(math.pi * (0.1 + 0.8 * s))), 8, 4, M_ADIPOSE)
# しりびれ
fin('anal', fan(lambda s: surf(0.765 + 0.08 * s, -math.pi / 2) + Vector((0, 0, 0.004)),
                lambda s: Vector((0, 0.45, -1)).normalized(),
                lambda s: 0.10 * L * (1 - 0.5 * s) * rnd(s)), 40, 8, M_ANAL)
for sgn in (1, -1):
    mir = sgn < 0
    # むなびれ
    fin('pectoral', fan(lambda s: surf(0.215, -math.radians(48 + 24 * s)) - Vector((0.002, 0, 0)),
                        lambda s: Vector((0.35, 1.0, -0.2 - 0.25 * s)).normalized(),
                        lambda s: 0.10 * L * (0.62 + 0.38 * math.sin(math.pi * (0.2 + 0.7 * s)))), 16, 8, M_PAIRED, mir)
    # はらびれ
    fin('pelvic', fan(lambda s: surf(0.50 + 0.035 * s, -math.radians(70)) - Vector((0.002, 0, 0)),
                      lambda s: Vector((0.3, 0.8, -0.5)).normalized(),
                      lambda s: 0.085 * L * (1 - 0.45 * s) * rnd(s)), 32, 8, M_PAIRED, mir)


# 尾びれ（ゆるく二股。付け根は尾の筒に少しもぐらせる）
def tail(s, r):
    z = 2 * s - 1
    root = 0.04 * L
    return Vector((0, L / 2 - 0.03 + r * 0.17 * L * (1 - P['fork'] + P['fork'] * abs(z) ** 1.6),
                   z * (root + r ** 0.6 * (0.14 * L - root)) * (1 - 0.12 * r * abs(z) ** 4)))  # 早く広がる幅広の尾、角は少し丸く


fin('caudal', tail, 24, 10, M_TAIL)

# ---------- 目・鼻・口・エラ ----------
EYE_T, EYE_TH = 0.10, math.radians(20)
for sgn in (1, -1):
    p = surf(EYE_T, EYE_TH)
    out = (surf(EYE_T, EYE_TH + 0.05) - p).cross(p - surf(EYE_T - 0.01, EYE_TH)).normalized()  # 体の面の向き
    out *= math.copysign(1, out.x)
    c = p - out * 0.0012 * P['eye']
    c.x, out.x = sgn * c.x, sgn * out.x
    for name, rad, off, m in (('iris', 0.0105 * P['eye'], 0, solid('iris', 0xc9a24a, 0.3, 0.7)),
                              ('pupil', 0.0066 * P['eye'], 0.0024 * P['eye'], solid('pupil', 0x050505, 0.1)),
                              ('cornea', 0.0108 * P['eye'], 0, None)):
        b = bmesh.new()
        bmesh.ops.create_uvsphere(b, u_segments=32, v_segments=16, radius=rad)
        bmesh.ops.scale(b, vec=(1, 1, 0.45), verts=b.verts)  # 平たくして体の面に沿わせる
        bmesh.ops.rotate(b, matrix=out.to_track_quat('Z', 'Y').to_matrix(), verts=b.verts)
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
    tube('mouth', [S_(0.008 + P['mouth'] * u / 20, math.radians(-10 - 10 * u / 20)) for u in range(21)], 0.0013, solid('mouth', 0x2a1613, 0.5))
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
    S.render.filepath = os.path.join(MODELS, 'preview_fish_%s_%s.png' % (ID, name))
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
DRAFT = os.environ.get('FISH_DRAFT') == '1'  # 途中の確認用に、半分の大きさで速く撮る
S.render.resolution_percentage = 50 if DRAFT else 100
S.cycles.samples, S.cycles.use_denoising = 12 if DRAFT else 64, True
S.view_settings.view_transform = 'Standard'
if os.environ.get('FISH_NO_RENDER') != '1':
    shoot('side', (1.7, 0, 0.06), (0, 0, 0))
    shoot('three_quarter', (1.0, -1.15, 0.5), (0, 0.02, 0))
root.scale = [P['len'] / L] * 3  # 撮り終えてから実物の大きさにする
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MODELS, 'fish_%s.blend' % ID))
