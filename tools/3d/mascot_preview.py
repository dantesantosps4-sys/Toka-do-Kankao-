"""Prévia do mascote (GLB) com Blender (bpy) + Cycles CPU. Uso: python mascot_preview.py entrada.glb saida_prefixo [clip]
Se 'clip' for informado (wave|flap|headturn), cria uma animação de teste sobre o rig e exporta <prefixo>_anim.glb."""
import bpy, sys, math
from mathutils import Vector, Euler
src, out = sys.argv[1], sys.argv[2]; clip = sys.argv[3] if len(sys.argv) > 3 else None
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 1000)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o is not mesh]: bpy.data.objects.remove(o)
sc = bpy.context.scene
cs = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]; mn = Vector((min(c[i] for c in cs) for i in range(3))); mx = Vector((max(c[i] for c in cs) for i in range(3)))
ctr = (mn + mx) / 2; size = (mx - mn).length
sc.render.engine = 'CYCLES'; sc.cycles.samples = 24; sc.cycles.device = 'CPU'; sc.render.resolution_x = 480; sc.render.resolution_y = 600
sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (0.08, 0.08, 0.35, 1)
def cam(name, d):
    bpy.ops.object.camera_add(location=ctr + Vector(d) * size * 1.6); c = bpy.context.object; c.name = name
    c.rotation_euler = (ctr - c.location).to_track_quat('-Z', 'Y').to_euler(); c.data.lens = 60; return c
bpy.ops.object.light_add(type='AREA', location=ctr + Vector((-1.2, -1.5, 1.6)) * size); L = bpy.context.object; L.data.energy = 900 * size * size; L.data.size = size
bpy.ops.object.light_add(type='AREA', location=ctr + Vector((1.5, 0.8, 0.6)) * size); L2 = bpy.context.object; L2.data.energy = 300 * size * size; L2.data.size = size
views = {'frente': (0, -1, 0.15), 'lado': (1, 0, 0.15), 'costas': (0, 1, 0.15)}
def shoot(tag):
    for n, d in views.items():
        c = cam('c_' + n, d); sc.camera = c; sc.render.filepath = f'{out}_{tag}_{n}.png'; bpy.ops.render.render(write_still=True); bpy.data.objects.remove(c)
shoot('rest')
if clip:
    bpy.context.view_layer.objects.active = arm
    pb = arm.pose.bones; FR = 48
    sc.frame_start = 1; sc.frame_end = FR
    def key(name, f, eul):
        b = pb[name]; b.rotation_mode = 'XYZ'; b.rotation_euler = Euler(eul, 'XYZ'); b.keyframe_insert('rotation_euler', frame=f)
    for f in (1, 25, 49):  # ciclo fechado
        pass
    if clip == 'flap':
        for f, a in ((1, 0), (13, .5), (25, 0), (37, .5), (49, 0)):
            key('shoulderL', f, (0, 0, -a)); key('shoulderR', f, (0, 0, a)); key('elbowL', f, (0, 0, -a * .6)); key('elbowR', f, (0, 0, a * .6))
            key('tail1', f, (-a * .25, 0, 0)); key('chest', f, (a * .05, 0, 0))
    elif clip == 'headturn':
        for f, a in ((1, 0), (13, .6), (25, 0), (37, -.6), (49, 0)):
            key('neck', f, (0, 0, a * .6)); key('head', f, (0, 0, a * .6)); key('tail1', f, (0, 0, -a * .3))
    sc.frame_end = 49
    arm.animation_data.action.name = clip
    sc.frame_set(13); shoot('t13')
    for o in [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]: bpy.data.objects.remove(o)
    bpy.ops.export_scene.gltf(filepath=f'{out}_anim.glb', export_format='GLB', export_animations=True, export_skins=True, use_selection=False)
    print('EXPORT', f'{out}_anim.glb')
