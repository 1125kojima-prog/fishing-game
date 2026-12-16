# エリアごとのホテル（国モチーフ）。敷地は全部 14×9m（ゲームの当たり判定と同じ）、入口は正面の中央。
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_common.py'), encoding='utf-8').read())

W, D = 14, 9
F = -D / 2  # 正面の y


def hip_roof(p, w, d, z, rise, color, ridge=0.45, over=0.8, line=0.04):
    """寄棟屋根。ridge はてっぺんの棟の長さ（幅の割合）"""
    bm = bmesh.new()
    x, y, r = w / 2 + over, d / 2 + over, w / 2 * ridge
    b = [bm.verts.new(v) for v in ((-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z))]
    u = [bm.verts.new(v) for v in ((-x, -y, z + 0.18), (x, -y, z + 0.18), (x, y, z + 0.18), (-x, y, z + 0.18))]
    a, c = bm.verts.new((-r, 0, z + rise)), bm.verts.new((r, 0, z + rise))
    bm.faces.new(b)
    for i in range(4):
        bm.faces.new((b[i], b[(i + 1) % 4], u[(i + 1) % 4], u[i]))
    for f in ((u[0], u[1], c, a), (u[1], u[2], c), (u[2], u[3], a, c), (u[3], u[0], a)):
        bm.faces.new(f)
    obj(p, 'hip', bm, [mat(color)], bevel=0.08, line=line)
    for v0, v1 in (((-x, -y), (-r, 0)), ((x, -y), (r, 0)), ((x, y), (r, 0)), ((-x, y), (-r, 0))):
        tube(p, [(*v0, z + 0.2), (*v1, z + rise + 0.02)], 0.11, color)
    tube(p, [(-r - 0.1, 0, z + rise + 0.05), (r + 0.1, 0, z + rise + 0.05)], 0.2, color)


def walls(g, h, color, z=0.0, w=W, d=D, x=0.0):
    box(g, (w, d, h), (x, 0, z + h / 2), color, bevel=0.1, line=0.035)


def windows(g, z, xs, shutter=None, arch=None, sides=True, back=True, d=D):
    for x in xs:
        window(g, (x, -d / 2 - 0.03, z), 0, shutter)
        if arch:  # 丸い上枠
            cyl(g, 0.65, 0.65, 0.12, (x, -d / 2 - 0.02, z + 0.74), arch, 24, (math.radians(90), 0, 0), line=0.015)
            cyl(g, 0.5, 0.5, 0.04, (x, -d / 2 - 0.09, z + 0.74), 0xbfe6ff, 24, (math.radians(90), 0, 0), glow=0.25)
        if back:
            window(g, (x, d / 2 + 0.03, z), math.pi)
    if sides:
        for y in (-2.6, 0, 2.6):
            for sx in (-1, 1):
                window(g, (sx * (W / 2 + 0.03), y, z), sx * math.pi / 2)


def door(g, leaf, frame=0xffffff, h=2.5, y=F):
    box(g, (2.4, 0.14, h + 0.2), (0, y - 0.03, h / 2 + 0.45), frame, bevel=0.06, line=0.02)
    for sx in (-1, 1):
        box(g, (1.0, 0.1, h), (sx * 0.52, y - 0.09, h / 2 + 0.44), leaf, bevel=0.04, line=0.012)
        box(g, (0.66, 0.04, 0.95), (sx * 0.52, y - 0.14, h - 0.25), 0xbfe6ff, bevel=0.015, glow=0.25)
        ball(g, 0.08, (sx * 0.14, y - 0.18, 1.55), 0xf2c94c)
    box(g, (3.2, 1.0, 0.22), (0, y - 0.55, 0.11), 0xd8d2c4, line=0.02)
    box(g, (2.7, 0.6, 0.22), (0, y - 0.35, 0.33), 0xe6e1d6, line=0.015)


