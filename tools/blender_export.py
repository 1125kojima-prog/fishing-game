# assets/models/*.blend をゲーム用の js/models.js にする。
# 使い方: blender -b --factory-startup -P tools/blender_export.py
# 一部だけ更新: 末尾に -- boats のように .blend の名前を付ける（ほかのモデルは今の js/models.js のまま）
# 形は色ごとにまとめる。文字はメッシュにせず、位置と内容だけ出す（ゲーム側が同じ明朝体で描く）。
import bpy, os, sys, json, base64
from array import array
from mathutils import Matrix, Vector

assert bpy.app.background
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
C = Matrix(((1, 0, 0), (0, 0, 1), (0, -1, 0)))  # Blender (x,y,z) → three.js (x,z,-y)
b64 = lambda t, v: base64.b64encode(array(t, v).tobytes()).decode()
rnd = lambda v: [round(x, 3) for x in v]
OUT = os.path.join(ROOT, 'js', 'models.js')
only = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
models = json.loads(open(OUT, encoding='utf-8').read().split('root.GameModels = ', 1)[1].split(';\n', 1)[0]) if only else {}

for name in only or ('hotels', 'tackle_shop', 'lighthouse', 'boats', 'trees'):
    bpy.ops.wm.open_mainfile(filepath=os.path.join(ROOT, 'assets', 'models', name + '.blend'))
    lines = {}
    for o in bpy.data.objects:
        for md in o.modifiers:
            if md.name == 'outline':
                lines[o.name], md.show_viewport = md.thickness, False
            elif md.type == 'BEVEL':
                md.segments = 1  # 画面で分からない丸みは省いて軽くする
    for cu in bpy.data.curves:
        if not hasattr(cu, 'body'):
            cu.bevel_resolution, cu.resolution_u = 1, 1
    dg = bpy.context.evaluated_depsgraph_get()
    roots = [o for o in bpy.context.scene.collection.objects if o.type == 'EMPTY' and not o.parent and not o.name.startswith('preview')]
    for root in roots:
        parts, labels = {}, []
        inv = root.matrix_world.inverted()
        for o in root.children_recursive:
            if o.type not in ('MESH', 'CURVE', 'FONT'):
                continue
            mw = inv @ o.matrix_world
            if o.type == 'FONT':
                r = C @ mw.to_3x3().normalized()
                pos = C @ (mw @ Vector((0, 0, o.data.extrude + 0.008)))
                labels.append({'t': o.data.body, 's': round(o.data.size, 3), 'c': int(o.data.materials[0].name[3:9], 16),
                               'm': rnd(list(r.col[0]) + list(r.col[1]) + list(r.col[2]) + list(pos))})
                continue
            ev = o.evaluated_get(dg)
            me = ev.to_mesh()
            me.calc_loop_triangles()
            nm = mw.to_3x3().inverted_safe().transposed()
            normals = me.corner_normals
            for tri in me.loop_triangles:
                mn = me.materials[tri.material_index].name
                key = (int(mn[3:9], 16), int(mn.endswith('_g')), lines.get(o.name, 0))
                verts, index = parts.setdefault(key, ({}, []))
                for li, vi in zip(tri.loops, tri.vertices):
                    p = C @ (mw @ me.vertices[vi].co)
                    n = (C @ (nm @ normals[li].vector)).normalized()
                    v = tuple(round(x * 1000) for x in p) + tuple(round(x * 127) for x in n)
                    index.append(verts.setdefault(v, len(verts)))
            ev.to_mesh_clear()
        models[root.name] = {'parts': [[c, g, round(l, 3), b64('h', [x for v in vs for x in v[:3]]), b64('b', [x for v in vs for x in v[3:]]), b64('I', ix)]
                                       for (c, g, l), (vs, ix) in parts.items()], 'labels': labels}
        print('MODEL', root.name, sum(len(ix) for _, ix in parts.values()) // 3, 'tris')

with open(OUT, 'w', encoding='utf-8', newline='\n') as f:
    f.write('// tools/blender_export.py が作る。手で直さない（形は tools/blender_*.py で直す）。\n')
    f.write('(function (root) { root.GameModels = %s;\n  if (typeof module !== "undefined") module.exports = root.GameModels; })(typeof window !== "undefined" ? window : globalThis);\n'
            % json.dumps(models, ensure_ascii=False, separators=(',', ':')))
