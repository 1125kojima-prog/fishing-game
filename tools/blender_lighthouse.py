# 灯台（磯）。
import os
exec(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'blender_common.py'), encoding='utf-8').read())

g = group('lighthouse')
cyl(g, 1.15, 0.95, 0.5, (0, 0, 0.25), 0x8d919c, 24, line=0.03, bevel=0.08)
for i in range(6):  # 赤白の塔
    a, b = 0.72 - i * 0.045, 0.72 - (i + 1) * 0.045
    cyl(g, a, b, 0.77, (0, 0, 0.5 + 0.77 * (i + 0.5)), 0xe8503a if i % 2 else 0xffffff, 24, line=0.03, bevel=0)
box(g, (0.5, 0.2, 0.85), (0, -0.66, 0.92), 0x8a5a2b, bevel=0.08, line=0.02)
for z in (2.35, 3.9):
    cyl(g, 0.14, 0.14, 0.1, (0, -(0.72 - (z - 0.5) / 0.77 * 0.045), z), 0xbfe6ff, 16, (math.radians(90), 0, 0), line=0.03, glow=0.25)
cyl(g, 0.8, 0.8, 0.14, (0, 0, 5.19), 0x3a3a52, 24, line=0.025)
tube(g, [(0.76 * math.cos(a), 0.76 * math.sin(a), 5.6) for a in [i * math.pi / 8 for i in range(17)]], 0.025, 0x3a3a52)
for i in range(12):
    a = i * math.pi / 6
    cyl(g, 0.018, 0.018, 0.36, (0.76 * math.cos(a), 0.76 * math.sin(a), 5.43), 0x3a3a52, 6)
cyl(g, 0.36, 0.36, 0.6, (0, 0, 5.56), 0xfff3b0, 16, glow=1.0, line=0.02)
cyl(g, 0.56, 0.06, 0.55, (0, 0, 6.14), 0xe8503a, 24, line=0.03)
ball(g, 0.11, (0, 0, 6.48), 0xf2c94c, line=0.02)

finish('lighthouse', (0, 0, 3.2), (6, -17, 6), lens=58, size=(900, 1200))