def flag(g, at, kind):
    x, y, z = at
    cyl(g, 0.05, 0.05, 3.4, (x, y, z + 1.7), 0xdddddd, 10, line=0.015)
    ball(g, 0.1, (x, y, z + 3.45), 0xf2c94c)
    c = (x + 0.72, y, z + 2.9)

    def part(w, h, dx, dz, color, layer=0, rot=0.0):
        box(g, (w, 0.04 + layer * 0.02, h), (c[0] + dx, c[1], c[2] + dz), color, (0, rot, 0), bevel=0.004)

    stripes = {'it': (0x009246, 0xffffff, 0xce2b37), 'ca': (0xd52b1e, 0xffffff, 0xd52b1e)}
    if kind in stripes:
        for i, col in enumerate(stripes[kind]):
            part(0.44, 0.85, (i - 1) * 0.44, 0, col)
        if kind == 'ca':  # かえでの葉（簡略）
            part(0.22, 0.22, 0, 0.02, 0xd52b1e, 1, math.pi / 4)
            part(0.3, 0.1, 0, 0, 0xd52b1e, 1)
            part(0.05, 0.3, 0, -0.12, 0xd52b1e, 1)
        return
    base = {'jp': 0xffffff, 'ch': 0xd52b1e, 'br': 0x009b3a, 'pf': 0xffffff, 'sc': 0x005eb8}[kind]
    part(1.32, 0.88, 0, 0, base)
    rx = (math.radians(90), 0, 0)
    if kind == 'jp':
        cyl(g, 0.26, 0.26, 0.08, c, 0xbc002d, 24, rx)
    elif kind == 'ch':
        part(0.52, 0.16, 0, 0, 0xffffff, 1)
        part(0.16, 0.52, 0, 0, 0xffffff, 1)
    elif kind == 'br':
        part(0.5, 0.5, 0, 0, 0xfedf00, 1, math.pi / 4)
        cyl(g, 0.2, 0.2, 0.12, c, 0x002776, 24, rx)
    elif kind == 'pf':  # フランス領ポリネシア
        part(1.32, 0.24, 0, 0.32, 0xce1126, 1)
        part(1.32, 0.24, 0, -0.32, 0xce1126, 1)
        cyl(g, 0.18, 0.18, 0.1, c, 0xf7a823, 24, rx)
    else:
        for s in (-1, 1):
            part(1.5, 0.13, 0, 0, 0xffffff, 1, s * math.atan2(0.88, 1.32))


def japan(at):  # 砂浜: 和風旅館
    g = group('hotel_sand', at)
    wood, white, tile = 0x7a4f2e, 0xf6efdf, 0x4a5568
    walls(g, 3.4, white)
    walls(g, 3.0, white, 3.4, W - 1.6, D - 1.6)
    hip_roof(g, W, D, 3.35, 1.0, tile, ridge=0.8, over=0.9)
    hip_roof(g, W - 1.6, D - 1.6, 6.35, 2.6, tile, ridge=0.55, over=1.1)
    for x in [-W / 2 + i * W / 8 for i in range(9)]:  # 柱
        if abs(x) > 0.5:
            box(g, (0.2, 0.2, 3.3), (x, F - 0.02, 1.65), wood, line=0.012)
    for x in (-5.25, -3.5, 3.5, 5.25):  # 格子窓
        box(g, (1.5, 0.08, 1.7), (x, F - 0.04, 1.75), 0xfff3cf, glow=0.3, line=0.015)
        for k in range(-3, 4):
            box(g, (0.07, 0.05, 1.7), (x + k * 0.21, F - 0.11, 1.75), wood, bevel=0.01)
        box(g, (1.55, 0.06, 0.08), (x, F - 0.13, 1.75), wood, bevel=0.01)
    for x in (-4.8, -2.9, -1.0, 1.0, 2.9, 4.8):  # 二階の障子
        y = -(D - 1.6) / 2 - 0.04
        box(g, (1.5, 0.08, 1.5), (x, y, 5.15), 0xfffaf0, glow=0.2, line=0.015)
        for k in (-0.37, 0, 0.37):
            box(g, (0.05, 0.04, 1.5), (x + k, y - 0.06, 5.15), wood, bevel=0.008)
        box(g, (1.5, 0.04, 0.05), (x, y - 0.06, 5.15), wood, bevel=0.008)
    door(g, wood, wood, h=2.3)
    cyl(g, 0.05, 0.05, 2.8, (0, F - 0.35, 2.78), wood, 8, (0, math.radians(90), 0))
    for i, ch in enumerate('ゆ・宿'):  # のれん
        x = (i - 1) * 0.86
        box(g, (0.82, 0.04, 0.95), (x, F - 0.36, 2.28), 0x26427a, bevel=0.01, line=0.012)
        word(g, ch, 0.5, (x, F - 0.4, 2.28), 0xffffff)
    for sx in (-1, 1):  # 提灯
        ball(g, 0.34, (sx * 1.95, F - 0.45, 2.3), 0xe8503a, (1, 1, 1.35), line=0.02)
        for dz in (-0.46, 0.46):
            cyl(g, 0.18, 0.18, 0.1, (sx * 1.95, F - 0.45, 2.3 + dz), 0x2b2b33, 12)
        word(g, '宿', 0.3, (sx * 1.95, F - 0.81, 2.3), 0x2b2b33)
        cyl(g, 0.45, 0.45, 0.5, (sx * 5.9, F - 0.3, 0.25), 0x9a9da8, 8, line=0.02)  # 灯籠
        box(g, (0.55, 0.55, 0.5), (sx * 5.9, F - 0.3, 0.78), 0xfff3b0, glow=0.5, line=0.025)
        cyl(g, 0.65, 0.05, 0.4, (sx * 5.9, F - 0.3, 1.23), 0x8d919c, 4, line=0.025)
    sign(g, 'HOTEL', 5, (0, F + 0.1, 4.85), 0x5a3b22)
    flag(g, (W / 2 + 1.0, F, 0), 'jp')


