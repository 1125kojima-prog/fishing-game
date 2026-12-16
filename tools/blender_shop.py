# 釣具店。日本の町の釣具屋がモデル（「えさ」「つり」の大看板・黄色いのぼり・活きエサ水槽・ロッドスタンド）。
# 敷地は 9×7m（ゲームの当たり判定と同じ）。店名は架空で、実在のメーカーのロゴは使わない。
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_common.py'), encoding='utf-8').read())

W, D, H = 9, 7, 3.9
F = -D / 2
X90 = (math.radians(90), 0, 0)


def word(p, text, size, at, color):
    cu = bpy.data.curves.new('word', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude = text, size, 'CENTER', 'CENTER', 0.012
    cu.space_line = 0.95
    f = 'C:/Windows/Fonts/yumindb.ttf'
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    cu.materials.append(mat(color))
    o = bpy.data.objects.new('word', cu)
    o.parent, o.location, o.rotation_euler = p, at, X90
    S.collection.objects.link(o)


g = group('tackle_shop')
box(g, (W, D, H), (0, 0, H / 2), 0xf1ede2, bevel=0.08, line=0.035)
box(g, (W + 0.15, D + 0.15, 0.35), (0, 0, 0.17), 0x6a7180, line=0.02)
for z in [0.6 + i * 0.3 for i in range(11)]:  # 横張りの外壁の筋
    box(g, (W + 0.03, D + 0.03, 0.025), (0, 0, z), 0xd8d3c4, bevel=0)
gable_roof(g, W, D, H, 1.4, 0x3f6f9a, 0xf1ede2)

# 大看板（黄色地）と店名
box(g, (W + 0.5, 0.25, 1.75), (0, F - 0.55, 4.45), 0xffd21f, bevel=0.06, line=0.035)
box(g, (W + 0.6, 0.4, 0.12), (0, F - 0.55, 5.38), 0x26427a, line=0.02)
word(g, 'つり具・えさ', 1.12, (0.55, F - 0.69, 4.55), 0xc8202a)
word(g, 'みなと釣具店', 0.34, (0.55, F - 0.69, 3.85), 0x26427a)
# 看板の魚のマーク
ball(g, 0.5, (-3.75, F - 0.72, 4.45), 0x2f7fd0, (1.0, 0.2, 0.55), line=0.025)
for s in (-1, 1):
    box(g, (0.38, 0.06, 0.14), (-4.3, F - 0.72, 4.45 + s * 0.14), 0x2f7fd0, (0, s * math.radians(38), 0), bevel=0.02)
ball(g, 0.07, (-3.45, F - 0.85, 4.53), 0x1b1b2b)
for sx in (-1, 1):
    cyl(g, 0.07, 0.07, 1.0, (sx * 3.8, F - 0.2, 4.0), 0x3a3a52, 8, (math.radians(55), 0, 0))
awning(g, 6.4, (0.3, F, 3.3), 0x26427a, 1.2)

# ガラスの引き戸（4枚）と、奥に見える品ぞろえ
box(g, (5.0, 0.06, 2.55), (0.3, F - 0.02, 1.55), 0x2f4152, bevel=0.01, line=0.02)
for z in (0.95, 1.55, 2.15):  # 棚とルアー
    box(g, (4.8, 0.05, 0.05), (0.3, F - 0.07, z), 0xb0905e, bevel=0.008)
    for i in range(19):
        c = (0xff5a3a, 0xf2c94c, 0x3ac08a, 0x4aa3df, 0xff7ab0)[(i + int(z * 3)) % 5]
        ball(g, 0.09, (-1.95 + i * 0.25, F - 0.09, z + 0.14), c, (0.55, 0.3, 1.3))
for i in range(5):
    x = -2.2 + i * 1.25
    box(g, (0.09, 0.09, 2.6), (x, F - 0.14, 1.55), 0xdfe4ee, line=0.012)
for z in (0.3, 2.83):
    box(g, (5.1, 0.12, 0.12), (0.3, F - 0.14, z), 0xdfe4ee, line=0.012)
box(g, (0.95, 0.03, 0.38), (0.93, F - 0.22, 1.85), 0xffffff, line=0.01)
word(g, '営業中', 0.24, (0.93, F - 0.25, 1.85), 0xc8202a)

# エサの自販機（正面左）
x = -3.35
box(g, (1.15, 0.75, 1.95), (x, F - 0.5, 0.98), 0xf4f6fa, line=0.025)
box(g, (0.98, 0.04, 0.85), (x, F - 0.89, 1.3), 0x2f4152, bevel=0.01)
for i in range(9):
    box(g, (0.24, 0.04, 0.2), (x - 0.3 + (i % 3) * 0.3, F - 0.93, 1.02 + (i // 3) * 0.27), (0xff8a5c, 0x8fd06a, 0xf2c94c)[i // 3], bevel=0.02)
box(g, (1.0, 0.04, 0.34), (x, F - 0.9, 1.92 - 0.14), 0xc8202a, bevel=0.02)
word(g, 'つりエサ', 0.2, (x, F - 0.93, 1.78), 0xffffff)
box(g, (0.7, 0.06, 0.18), (x, F - 0.9, 0.45), 0x2b2b33)

# 活きエサの水槽
x = -2.0
box(g, (1.25, 0.75, 0.55), (x, F - 1.35, 0.5), 0x2f7fd0, bevel=0.1, line=0.025)
box(g, (1.08, 0.6, 0.05), (x, F - 1.35, 0.78), 0x6fe3d8, bevel=0.005)
for sx in (-1, 1):
    box(g, (0.08, 0.7, 0.24), (x + sx * 0.5, F - 1.35, 0.12), 0x3a3a52)
for i in range(9):
    ball(g, 0.035 + (i % 3) * 0.012, (x - 0.4 + i * 0.1, F - 1.35 + (i % 2) * 0.18, 0.83), 0xffffff)
box(g, (1.0, 0.04, 0.24), (x, F - 1.75, 0.5), 0xffffff, line=0.01)
word(g, '活きエサ', 0.18, (x, F - 1.78, 0.5), 0x26427a)

# 店頭のロッドスタンド（リールつき）
for z in (0.25, 0.85):
    box(g, (1.55, 0.35, 0.07), (3.55, F - 0.65, z), 0x8a5a2b, line=0.012)
for sx in (-1, 1):
    box(g, (0.09, 0.35, 0.95), (3.55 + sx * 0.76, F - 0.65, 0.48), 0x8a5a2b, line=0.012)
for i in range(8):
    x = 2.92 + i * 0.18
    c = (0xc8202a, 0x26427a, 0x2a9d5a, 0x2b2b33)[i % 4]
    cyl(g, 0.028, 0.028, 0.55, (x, F - 0.65, 0.55), 0xd9a86a, 8)
    cyl(g, 0.018, 0.006, 1.9, (x, F - 0.65, 1.75), c, 6, line=0.008)
    cyl(g, 0.07, 0.07, 0.07, (x, F - 0.76, 0.72), 0xb8bfcc, 12, (0, math.radians(90), 0), line=0.01)
    for z in (1.6, 2.1, 2.55):
        ball(g, 0.028, (x, F - 0.67, z), 0xdfe4ee)

# タモ網（壁に立てかけ）
for x in (4.25, 4.55):
    cyl(g, 0.025, 0.025, 1.9, (x, F - 0.18, 1.0), 0x3a3a52, 8)
    ring = [(x + 0.3 * math.cos(a), F - 0.2, 2.2 + 0.32 * math.sin(a)) for a in [i * math.pi / 10 for i in range(21)]]
    tube(g, ring, 0.03, 0x26427a)
    for a in ring[::2]:
        tube(g, [a, (x, F - 0.19, 2.2)], 0.006, 0xbfe6ff)

# クーラーボックスとバケツ（入口の前はあける）
for i, c in enumerate((0x2f9ae0, 0xe8503a)):
    y = F + 0.4 + i * 0.75
    box(g, (0.85, 0.5, 0.45), (5.0, y, 0.24), c, bevel=0.09, line=0.02)
    box(g, (0.9, 0.55, 0.13), (5.0, y, 0.53), 0xffffff, bevel=0.05, line=0.02)
for i, c in enumerate((0xf2c94c, 0x3ac08a)):
    cyl(g, 0.17, 0.22, 0.38, (3.3 + i * 0.48, F - 1.35, 0.19), c, 16, line=0.015)

# のぼり（黄色・赤・青）
for x, text, bg, fg in ((-5.1, 'つ\nり\nエ\nサ', 0xffd21f, 0xc8202a), (-6.0, '活\nき\nエ\nサ', 0xc8202a, 0xffffff), (5.4, '氷\nあ\nり\nま\nす', 0x2f7fd0, 0xffffff)):
    y = F - 1.2
    cyl(g, 0.035, 0.035, 3.1, (x, y, 1.55), 0xdddddd, 8, line=0.01)
    cyl(g, 0.3, 0.34, 0.2, (x, y, 0.1), 0x3a3a52, 12, line=0.02)
    box(g, (0.68, 0.035, 2.35), (x + 0.38, y, 1.85), bg, bevel=0.01, line=0.015)
    word(g, text, 0.4 if len(text) < 8 else 0.34, (x + 0.38, y - 0.03, 1.85), fg)

# 横の壁の大きな「えさ」看板
box(g, (0.1, 2.6, 1.2), (W / 2 + 0.08, -0.3, 2.5), 0xffd21f, line=0.025)
word(g, 'えさ', 0.95, (W / 2 + 0.16, -0.3, 2.5), 0xc8202a)
g.children[-1].rotation_euler = (math.radians(90), 0, math.radians(90))

finish('tackle_shop', (0, -1.5, 2.3), (9, -21, 7), lens=55)
