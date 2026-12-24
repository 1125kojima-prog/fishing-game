# エリアごとの木（2種類ずつ）。高さ10〜20m（人は1.7m）。原点は根元。
# ゲームでは何千本も並べるので、1本は数百面までにする。下の方は幹だけにして、視界をふさがない。
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_common.py'), encoding='utf-8').read())


def trunk(g, pts, r, color):
    tube(g, pts, r, color)


def taper(g, r1, r2, h, color, z=0.0, seg=7):
    cyl(g, r1, r2, h, (0, 0, z + h / 2), color, seg, bevel=0)


def puff(g, at, r, color, flat=1.0):
    ball(g, r, at, color, (1, 1, flat))


def cone(g, z, r, h, color, x=0.0, y=0.0, seg=9):
    cyl(g, r, 0.02, h, (x, y, z + h / 2), color, seg, bevel=0)


def frond(g, top, a, length, color, droop=0.55, width=0.55):
    """ヤシの葉: 外へ伸びて先が垂れる帯"""
    bm = bmesh.new()
    d, side = Vector((math.cos(a), math.sin(a), 0)), Vector((-math.sin(a), math.cos(a), 0))
    rows = []
    for i in range(5):
        t = i / 4
        c = Vector(top) + d * (length * t) + Vector((0, 0, length * (0.45 * t - droop * t * t)))
        w = width * math.sin(math.pi * (0.12 + 0.86 * t))
        rows.append([bm.verts.new(c + side * w - Vector((0, 0, w * 0.35))), bm.verts.new(c), bm.verts.new(c - side * w - Vector((0, 0, w * 0.35)))])
    for p, q in zip(rows, rows[1:]):
        for k in range(2):
            bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
    obj(g, 'frond', bm, [mat(color)])


def pine_jp():  # 黒松: 曲がった幹と、平たい葉のかたまり
    g = yield 'tree_sand_a'
    trunk(g, [(0, 0, 0), (0.5, 0, 3), (-0.2, 0.2, 6.5), (0.7, 0, 9.5), (0.4, 0, 12)], 0.34, 0x6e4a32)
    for x, y, z, r in ((2.0, 0, 6.8, 1.9), (-2.1, 0.3, 8.6, 2.1), (2.4, -0.3, 10.2, 1.9), (0.3, 0, 12.3, 2.5)):
        trunk(g, [(x * 0.15, 0, z - 1.0), (x, y, z - 0.2)], 0.13, 0x6e4a32)
        puff(g, (x, y, z), r, 0x2f6b45, 0.36)


def sakura():
    g = yield 'tree_sand_b'
    taper(g, 0.45, 0.25, 5.5, 0x6a4a42)
    for x, y, z in ((1.8, 0.4, 6.6), (-1.7, -0.6, 7.0), (0.2, 1.5, 7.6)):
        trunk(g, [(0, 0, 4.2), (x * 0.8, y * 0.8, z - 0.6)], 0.14, 0x6a4a42)
    for x, y, z, r, c in ((0, 0, 9.0, 2.7, 0xffc4d6), (2.3, 0.3, 7.6, 2.0, 0xffaec6), (-2.2, -0.6, 8.0, 2.1, 0xffd6e2), (0.2, 1.8, 8.2, 1.8, 0xffaec6)):
        puff(g, (x, y, z), r, c, 0.8)


def spruce(name, height, snow):
    g = yield name
    taper(g, 0.42, 0.22, height * 0.45, 0x6e4a32)
    n, base = 5, height * 0.27
    step = (height - base) / (n + 0.6)
    for i in range(n):
        r, z = 2.9 - i * 0.45, base + i * step
        cone(g, z, r, step * 1.75, (0x2f6a4a, 0x275c42)[i % 2])
        if snow:
            cone(g, z + step * 0.95, r * 0.47, step * 0.84, 0xf4f8ff)


def birch():
    g = yield 'tree_stream_b'
    taper(g, 0.26, 0.14, 10.0, 0xeeeade)
    for i in range(6):
        z = 1.2 + i * 1.15
        cyl(g, 0.265 - z * 0.012, 0.265 - z * 0.012, 0.1, (0, 0, z), 0x3a3a3a, 7, bevel=0)
    for x, y, z, r, c in ((0, 0, 11.4, 2.0, 0x8fc25a), (1.2, 0.4, 9.7, 1.6, 0x7ab24c), (-1.1, -0.5, 9.0, 1.5, 0xa0cc66)):
        puff(g, (x, y, z), r, c, 1.15)


def maple():
    g = yield 'tree_biglake_b'
    taper(g, 0.5, 0.28, 6.0, 0x6a4a36)
    for x, y, z, r, c in ((0, 0, 9.8, 3.0, 0xd8502a), (2.4, 0.5, 8.0, 2.2, 0xe8802a), (-2.3, -0.4, 8.3, 2.3, 0xc83a2a), (0.3, -1.9, 7.6, 1.9, 0xf0a030)):
        trunk(g, [(0, 0, 4.8), (x * 0.7, y * 0.7, z - 0.8)], 0.15, 0x6a4a36)
        puff(g, (x, y, z), r, c, 0.82)


def kapok():
    g = yield 'tree_amazon_a'
    taper(g, 0.75, 0.42, 13.0, 0x9a8468, seg=8)
    for i in range(4):  # 板根
        a = i * math.pi / 2 + 0.4
        bm = bmesh.new()
        bm.faces.new([bm.verts.new((r * math.cos(a), r * math.sin(a), z)) for r, z in ((0.4, 0), (2.0, 0), (0.55, 3.2))])
        obj(g, 'root', bm, [mat(0x8a7458)])
    for x, y, z, r in ((0, 0, 16.0, 4.2), (3.8, 0.8, 14.0, 2.8), (-3.6, -1.0, 14.3, 3.0), (0.4, 3.0, 13.6, 2.4)):
        trunk(g, [(0, 0, 11.5), (x * 0.8, y * 0.8, z - 0.5)], 0.22, 0x9a8468)
        puff(g, (x, y, z), r, 0x24704a if z > 15 else 0x2f8a46, 0.45)