def swiss(at):  # 渓流: 山小屋シャレー
    g = group('hotel_stream', at)
    wood, dark = 0xb5763f, 0x6e4526
    walls(g, 3.3, 0xfbf6ea)
    walls(g, 3.2, wood, 3.3)
    for z in [3.5 + i * 0.4 for i in range(8)]:
        box(g, (W + 0.06, D + 0.06, 0.06), (0, 0, z), dark, bevel=0.01)
    r = group('roof_turn')
    r.parent, r.rotation_euler = g, (0, 0, math.radians(90))
    gable_roof(r, D, W, 6.5, 3.4, 0x6a4636, wood)
    windows(g, 1.85, (-5.2, -3.2, 3.2, 5.2), shutter=0x3f7f4a)
    windows(g, 4.9, (-5.2, -2.6, 0, 2.6, 5.2), shutter=0xd8503a)
    window(g, (0, F - 0.03, 7.7), 0, shutter=0xd8503a)
    box(g, (W + 0.6, 1.3, 0.18), (0, F - 0.65, 3.45), dark, line=0.025)  # バルコニー
    box(g, (W + 0.6, 0.14, 0.14), (0, F - 1.22, 4.45), dark, line=0.02)
    for i in range(33):
        box(g, (0.22, 0.07, 0.95), (-7.2 + i * 0.45, F - 1.22, 3.95), 0xc98a4b, bevel=0.02, line=0.01)
    for i in range(29):  # ゼラニウム
        ball(g, 0.17, (-6.9 + i * 0.49, F - 1.3, 4.55), 0xe8323a if i % 3 else 0xff7a8a, line=0.01)
    door(g, dark, 0xfbf6ea, h=2.3)
    sign(g, 'HOTEL', 4.6, (0, F - 1.35, 5.3), 0x6e4526)
    box(g, (1.0, 1.0, 2.6), (4.2, 1.0, 8.6), 0x9a9da8, line=0.03)
    flag(g, (W / 2 + 1.0, F, 0), 'ch')


