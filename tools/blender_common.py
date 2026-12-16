# 共通の部品。blender_hotels.py / blender_shop.py / blender_boats.py から読み込む。
# 使い方: blender -b --factory-startup -P tools/blender_hotels.py （画面を開いている Blender は触らない）
# 単位は m（ゲームの1ユニット）。正面・船首は -Y（three.js では +Z）。
import bpy, bmesh, math, os
from mathutils import Vector

assert bpy.app.background, 'blender -b で実行する（開いているファイルを消さないため）'
bpy.ops.wm.read_factory_settings(use_empty=True)
S = bpy.context.scene
MODELS = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets', 'models')


def lin(c):
    f = lambda v: v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4
    return tuple(f((c >> s & 255) / 255) for s in (16, 8, 0)) + (1,)


def mat(color, glow=0.0):
    name = 'tw_%06x%s' % (color, '_g' if glow else '')
    m = bpy.data.materials.get(name)
    if m:
        return m
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = lin(color)
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Specular IOR Level'].default_value = 0.15
    if glow:
        b.inputs['Emission Color'].default_value = lin(color)
        b.inputs['Emission Strength'].default_value = glow
    return m


INK = bpy.data.materials.new('tw_ink')
INK.use_nodes = True
INK.use_backface_culling = True
INK.node_tree.nodes.clear()
_e = INK.node_tree.nodes.new('ShaderNodeEmission')
_e.inputs['Color'].default_value = lin(0x1b1b2b)
INK.node_tree.links.new(_e.outputs[0], INK.node_tree.nodes.new('ShaderNodeOutputMaterial').inputs[0])


