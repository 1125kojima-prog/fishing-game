# 船4種: 小型=カヤック / 中型=遊漁船 / 自家用の船（売り物） / 大型=豪華なフィッシングクルーザー。原点は船の中央、船首は -Y。
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_common.py'), encoding='utf-8').read())

X90, Y90 = (math.radians(90), 0, 0), (0, math.radians(90), 0)


def word(p, text, size, at, color, rz=0.0):
    cu = bpy.data.curves.new('word', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude = text, size, 'CENTER', 'CENTER', 0.01
    f = 'C:/Windows/Fonts/yumindb.ttf'
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    cu.materials.append(mat(color))
    o = bpy.data.objects.new('word', cu)
    o.parent, o.location, o.rotation_euler = p, at, (math.radians(90), 0, rz)
    S.collection.objects.link(o)


def width_boat(t, w):  # t: 0=船尾 … 1=船首
    if t < 0.45:
        return w * (0.82 + 0.18 * math.sin(t / 0.45 * math.pi / 2))
    return w * max(0.03, 1 - ((t - 0.45) / 0.55) ** 2.2)


def width_kayak(t, w):
    return w * max(0.03, 1 - abs(2 * t - 1) ** 2.1)


def hull(p, L, W, width, sheer, depth, bottomc, sidec, stripec, deckc, rimc, line=0.025):
    """断面を船尾から船首へ並べた船体（甲板つき）"""
    N = 32
    prof = [(0.0, 0.0), (0.45, 0.04), (0.76, 0.22), (0.90, 0.46), (0.95, 0.62), (0.98, 0.76), (1.0, 0.90), (1.03, 1.0)]
    cols = [mat(c) for c in (bottomc, bottomc, sidec, sidec, stripec, sidec, stripec)]
    mats = list(dict.fromkeys(cols + [mat(deckc), mat(sidec)]))
    bm, rings, edge = bmesh.new(), [], []
    for i in range(N + 1):
        t = i / N
        y, w, z1 = L / 2 - t * L, width(t, W / 2), sheer(t)
        z0 = sheer(0.5) - depth + depth * 0.55 * max(0, (t - 0.72) / 0.28) ** 2
        side = [(w * a, z0 + (z1 - z0) * b) for a, b in prof]
        rings.append([bm.verts.new((x, y, z)) for x, z in [(-x, z) for x, z in reversed(side[1:])] + side])
        edge.append((w * 1.03, y, z1))
    n = len(prof) - 1
    for a, b in zip(rings, rings[1:]):
        for k in range(2 * n):
            bm.faces.new((a[k], a[k + 1], b[k + 1], b[k])).material_index = mats.index(cols[n - 1 - k if k < n else k - n])
        bm.faces.new((a[-1], a[0], b[0], b[-1])).material_index = mats.index(mat(deckc))
    for r in (rings[0], rings[-1]):
        bm.faces.new(r).material_index = mats.index(mat(sidec))
    obj(p, 'hull', bm, mats, line=line)
    for sx in (-1, 1):
        tube(p, [(sx * x, y, z) for x, y, z in edge], W * 0.022, rimc)


def rail(p, L, W, width, sheer, t0, t1, h, color, r=0.028, posts=9):
    for sx in (-1, 1):
        pt = lambda t, dz: (sx * width(t, W / 2) * 0.94, L / 2 - t * L, sheer(t) + dz)
        tube(p, [pt(t0 + (t1 - t0) * i / 24, h) for i in range(25)], r, color)
        for i in range(posts):
            t = t0 + (t1 - t0) * i / (posts - 1)
            tube(p, [pt(t, 0), pt(t, h)], r * 0.8, color)


def rod(p, at, lean, color=0x2b2b33, length=1.5):
    x, y, z = at
    dx, dz = math.sin(lean) * length, math.cos(lean) * length
    tube(p, [(x, y, z), (x + dx, y, z + dz)], 0.018, color)
    cyl(p, 0.035, 0.035, 0.3, (x + dx * 0.08, y, z + dz * 0.08), 0xd9a86a, 8, (0, lean, 0))
    cyl(p, 0.065, 0.065, 0.07, (x + dx * 0.2, y - 0.06, z + dz * 0.2), 0xb8bfcc, 12, Y90, line=0.008)


def kayak(at):
    g = group('boat_kayak', at)
    L, W = 3.0, 0.82
    sheer = lambda t: 0.17 + 0.14 * abs(2 * t - 1) ** 2.5
    hull(g, L, W, width_kayak, sheer, 0.34, 0xf06a1f, 0xff8a2a, 0xffd23a, 0xff9a3a, 0x2b2b33, line=0.018)
    ball(g, 1.0, (0, 0.12, 0.175), 0x2b2b33, (0.31, 0.56, 0.035))  # 座る穴
    ring = [(0.31 * math.cos(a), 0.12 + 0.56 * math.sin(a), 0.215) for a in [i * math.pi / 16 for i in range(33)]]
    tube(g, ring, 0.035, 0x2b2b33)
    box(g, (0.38, 0.1, 0.36), (0, 0.54, 0.34), 0x3a3a52, (math.radians(-12), 0, 0), bevel=0.05, line=0.015)  # 背もたれ
    for y in (-0.85, 0.95):  # ハッチ
        cyl(g, 0.17, 0.17, 0.05, (0, y, 0.19), 0x2b2b33, 24, line=0.012)
    for y0 in (-1.2, -0.68):
        tube(g, [(-0.2, y0, 0.21), (0.2, y0 + 0.2, 0.21)], 0.011, 0x2b2b33)
        tube(g, [(0.2, y0, 0.21), (-0.2, y0 + 0.2, 0.21)], 0.011, 0x2b2b33)
    tube(g, [(-0.95, -0.42, 0.34), (0.95, -0.42, 0.34)], 0.022, 0xdfe4ee)  # ダブルパドル
    for sx in (-1, 1):
        ball(g, 1.0, (sx * 1.13, -0.42, 0.34), 0xffd23a, (0.23, 0.1, 0.022), line=0.012)
    rod(g, (-0.2, 0.82, 0.18), math.radians(-18), length=1.0)


def yugyosen(at):  # 遊漁船
    g = group('boat_yugyo', at)
    L, W = 7.6, 2.4
    sheer = lambda t: 0.55 + 0.6 * max(0, (t - 0.55) / 0.45) ** 2
    hull(g, L, W, width_boat, sheer, 1.0, 0x2f5f8a, 0xf6f8fc, 0x2f7fd0, 0xc4d8d0, 0x2f7fd0, line=0.035)
    # 操舵室（船尾寄り）
    box(g, (1.35, 1.55, 1.3), (0, 1.55, 1.2), 0xf6f8fc, bevel=0.14, line=0.025)
    box(g, (1.55, 1.8, 0.14), (0, 1.5, 1.92), 0x2f7fd0, bevel=0.06, line=0.025)
    box(g, (1.1, 0.06, 0.52), (0, 0.76, 1.42), 0x35607a, bevel=0.02, line=0.012)
    for sx in (-1, 1):
        box(g, (0.06, 1.15, 0.48), (sx * 0.69, 1.55, 1.42), 0x35607a, bevel=0.02, line=0.012)
    # マストとアンテナ、レーダー
    cyl(g, 0.05, 0.035, 1.5, (0, 1.4, 2.7), 0xdfe4ee, 10, line=0.012)
    tube(g, [(-0.5, 1.4, 3.05), (0.5, 1.4, 3.05)], 0.028, 0xdfe4ee)
    cyl(g, 0.24, 0.2, 0.18, (0, 1.95, 2.1), 0xffffff, 20, line=0.018)
    for sx in (-1, 1):
        tube(g, [(sx * 0.5, 2.1, 2.0), (sx * 0.62, 2.3, 3.4)], 0.012, 0x3a3a52)
    # 大漁旗
    box(g, (0.95, 0.03, 0.55), (0.52, 1.4, 3.55), 0xd52b1e, bevel=0.005, line=0.012)
    cyl(g, 0.17, 0.17, 0.05, (0.52, 1.4, 3.55), 0xffd23a, 20, X90)
    word(g, '大漁', 0.17, (0.52, 1.35, 3.55), 0x1f3f80)
    tube(g, [(0, 1.4, 3.3), (0, 1.4, 3.85)], 0.015, 0xdfe4ee)
    # 船尾の帆（スパンカー）
    tube(g, [(0, 3.2, 0.55), (0, 3.2, 3.0)], 0.035, 0x8d96a8)
    bm = bmesh.new()
    bm.faces.new([bm.verts.new(v) for v in ((0, 3.22, 1.35), (0, 4.15, 1.35), (0, 3.22, 2.9))])
    obj(g, 'spanker', bm, [mat(0xf2e8d0)])
    tube(g, [(0, 3.2, 1.35), (0, 4.2, 1.35)], 0.025, 0x8d96a8)
    rail(g, L, W, width_boat, sheer, 0.04, 0.97, 0.45, 0xdfe4ee, posts=12)
    for sx in (-1, 1):
        for y, lean in ((-1.6, 38), (-0.5, 44), (0.6, 36), (2.7, 48)):  # ロッドホルダーと竿
            x = sx * width_boat((L / 2 - y) / L, W / 2) * 0.93
            cyl(g, 0.045, 0.045, 0.22, (x, y, 1.0), 0x2b2b33, 10, (0, sx * math.radians(lean), 0))
            rod(g, (x, y, 1.02), sx * math.radians(lean))
        for y in (-1.0, 0.5, 2.0):  # 緩衝用のタイヤ
            x = sx * (width_boat((L / 2 - y) / L, W / 2) + 0.1)
            tube(g, [(x, y + 0.17 * math.cos(a), 0.3 + 0.17 * math.sin(a)) for a in [i * math.pi / 8 for i in range(17)]], 0.065, 0x2b2b33)
        word(g, '第八みなと丸', 0.2, (sx * 1.27, -0.55, 0.34), 0x1f3f80, sx * math.radians(90))
    for y, c in ((-0.9, 0x2f9ae0), (-0.1, 0xe8503a), (0.45, 0xffffff)):  # クーラー
        box(g, (0.62, 0.42, 0.34), (0.3 if y < 0 else -0.3, y, 0.73), c, bevel=0.07, line=0.018)


def cruiser(at):  # 大型の豪華なクルーザー
    g = group('boat_cruiser', at)
    L, W = 11.0, 3.7
    sheer = lambda t: 0.95 + 0.65 * max(0, (t - 0.5) / 0.5) ** 2
    hull(g, L, W, width_boat, sheer, 1.6, 0x14233f, 0xfdfdff, 0xd8b25a, 0xf4f2ec, 0xd8b25a, line=0.045)
    teak, white, glass, chrome, gold = 0xb5793f, 0xfdfdff, 0x1d3550, 0xe4e9f2, 0xd8b25a
    # 後ろのチーク甲板
    for i in range(17):
        box(g, (0.17, 2.9, 0.03), (-1.52 + i * 0.19, 3.9, 0.965), teak if i % 2 else 0xc48a4e, bevel=0.004)
    box(g, (2.9, 0.8, 0.16), (0, 5.85, 0.2), teak, line=0.025)  # 水浴び用の踏み台
    tube(g, [(0.55, 6.2, 0.3), (0.55, 6.2, -0.1)], 0.03, chrome)
    # 一階の客室
    box(g, (2.7, 3.9, 1.25), (0, 0.35, 1.58), white, bevel=0.35, line=0.035)
    box(g, (2.74, 3.3, 0.55), (0, 0.45, 1.75), glass, bevel=0.2, glow=0.15)
    box(g, (2.2, 0.9, 0.5), (0, -1.75, 1.3), white, bevel=0.3, line=0.03)
    box(g, (1.9, 0.08, 0.66), (0, -1.6, 1.85), glass, (math.radians(-38), 0, 0), glow=0.15)
    box(g, (0.75, 0.08, 1.05), (0, 2.32, 1.5), glass, line=0.02)
    # 二階の操縦席
    box(g, (3.0, 3.7, 0.16), (0, 0.65, 2.28), white, bevel=0.07, line=0.03)
    box(g, (2.2, 2.0, 0.55), (0, 0.0, 2.6), white, bevel=0.24, line=0.03)
    box(g, (1.9, 0.07, 0.45), (0, -0.98, 3.0), glass, (math.radians(-30), 0, 0), glow=0.15)
    for sx in (-1, 1):
        box(g, (0.5, 0.5, 0.18), (sx * 0.45, 0.5, 2.98), 0xf2e2c4, line=0.018)  # いす
        box(g, (0.5, 0.14, 0.55), (sx * 0.45, 0.8, 3.25), 0xf2e2c4, line=0.018)
        tube(g, [(sx * 1.1, 1.5, 2.35), (sx * 1.05, 1.1, 4.1), (0, 1.0, 4.2)], 0.09, white)  # レーダーの柱
        tube(g, [(sx * 1.45, -1.1, 2.4), (sx * 1.45, 2.45, 2.4), (sx * 1.45, 2.45, 2.95), (sx * 1.45, -0.2, 2.95)], 0.032, chrome)
        tube(g, [(sx * 1.4, 1.0, 2.4), (sx * 2.7, 2.6, 5.0)], 0.022, chrome)  # アウトリガー
        rod(g, (sx * 1.35, 5.0, 1.0), sx * math.radians(35), length=2.0)
        rod(g, (sx * 1.6, 3.6, 1.0), sx * math.radians(48), length=2.0)
        for k in range(4):  # 丸窓
            y = -3.0 + k * 0.55
            t = (L / 2 - y) / L
            cyl(g, 0.15, 0.15, 0.06, (sx * width_boat(t, W / 2) * 0.995, y, 0.66), glass, 20, Y90, line=0.02)
        word(g, 'ORCHID', 0.34, (sx * 1.87, 2.6, 0.45), gold, sx * math.radians(90))
    box(g, (2.5, 1.5, 0.12), (0, 1.0, 4.28), white, bevel=0.05, line=0.03)  # 屋根
    cyl(g, 0.34, 0.28, 0.24, (0, 1.0, 4.47), white, 24, line=0.022)
    cyl(g, 0.03, 0.02, 1.1, (0, 1.4, 4.85), chrome, 8)
    rail(g, L, W, width_boat, sheer, 0.55, 0.985, 0.65, chrome, r=0.035, posts=10)
    rail(g, L, W, width_boat, sheer, 0.02, 0.24, 0.6, chrome, r=0.035, posts=5)
    # 前の甲板の日光浴マット、後ろの釣り用のいす
    for sx in (-1, 1):
        box(g, (0.62, 1.3, 0.16), (sx * 0.36, -2.95, 1.2), 0x2f7fd0, bevel=0.07, line=0.02)
        box(g, (0.55, 0.3, 0.2), (sx * 0.36, -2.4, 1.33), white, bevel=0.09, line=0.018)
    cyl(g, 0.09, 0.14, 0.5, (0, 4.3, 1.2), chrome, 14, line=0.02)
    box(g, (0.62, 0.6, 0.14), (0, 4.3, 1.52), white, line=0.022)
    box(g, (0.62, 0.12, 0.6), (0, 4.02, 1.85), white, line=0.022)


def private_boat(at):  # 自家用の船（港の売り物）。防波堤に横づけするので幅は 2.6m まで
    g = group('boat_private', at)
    L, W = 7.4, 2.6
    sheer = lambda t: 0.62 + 0.5 * max(0, (t - 0.5) / 0.5) ** 2
    hullc, white, teak, glass, chrome, cream, dark = 0x1f7f86, 0xfdfaf2, 0xb5793f, 0x1d3550, 0xe4e9f2, 0xf2e2c4, 0x2b2b33
    hull(g, L, W, width_boat, sheer, 1.05, 0x8a3b2e, hullc, 0xf2b84b, white, white, line=0.035)
    for i in range(11):  # 後ろのチーク甲板
        box(g, (0.18, 2.5, 0.03), (-0.9 + i * 0.18, 2.3, 0.635), teak if i % 2 else 0xc48a4e, bevel=0.004)
    # 操縦席: 台・舵輪・風防・いす・屋根
    box(g, (1.15, 0.8, 0.95), (0, -0.1, 1.08), white, bevel=0.12, line=0.025)
    box(g, (0.85, 0.05, 0.3), (0, 0.31, 1.32), dark, bevel=0.02)
    tube(g, [(0.2 * math.cos(a), 0.42, 1.2 + 0.2 * math.sin(a)) for a in [i * math.pi / 8 for i in range(17)]], 0.022, chrome)
    box(g, (1.2, 0.06, 0.6), (0, -0.36, 1.8), glass, (math.radians(-24), 0, 0), bevel=0.02, line=0.015, glow=0.15)
    box(g, (1.05, 0.5, 0.5), (0, 1.12, 0.88), white, bevel=0.08, line=0.02)
    box(g, (1.05, 0.5, 0.14), (0, 1.12, 1.2), cream, bevel=0.06, line=0.018)
    box(g, (1.05, 0.13, 0.5), (0, 1.36, 1.5), cream, bevel=0.06, line=0.018)
    for sx in (-1, 1):
        tube(g, [(sx * 0.68, -0.35, 0.62), (sx * 0.72, -0.25, 2.62)], 0.035, chrome)
        tube(g, [(sx * 0.68, 1.3, 0.62), (sx * 0.72, 1.25, 2.62)], 0.035, chrome)
    box(g, (1.8, 2.2, 0.13), (0, 0.5, 2.68), hullc, bevel=0.06, line=0.03)
    box(g, (1.5, 1.9, 0.06), (0, 0.5, 2.77), white, bevel=0.025)
    cyl(g, 0.22, 0.18, 0.16, (0, 0.1, 2.88), white, 20, line=0.018)
    tube(g, [(0.6, 1.3, 2.75), (0.66, 1.5, 4.0)], 0.012, dark)
    for x in (-0.6, -0.2, 0.2, 0.6):  # 屋根の後ろの竿立て
        cyl(g, 0.04, 0.04, 0.3, (x, 1.62, 2.75), chrome, 10)
    for x in (-0.6, 0.2):
        rod(g, (x, 1.62, 2.8), math.radians(6 if x > 0 else -6), length=1.6)
    # 船首のクッションと手すり、いかり
    box(g, (1.25, 1.0, 0.24), (0, -1.45, 0.84), cream, bevel=0.1, line=0.02)
    box(g, (0.8, 0.6, 0.24), (0, -2.2, 0.94), cream, bevel=0.1, line=0.02)
    rail(g, L, W, width_boat, sheer, 0.55, 0.98, 0.42, chrome, posts=8)
    cyl(g, 0.07, 0.07, 0.22, (0, -3.2, 1.12), chrome, 12, X90)
    # 船尾: いけす・クーラー・船外機
    box(g, (1.5, 0.5, 0.42), (0, 3.2, 0.83), white, bevel=0.08, line=0.02)
    box(g, (0.6, 0.4, 0.03), (-0.35, 3.2, 1.05), 0x6ec6e6, bevel=0.01)
    box(g, (0.62, 0.42, 0.36), (0.55, 1.95, 0.83), 0xe8503a, bevel=0.07, line=0.018)
    for sx in (-1, 1):
        box(g, (0.44, 0.56, 0.62), (sx * 0.42, 3.98, 1.0), dark, bevel=0.14, line=0.022)
        box(g, (0.46, 0.4, 0.08), (sx * 0.42, 3.98, 0.95), 0xf2b84b, bevel=0.02)
        box(g, (0.18, 0.3, 1.1), (sx * 0.42, 3.95, 0.2), dark, bevel=0.05)
        for y in (-0.9, 0.7, 2.3):  # 防げん材
            x = sx * (width_boat((L / 2 - y) / L, W / 2) * 1.03 + 0.05)
            cyl(g, 0.075, 0.075, 0.42, (x, y, 0.36), white, 12, line=0.012)
            tube(g, [(x, y, 0.55), (x - sx * 0.06, y, 0.68)], 0.012, dark)


def sale_sign(at):  # 売り物の札。買ったら消すので船と別のモデル。原点は船と同じ
    g = group('boat_private_sign', at)
    for y in (-2.05, -0.75):
        cyl(g, 0.035, 0.035, 1.0, (-1.0, y, 1.15), 0x8a5a2b, 8)
    box(g, (0.07, 1.7, 0.72), (-1.0, -1.4, 1.75), 0xd9483b, bevel=0.03, line=0.02)
    for sx in (-1, 1):
        box(g, (0.02, 1.54, 0.56), (-1.0 + sx * 0.035, -1.4, 1.75), 0xfffaf0, bevel=0.005)
        word(g, '売り物', 0.44, (-1.0 + sx * 0.055, -1.4, 1.75), 0xc0392b, sx * math.radians(90))


kayak((5.2, -2.0, 0.14))
yugyosen((1.0, 0.0, 0.3))
cruiser((-5.4, 0.8, 0.5))
private_boat((8.6, 2.0, 0.3))
sale_sign((8.6, 2.0, 0.3))
finish('boats', (1.4, 0.2, 1.2), (19, -20, 12), lens=48, water=True)