def canada(at):  # 北の湖: 丸太ロッジ
    g = group('hotel_biglake', at)
    log, end, roof = 0x9a6234, 0xe0b074, 0x2f6a4c
    walls(g, 5.8, 0x6e4526, w=W - 0.3, d=D - 0.3)
    for i in range(13):
        z = 0.25 + i * 0.45
        for y in (F + 0.1, -F - 0.1):
            cyl(g, 0.25, 0.25, W + 0.7, (0, y, z), log, 10, (0, math.radians(90), 0), line=0.02)
            for sx in (-1, 1):
                cyl(g, 0.2, 0.2, 0.04, (sx * (W / 2 + 0.37), y, z), end, 10, (0, math.radians(90), 0))
        for x in (-W / 2 + 0.1, W / 2 - 0.1):
            cyl(g, 0.25, 0.25, D + 0.7, (x, 0, z + 0.22), log, 10, (math.radians(90), 0, 0), line=0.02)
    gable_roof(g, W, D, 6.0, 3.0, roof, 0xb5763f)
    y = F - 0.25
    for z, xs in ((1.85, (-5.2, -3.1, 3.1, 5.2)), (4.4, (-5.2, -2.6, 2.6, 5.2))):
        for x in xs:
            window(g, (x, y, z), 0, shutter=0xc0392b)
            window(g, (x, -y, z), math.pi)
    sub = group('porch')
    sub.parent = g
    box(sub, (5.6, 1.1, 0.2), (0, F - 0.6, 3.25), roof, (math.radians(14), 0, 0), line=0.03)
    for sx in (-1, 1):
        cyl(sub, 0.17, 0.17, 3.0, (sx * 2.55, F - 0.85, 1.5), log, 10, line=0.02)
    door(g, 0xc0392b, end, h=2.3, y=y)
    for i in range(14):  # 石の煙突
        box(g, (1.5 - (i % 2) * 0.12, 1.0, 0.7), (W / 2 + 0.7, 1.0, 0.33 + i * 0.68), 0x8d919c if i % 2 else 0x7a7d88, bevel=0.14, line=0.02)
    sign(g, 'HOTEL', 5, (0, F - 0.7, 6.6), 0x2f6a4c)
    for sx in (-1, 1):  # カヌーのパドル
        cyl(g, 0.04, 0.04, 1.8, (sx * 1.75, F - 0.55, 1.9), end, 8, (0, sx * math.radians(28), 0))
        ball(g, 0.24, (sx * 1.33, F - 0.55, 1.1), 0xd52b1e, (0.7, 0.2, 1.4), line=0.012)
    flag(g, (-W / 2 - 1.8, F, 0), 'ca')


def brazil(at):  # アマゾン川: コロニアル様式
    g = group('hotel_amazon', at)
    wall, trim, tile = 0xf7c531, 0xffffff, 0xc4552f
    walls(g, 6.6, wall)
    box(g, (W + 0.2, D + 0.2, 0.6), (0, 0, 0.3), 0x1f8f8a, line=0.025)
    box(g, (W + 0.3, D + 0.3, 0.25), (0, 0, 3.4), trim, line=0.02)
    box(g, (W + 0.4, D + 0.4, 0.35), (0, 0, 6.6), trim, line=0.025)
    hip_roof(g, W, D, 6.75, 2.4, tile, ridge=0.6, over=0.6)
    windows(g, 1.85, (-5.4, -3.3, 3.3, 5.4), shutter=0x1f8f8a, arch=trim)
    windows(g, 4.8, (-5.4, -3.3, -1.1, 1.1, 3.3, 5.4), shutter=0x2a9d5a, arch=trim)
    door(g, 0x1f8f8a, trim, h=2.2)
    cyl(g, 1.2, 1.2, 0.12, (0, F - 0.02, 2.9), trim, 24, (math.radians(90), 0, 0), line=0.02)
    box(g, (8.0, 0.9, 0.14), (0, F - 0.45, 3.55), trim, line=0.02)
    tube(g, [(-4, F - 0.86, 4.35), (4, F - 0.86, 4.35)], 0.06, 0x2b2b33)
    for i in range(33):
        cyl(g, 0.03, 0.03, 0.75, (-4 + i * 0.25, F - 0.86, 3.98), 0x2b2b33, 6)
    sign(g, 'HOTEL', 5.4, (0, F - 0.6, 7.5), 0x1f8f8a)
    for sx in (-1, 1):  # バナナの木
        x = sx * 7.9
        cyl(g, 0.2, 0.13, 2.4, (x, F, 1.2), 0x8a9a4a, 10, line=0.02)
        for k in range(7):
            a = k * 0.9
            ball(g, 0.9, (x + 0.7 * math.cos(a), F + 0.7 * math.sin(a), 2.55), 0x3a9a44, (1, 1, 0.14), line=0.02)
            g.children[-1].rotation_euler = (0, 0.3, a)
    flag(g, (-W / 2 - 2.8, F - 1.0, 0), 'br')