def group(name, at=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.location = at
    S.collection.objects.link(e)
    return e


def obj(parent, name, bm, mats, bevel=0.0, line=0.0, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    for m in mats:
        me.materials.append(m)
    if smooth:
        me.shade_smooth()
    o = bpy.data.objects.new(name, me)
    o.parent = parent
    S.collection.objects.link(o)
    if bevel:
        md = o.modifiers.new('round', 'BEVEL')
        md.width, md.segments, md.limit_method = bevel, 3, 'ANGLE'
    if line:  # 輪郭線は確認用（ゲーム側は自分で輪郭線を足す）
        me.materials.append(INK)
        md = o.modifiers.new('outline', 'SOLIDIFY')
        md.thickness, md.offset, md.use_flip_normals, md.use_rim = line, 1, True, False
        md.material_offset = len(me.materials) - 1
    return o


def box(p, size, at, color, rot=(0, 0, 0), bevel=0.04, line=0.0, glow=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1)
    bmesh.ops.scale(bm, vec=size, verts=bm.verts)
    o = obj(p, 'box', bm, [mat(color, glow)], min(bevel, min(size) * 0.45), line)
    o.location, o.rotation_euler = at, rot
    return o


def cyl(p, r1, r2, h, at, color, seg=16, rot=(0, 0, 0), line=0.0, glow=0.0, bevel=0.02):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=h)
    o = obj(p, 'cyl', bm, [mat(color, glow)], bevel, line)
    o.location, o.rotation_euler = at, rot
    return o


def ball(p, r, at, color, scale=(1, 1, 1), line=0.0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    o = obj(p, 'ball', bm, [mat(color)], line=line, smooth=True)
    o.location = at
    return o


def tube(p, pts, r, color):
    cu = bpy.data.curves.new('rail', 'CURVE')
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = '3D', r, 2, True
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for q, v in zip(sp.points, pts):
        q.co = (*v, 1)
    cu.materials.append(mat(color))
    o = bpy.data.objects.new('rail', cu)
    o.parent = p
    S.collection.objects.link(o)
    return o


def window(p, at, ry, shutter=None):
    g = group('window')
    g.parent, g.location, g.rotation_euler = p, at, (0, 0, ry)
    box(g, (1.3, 0.14, 1.5), (0, 0, 0), 0xffffff, bevel=0.05, line=0.015)
    box(g, (1.08, 0.04, 1.28), (0, -0.075, 0), 0xbfe6ff, bevel=0, glow=0.25)
    box(g, (0.07, 0.04, 1.28), (0, -0.1, 0), 0xffffff, bevel=0.01)
    box(g, (1.08, 0.04, 0.07), (0, -0.1, 0.12), 0xffffff, bevel=0.01)
    box(g, (1.5, 0.3, 0.12), (0, -0.1, -0.8), 0xffffff, line=0.012)
    if shutter:
        for sx in (-1, 1):
            box(g, (0.34, 0.08, 1.42), (sx * 0.84, -0.04, 0), shutter, line=0.012)


def gable_roof(p, w, d, z, rise, color, wall):
    over, t = 0.55, 0.26
    run = d / 2 + over
    ang = math.atan2(rise, d / 2)
    slope = run / math.cos(ang)
    bm = bmesh.new()  # 妻壁（三角の壁）
    a = [bm.verts.new(v) for x in (-w / 2, w / 2) for v in ((x, -d / 2, z), (x, d / 2, z), (x, 0, z + rise))]
    bm.faces.new(a[:3])
    bm.faces.new(a[3:])
    for i, j in ((0, 1), (1, 2), (2, 0)):
        bm.faces.new((a[i], a[j], a[j + 3], a[i + 3]))
    obj(p, 'gable', bm, [mat(wall)])
    for s in (-1, 1):
        cy, cz = s * run / 2, z + rise - math.tan(ang) * run / 2 + t / 2
        box(p, (w + 2 * over, slope + 0.1, t), (0, cy, cz), color, (-s * ang, 0, 0), bevel=0.08, line=0.035)
        for k in range(1, int(slope / 0.75)):  # 瓦の段
            f = k * 0.75 / slope
            box(p, (w + 2 * over - 0.1, 0.09, 0.06), (0, s * run * f, z + rise - math.tan(ang) * run * f + t / math.cos(ang) + 0.01), color, (-s * ang, 0, 0), bevel=0.025)
    cyl(p, 0.2, 0.2, w + 2 * over + 0.1, (0, 0, z + rise + t), color, 12, (0, math.radians(90), 0), line=0.025)


def awning(p, w, at, color, depth=1.5):
    x, y, z = at
    n = int(w / 0.45)
    for i in range(n):
        c = color if i % 2 == 0 else 0xffffff
        sx = x - w / 2 + (i + 0.5) * w / n
        box(p, (w / n, depth, 0.09), (sx, y - depth / 2 * 0.95, z), c, (math.radians(17), 0, 0), bevel=0.02, line=0.012)
        cyl(p, w / n / 2, w / n / 2, 0.08, (sx, y - depth * 0.93, z - depth * 0.15), c, 14, (math.radians(90), 0, 0), line=0.01)


def sign(p, text, w, at, color):
    box(p, (w, 0.2, w / 4), at, color, bevel=0.09, line=0.03)
    box(p, (w - 0.22, 0.04, w / 4 - 0.22), (at[0], at[1] - 0.1, at[2]), 0xffffff, bevel=0.015)
    box(p, (w - 0.34, 0.04, w / 4 - 0.34), (at[0], at[1] - 0.115, at[2]), color, bevel=0.015)
    cu = bpy.data.curves.new('sign', 'FONT')
    cu.body, cu.size, cu.align_x, cu.align_y, cu.extrude = text, w / 6.2, 'CENTER', 'CENTER', 0.02
    f = 'C:/Windows/Fonts/yumindb.ttf'
    if os.path.exists(f):
        cu.font = bpy.data.fonts.load(f, check_existing=True)
    cu.materials.append(mat(0xffffff))
    o = bpy.data.objects.new('sign_text', cu)
    o.parent, o.location, o.rotation_euler = p, (at[0], at[1] - 0.16, at[2]), (math.radians(90), 0, 0)
    S.collection.objects.link(o)


def finish(name, target, eye, lens=58, size=(1600, 1000), water=False):
    """確認用の地面・光・カメラを足して、画像と .blend を書き出す"""
    env = group('preview_env')
    box(env, (400, 400, 0.2), (0, 0, -0.1), 0x58b4ea if water else 0xa8d88a, bevel=0)
    sun = bpy.data.objects.new('tw_sun', bpy.data.lights.new('tw_sun', 'SUN'))
    sun.data.energy, sun.data.angle, sun.rotation_euler = 2.6, math.radians(8), (math.radians(48), 0, math.radians(32))
    S.collection.objects.link(sun)
    wo = bpy.data.worlds.new('tw_sky')
    wo.use_nodes = True
    bg = next(n for n in wo.node_tree.nodes if n.type == 'BACKGROUND')
    bg.inputs['Color'].default_value, bg.inputs['Strength'].default_value = lin(0xcfeaff), 0.75
    S.world = wo
    cam = bpy.data.objects.new('tw_cam', bpy.data.cameras.new('tw_cam'))
    S.collection.objects.link(cam)
    cam.location = Vector(eye)
    cam.rotation_euler = (Vector(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.lens = lens
    S.camera = cam
    S.view_settings.view_transform = 'Standard'
    S.render.resolution_x, S.render.resolution_y = size
    S.render.filepath = os.path.join(MODELS, 'preview_%s.png' % name)
    bpy.ops.render.render(write_still=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(MODELS, name + '.blend'))