def palm(name, lean, height, r, leaf, nuts):
    g = yield name
    pts = [(lean * (i / 4) ** 2, 0, height * i / 4) for i in range(5)]
    trunk(g, pts, r, 0xa8845a)
    for i in range(1, 9):
        t = i / 9
        cyl(g, r * 1.18, r * 1.18, 0.12, (lean * t * t, 0, height * t), 0x8a6a46, 7, bevel=0)
    top = pts[-1]
    for i in range(9):
        frond(g, top, i * math.tau / 9 + 0.2, 4.2 if i % 2 else 3.6, leaf[i % 2], droop=0.75 if i % 2 else 0.5)
    if nuts:
        for i in range(3):
            a = i * math.tau / 3
            ball(g, 0.3, (top[0] + 0.38 * math.cos(a), 0.38 * math.sin(a), top[2] - 0.35), 0x7a5a2a)


def pandanus():  # タコノキ: 支柱の根と、剣のような葉の房
    g = yield 'tree_tropical_b'
    for i in range(6):
        a = i * math.tau / 6
        trunk(g, [(1.3 * math.cos(a), 1.3 * math.sin(a), 0), (0, 0, 3.2)], 0.11, 0x9a7a52)
    taper(g, 0.3, 0.24, 3.6, 0x9a7a52, z=2.8)
    for x, y, z in ((2.1, 0.3, 8.4), (-1.9, -0.7, 9.2), (0.1, 1.5, 10.4)):
        trunk(g, [(0, 0, 6.0), (x, y, z)], 0.17, 0x9a7a52)
        for i in range(9):
            frond(g, (x, y, z), i * math.tau / 9, 2.3, (0x5a9a3a, 0x74b04a)[i % 2], droop=0.35, width=0.24)


def scots_pine():
    g = yield 'tree_rocks_a'
    taper(g, 0.4, 0.3, 6.5, 0x5a4a44)
    taper(g, 0.3, 0.14, 6.0, 0xb0663c, z=6.5)
    for x, y, z, r in ((0, 0, 13.0, 2.7), (1.9, 0.4, 11.4, 1.9), (-1.8, -0.3, 10.6, 1.8), (-0.4, 0.8, 12.0, 1.9)):
        trunk(g, [(0, 0, z - 2.0), (x, y, z - 0.2)], 0.11, 0xb0663c)
        puff(g, (x, y, z), r, 0x38684e, 0.42)


def rowan():  # ナナカマド（赤い実）
    g = yield 'tree_rocks_b'
    taper(g, 0.3, 0.18, 6.0, 0x7a6a5e)
    for x, y, z, r in ((0, 0, 8.4, 2.3), (1.4, 0.4, 7.0, 1.6), (-1.4, -0.5, 7.3, 1.7)):
        puff(g, (x, y, z), r, 0x5a8a3e, 0.9)
    for i in range(8):
        a = i * 2.4
        ball(g, 0.22, (2.1 * math.cos(a), 2.1 * math.sin(a), 7.0 + (i % 5) * 0.55), 0xd8322a)


def cypress():
    g = yield 'tree_harbor_a'
    taper(g, 0.25, 0.2, 2.6, 0x6a4a32)
    ball(g, 1.0, (0, 0, 8.0), 0x2e5e3a, (1.25, 1.25, 6.0))
    cone(g, 12.6, 0.62, 2.2, 0x2e5e3a)


def stone_pine():  # カサマツ: 高い幹の上に傘
    g = yield 'tree_harbor_b'
    trunk(g, [(0, 0, 0), (0.35, 0, 4.5), (0.1, 0, 9.0)], 0.36, 0x7a5236)
    for x, y in ((1.9, 0.6), (-1.8, -0.5), (0.3, -1.9), (-0.4, 1.8), (0, 0)):
        trunk(g, [(0.15, 0, 7.6), (x, y, 10.2)], 0.14, 0x7a5236)
        puff(g, (x * 1.25, y * 1.25, 10.8 if x or y else 11.5), 2.3, 0x3f7a40, 0.42)


makers = [pine_jp(), sakura(), spruce('tree_stream_a', 16.0, False), birch(), spruce('tree_biglake_a', 17.0, True), maple(),
          kapok(), palm('tree_amazon_b', 0.6, 13.0, 0.17, (0x2f8a3a, 0x46a24a), False),
          palm('tree_tropical_a', 3.0, 11.5, 0.3, (0x2f9e4a, 0x52bc5e), True), pandanus(), scots_pine(), rowan(), cypress(), stone_pine()]
for i, m in enumerate(makers):  # 2種類ずつ、エリア順に2列で並べる
    name = next(m)
    g = group(name, ((i // 2) * 11 - 33, 0 if i % 2 == 0 else -13, 0))
    try:
        m.send(g)
    except StopIteration:
        pass

person = group('preview_person', (-39.5, -13, 0))  # 大きさの目安（1.7m）
cyl(person, 0.25, 0.25, 1.3, (0, 0, 0.65), 0xe8503a, 12, line=0.03)
ball(person, 0.25, (0, 0, 1.55), 0xf2c8a0, line=0.03)

finish('trees', (0, -5, 7.5), (0, -96, 30), lens=50, size=(2200, 1000))