def tahiti(at):  # ビーチ: 茅ぶきのリゾート
    g = group('hotel_tropical', at)
    bamboo, thatch, deck = 0xd9a95f, 0xc7a44e, 0x9a6a3a
    walls(g, 3.5, bamboo)
    for i in range(47):
        for y in (F - 0.02, -F + 0.02):
            cyl(g, 0.1, 0.1, 3.4, (-6.9 + i * 0.3, y, 1.75), 0xe4bd78 if i % 2 else 0xcf9a50, 8)
    hip_roof(g, W, D, 3.4, 2.2, thatch, ridge=0.6, over=1.6)
    hip_roof(g, W * 0.6, D * 0.6, 5.0, 2.8, thatch, ridge=0.35, over=1.0)
    for i in range(52):  # 茅の房
        x = -8.5 + i * 0.335
        cyl(g, 0.02, 0.2, 0.55, (x, F - 1.6, 3.2), 0xb08c3c if i % 2 else thatch, 6)
    for x in (-5.0, -2.9, 2.9, 5.0):
        window(g, (x, F - 0.14, 1.85), 0, shutter=0x17a2b8)
    door(g, 0x17a2b8, deck, h=2.2, y=F - 0.1)
    box(g, (W + 1.2, 1.6, 0.16), (0, F - 0.8, 0.09), deck, line=0.02)
    for sx in (-1, 1):
        for x in (2.7, 7.3):
            cyl(g, 0.14, 0.14, 3.4, (sx * x, F - 0.65, 1.7), deck, 10, line=0.02)
        cyl(g, 0.06, 0.06, 1.7, (sx * 3.6, F - 0.6, 0.85), deck, 8, line=0.012)  # たいまつ
        cyl(g, 0.12, 0.2, 0.3, (sx * 3.6, F - 0.6, 1.85), 0x6e4526, 8, line=0.015)
        ball(g, 0.17, (sx * 3.6, F - 0.6, 2.18), 0xff8a2a, (1, 1, 1.7))
    for i, c in enumerate((0xff5a7a, 0x2fc4e0)):  # サーフボード
        ball(g, 1.0, (-6.6 + i * 0.75, F - 0.6, 1.15), c, (0.3, 0.07, 1.25), line=0.02)
    for i in range(22):  # ハイビスカス
        x = -6.5 + i * 0.62
        if abs(x) > 2.2:
            ball(g, 0.14, (x, F - 1.75, 0.42), 0xff3a6a, line=0.01)
            ball(g, 0.24, (x + 0.2, F - 1.7, 0.25), 0x3a9a44)
    sign(g, 'HOTEL', 4.6, (0, F - 1.8, 4.1), 0x8a5a2b)
    flag(g, (W / 2 + 2.0, F - 1.5, 0), 'pf')


def scotland(at):  # 磯: 石造りの宿
    g = group('hotel_rocks', at)
    stone, slate, red = 0x9c968a, 0x4f5868, 0xb03030
    walls(g, 6.2, stone)
    for row in range(14):  # 石積み
        z = 0.3 + row * 0.44
        for i in range(17):
            x = -6.7 + i * 0.84 + (row % 2) * 0.4
            if x < 6.8 and (i * 7 + row * 3) % 3 == 0:
                box(g, (0.72, 0.1, 0.36), (x, F, z), 0x85807a if (i + row) % 2 else 0xb4ad9e, bevel=0.06)
    gable_roof(g, W, D, 6.2, 3.0, slate, stone)
    windows(g, 1.85, (-5.2, -3.1, 3.1, 5.2), arch=None)
    windows(g, 4.6, (-5.2, -2.6, 0, 2.6, 5.2))
    for x in (-4.2, 0, 4.2):  # 屋根の小窓
        box(g, (1.5, 1.6, 1.4), (x, F + 0.9, 7.4), stone, line=0.025)
        box(g, (0.9, 0.06, 0.85), (x, F + 0.07, 7.4), 0xbfe6ff, glow=0.25, line=0.02)
        for s in (-1, 1):
            box(g, (1.1, 1.95, 0.16), (x + s * 0.46, F + 0.85, 8.38), slate, (0, s * math.radians(34), 0), line=0.025)
    for sx in (-1, 1):
        box(g, (1.1, 1.6, 2.6), (sx * 6.2, 0, 9.0), stone, line=0.03)
        for k in (-0.4, 0.4):
            cyl(g, 0.2, 0.16, 0.5, (sx * 6.2, k, 10.55), 0xc4673a, 10, line=0.02)
    door(g, red, 0xe8e2d4, h=2.3)
    sign(g, 'HOTEL', 4.8, (0, F - 0.35, 3.45), 0x1f3f36)
    for sx in (-1, 1):  # ランタン
        box(g, (0.3, 0.3, 0.45), (sx * 1.75, F - 0.25, 2.3), 0xffdf80, glow=0.6, line=0.04)
        cyl(g, 0.28, 0.04, 0.22, (sx * 1.75, F - 0.25, 2.66), 0x2b2b33, 4)
    flag(g, (W / 2 + 1.0, F, 0), 'sc')


def italy(at):  # 港: 地中海の港町
    g = group('hotel_harbor', at)
    cols = ((0xf2b45a, 7.0), (0xe4705a, 8.4), (0xf6d98a, 6.4))
    for i, (c, h) in enumerate(cols):
        x, w = (i - 1) * W / 3, W / 3
        walls(g, h, c, w=w, x=x)
        box(g, (w + 0.1, D + 0.3, 0.3), (x, 0, h), 0xfff4e0, line=0.02)
        sub = group('roof_%d' % i)
        sub.parent, sub.location = g, (x, 0, 0)
        hip_roof(sub, w, D, h + 0.15, 1.3, 0xc4603a, ridge=0.5, over=0.15, line=0.03)
        for z in [1.85, 4.5] + ([6.8] if h > 8 else []):
            for dx in (-1.1, 1.1):
                if z < 3 and i == 1:
                    continue
                window(g, (x + dx, F - 0.03, z), 0, shutter=0x2f7a5a)
        for z in (3.45,):  # バルコニー
            box(g, (w - 0.8, 0.7, 0.14), (x, F - 0.35, z), 0xfff4e0, line=0.018)
            tube(g, [(x - w / 2 + 0.4, F - 0.68, z + 0.75), (x + w / 2 - 0.4, F - 0.68, z + 0.75)], 0.045, 0x2b2b33)
            for k in range(15):
                cyl(g, 0.022, 0.022, 0.7, (x - w / 2 + 0.45 + k * (w - 0.9) / 14, F - 0.68, z + 0.4), 0x2b2b33, 6)
    for y in (-2.6, 0, 2.6):
        for sx in (-1, 1):
            window(g, (sx * (W / 2 + 0.03), y, 1.85), sx * math.pi / 2, shutter=0x2f7a5a)
    door(g, 0x2f7a5a, 0xfff4e0, h=2.2)
    awning(g, 4.0, (0, F, 3.25), 0x2f7a5a, 1.3)
    sign(g, 'HOTEL', 4.0, (0, F - 0.15, 5.75), 0x1f4f80)
    for x in (-6.4, -2.9, 2.9, 6.4):  # 素焼きの鉢
        cyl(g, 0.24, 0.36, 0.55, (x, F - 0.55, 0.28), 0xc4673a, 12, line=0.02)
        ball(g, 0.42, (x, F - 0.55, 0.85), 0x3a9a44, line=0.02)
        ball(g, 0.14, (x + 0.2, F - 0.9, 0.95), 0xff5a7a)
    flag(g, (-W / 2 - 1.8, F, 0), 'it')


def word(p, text, size, at, color):
    cu = bpy.data.curves.new('word', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude = text, size, 'CENTER', 'CENTER', 0.01
    f = 'C:/Windows/Fonts/yumindb.ttf'
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    cu.materials.append(mat(color))
    o = bpy.data.objects.new('word', cu)
    o.parent, o.location, o.rotation_euler = p, at, (math.radians(90), 0, 0)
    S.collection.objects.link(o)


# 奥の列4棟・手前の列3棟
japan((-33, 14, 0))
swiss((-11, 14, 0))
canada((11, 14, 0))
brazil((33, 14, 0))
tahiti((-22, -12, 0))
scotland((0, -12, 0))
italy((22, -12, 0))
finish('hotels', (0, 1, 2.5), (0, -92, 48), lens=43, size=(2200, 1200))
