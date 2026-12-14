"""Animações novas do cancão (rig de ave de 16 ossos) feitas com Blender (bpy).
Uso:  python mascot_anims.py ENTRADA.glb SAIDA.glb [PASTA_PREVIAS]
Eixos dos ossos (todos apontam para +Z, roll 0): rx = inclina para frente/trás (X); ry = giro vertical (yaw);
rz = inclina de lado (rola em torno de -Y).  Asa esquerda: rz maior = mais para baixo.  Asa direita: rz maior = mais para cima/fora.
Translação do osso 'root': ly = sobe/desce, lz = para frente."""
import bpy, sys, math
from mathutils import Vector
src, dst = sys.argv[1], sys.argv[2]; prev = sys.argv[3] if len(sys.argv) > 3 else None
FPS = 30; STEP = 2; TAU = 2 * math.pi
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
arm = next(o for o in bpy.data.objects if o.type == 'ARMATURE'); mesh = next(o for o in bpy.data.objects if o.type == 'MESH' and len(o.data.vertices) > 1000)
for o in [o for o in bpy.data.objects if o.type == 'MESH' and o is not mesh]: bpy.data.objects.remove(o)
sc = bpy.context.scene; sc.render.fps = FPS; pb = arm.pose.bones
# o importador deixa deslocamentos/rotações base nos ossos: guarda e aplica os movimentos como deltas sobre eles
BASE_LOC = {b.name: b.location.copy() for b in pb}; BASE_ROT = {b.name: b.rotation_quaternion.to_euler('XYZ') for b in pb}
for b in pb: b.rotation_mode = 'XYZ'
BONES = [b.name for b in pb]
# pose neutra: asa esquerda baixada (o modelo original acena de fábrica), cotovelo levemente dobrado
NEUTRAL = {'shoulderL': (0, 0, 118), 'elbowL': (0, 0, 15)}
d2r = math.radians
def sn(t, D, k=1, ph=0): return math.sin(TAU * (k * t / D - ph))      # -1..1, periódico em D
def sn01(t, D, k=1, ph=0): return (sn(t, D, k, ph) + 1) / 2
def env(t, D, a, b):  # 0..1 suave entre a e b (fração da duração)
    x = max(0, min(1, (t / D - a) / (b - a))); return x * x * (3 - 2 * x)
def pulse(t, D, a, b, c, d): return env(t, D, a, b) * (1 - env(t, D, c, d))

# ---------- clipes: f(t, D) -> {osso: (rx, ry, rz) em graus [+ ('loc', ly, lz)]} ----------
def idle(t, D):
    br = sn(t, D, 1)
    return {'chest': (1.6 * br, 0, 0), 'spine': (-.8 * br, 0, 0), 'neck': (1.2 * sn(t, D, 1, .08), 0, 0), 'head': (-1 * br, 5 * sn(t, D, 1, .2), 2 * sn(t, D, 2)),
            'tail1': (3 * sn(t, D, 1, .12), 4 * sn(t, D, 1, .12), 0), 'tail2': (4 * sn(t, D, 1, .25), 6 * sn(t, D, 1, .25), 0),
            'shoulderR': (0, 0, 1.5 * br), 'elbowL': (0, 0, 2 * sn(t, D, 1, .1))}
def wave(t, D):
    up = pulse(t, D, .0, .22, .82, 1.0); w = sn(t, D, 3, .0) * up
    return {'shoulderL': (0, 0, -(118 - 52) * up + 0), 'elbowL': (0, 0, -15 * up + 24 * w), 'chest': (0, 3 * up, -3 * up), 'spine': (0, 3 * up, 0),
            'neck': (0, 0, -6 * up), 'head': (-2 * up, -8 * up, -8 * up + 2 * w), 'tail1': (0, 6 * w * up, 8 * up), 'tail2': (0, 9 * sn(t, D, 3, .12) * up, 0),
            'root': ('loc', 0.004 * up * abs(w), 0), 'thighL': (3 * up, 0, 0), 'shoulderR': (0, 0, 3 * up)}
def flap(t, D):
    k = 2; a = sn(t, D, k, -.25); a2 = sn(t, D, k, -.12); up = pulse(t, D, 0, .15, .85, 1)
    A = (.5 + .5 * a) * up; B = (.5 + .5 * a2) * up
    return {'shoulderL': (0, 0, -70 * A), 'elbowL': (0, 0, -10 * B), 'shoulderR': (0, 0, 70 * A + 6 * up), 'elbowR': (0, 0, 10 * B),
            'chest': (-4 * a * up, 0, 0), 'spine': (3 * a * up, 0, 0), 'head': (-3 * a * up, 0, 0), 'tail1': (-10 * a * up, 0, 0), 'tail2': (-12 * sn(t, D, k, -.05) * up, 0, 0),
            'root': ('loc', 0.018 * (.5 + .5 * sn(t, D, k, -.1)) * up, 0), 'thighL': (-6 * a * up, 0, 0), 'thighR': (-6 * a * up, 0, 0)}
def nod(t, D):
    n = sn(t, D, 2, -.25); return {'head': (16 * (.5 + .5 * n), 0, 0), 'neck': (7 * (.5 + .5 * sn(t, D, 2, -.32)), 0, 0), 'chest': (2.5 * (.5 + .5 * sn(t, D, 2, -.4)), 0, 0),
            'tail1': (-4 * sn(t, D, 2, -.1), 0, 0), 'shoulderR': (0, 0, 1.5 * n), 'root': ('loc', -0.004 * (.5 + .5 * n), 0)}
def shake(t, D):
    s = sn(t, D, 3, 0); e = pulse(t, D, 0, .1, .9, 1)
    return {'head': (0, 28 * s * e, 3 * s * e), 'neck': (0, 12 * sn(t, D, 3, -.06) * e, 0), 'chest': (0, 4 * sn(t, D, 3, -.12) * e, 0), 'tail1': (0, -8 * sn(t, D, 3, -.2) * e, 0), 'tail2': (0, -12 * sn(t, D, 3, -.3) * e, 0)}
def look(t, D):
    s = sn(t, D, 1, 0); s2 = sn(t, D, 1, -.07)
    return {'head': (-2 + 2 * sn(t, D, 2), 38 * s, 6 * s), 'neck': (0, 14 * s2, 3 * s2), 'chest': (0, 6 * sn(t, D, 1, -.14), 0), 'spine': (0, 3 * sn(t, D, 1, -.2), 0),
            'tail1': (0, -9 * sn(t, D, 1, -.25), 0), 'tail2': (0, -14 * sn(t, D, 1, -.35), 0), 'shoulderR': (0, 0, 4 * (.5 + .5 * s)), 'thighL': (0, 3 * s, 0), 'thighR': (0, 3 * s, 0)}
def hop(t, D):
    c = pulse(t, D, .05, .25, .25, .26); j = pulse(t, D, .25, .45, .55, .75); air = j
    ly = -.035 * (env(t, D, .0, .22) * (1 - env(t, D, .22, .3))) + .085 * math.sin(math.pi * env(t, D, .25, .75)) ** 1 * (1 if .25 < t / D < .75 else 0)
    cr = env(t, D, .0, .22) * (1 - env(t, D, .22, .3)); land = pulse(t, D, .74, .8, .8, 1)
    fl = math.sin(math.pi * env(t, D, .25, .75))
    return {'root': ('loc', ly - .02 * land, 0), 'thighL': (-28 * cr + 20 * fl + 24 * land, 0, 0), 'thighR': (-28 * cr + 20 * fl + 24 * land, 0, 0), 'footL': (22 * cr - 18 * fl, 0, 0), 'footR': (22 * cr - 18 * fl, 0, 0),
            'spine': (14 * cr - 4 * fl + 8 * land, 0, 0), 'chest': (6 * cr - 4 * fl, 0, 0), 'head': (-6 * cr + 6 * fl, 0, 0), 'shoulderL': (0, 0, -48 * fl - 8 * cr), 'shoulderR': (0, 0, 48 * fl + 5 * cr),
            'elbowL': (0, 0, -12 * fl), 'elbowR': (0, 0, 12 * fl), 'tail1': (-14 * fl + 12 * cr, 0, 0), 'tail2': (-16 * math.sin(math.pi * env(t, D, .3, .85)) + 10 * land, 0, 0)}
def walk(t, D):
    s = sn(t, D, 1, 0); c = sn(t, D, 2, .1)
    return {'thighL': (26 * s, 0, 0), 'thighR': (-26 * s, 0, 0), 'footL': (-16 * max(0, -s) + 8 * s, 0, 0), 'footR': (-16 * max(0, s) - 8 * s, 0, 0),
            'root': ('loc', .012 * (.5 + .5 * c), 0), 'hips': (0, 5 * s, 3 * s), 'spine': (-3 + 2 * c, -7 * s, 0), 'chest': (1, -4 * s, 0), 'head': (-2, 8 * s, 0), 'neck': (0, 4 * s, 0),
            'shoulderR': (-12 * s, 0, 3), 'tail1': (-4 + 3 * c, 9 * s, 0), 'tail2': (3 * sn(t, D, 2, .25), 12 * sn(t, D, 1, .12), 0), 'elbowL': (0, 0, 4 * c)}
SGN = 1
def think(t, D):
    u = pulse(t, D, .0, .25, .8, 1); h = sn(t, D, 1, .1)
    return {'shoulderL': (SGN * 70 * u, 0, -(118 - 100) * u), 'elbowL': (SGN * 35 * u, 0, -15 * u + 5 * sn(t, D, 2) * u), 'head': (6 * u, 6 * h * u, 15 * u + 2 * h * u), 'neck': (3 * u, 0, 5 * u), 'chest': (2 * u, 0, 2 * u),
            'tail1': (0, 6 * sn(t, D, 1, .2), 0), 'tail2': (0, 8 * sn(t, D, 1, .32), 0), 'shoulderR': (0, 0, 2 * u), 'thighR': (0, 0, 0)}
def celebrate(t, D):
    u = pulse(t, D, 0, .15, .85, 1); h = max(0, sn(t, D, 2, -.25)) ; fl = sn(t, D, 4, -.1)
    return {'shoulderL': (0, 0, -(118 - 25) * u + 6 * fl * u), 'shoulderR': (0, 0, 130 * u + 6 * fl * u), 'elbowL': (0, 0, -8 * fl * u), 'elbowR': (0, 0, 10 * fl * u),
            'root': ('loc', .06 * h * u, 0), 'thighL': (-18 * h * u, 0, 0), 'thighR': (-18 * h * u, 0, 0), 'footL': (14 * h * u, 0, 0), 'footR': (14 * h * u, 0, 0),
            'head': (-12 * u + 4 * fl * u, 6 * sn(t, D, 2) * u, 0), 'chest': (-5 * u, 0, 0), 'spine': (-3 * u, 0, 0), 'tail1': (-18 * u + 6 * h * u, 0, 0), 'tail2': (-14 * u + 10 * sn(t, D, 4, -.2) * u, 6 * sn(t, D, 2, -.1) * u, 0)}
def bow(t, D):
    b = pulse(t, D, .1, .38, .6, .9)
    return {'spine': (24 * b, 0, 0), 'chest': (10 * b, 0, 0), 'neck': (-10 * b, 0, 0), 'head': (-12 * b, 0, 0), 'shoulderL': (0, 0, -(118 - 105) * b), 'shoulderR': (0, 0, 14 * b),
            'tail1': (-22 * b, 0, 0), 'tail2': (-12 * b, 0, 0), 'thighL': (-10 * b, 0, 0), 'thighR': (-10 * b, 0, 0), 'footL': (6 * b, 0, 0), 'footR': (6 * b, 0, 0), 'root': ('loc', -.012 * b, .0)}
CLIPS = {'idle': (3.0, idle), 'wave': (2.4, wave), 'flap': (1.6, flap), 'nodYes': (1.4, nod), 'shakeNo': (1.4, shake), 'lookAround': (3.2, look), 'hop': (1.3, hop),
         'walk': (1.0, walk), 'think': (3.0, think), 'celebrate': (1.8, celebrate), 'bow': (2.4, bow)}

def apply(name, t, D):
    vals = CLIPS[name][1](t, D)
    for b in pb: b.rotation_euler = BASE_ROT[b.name]; b.location = BASE_LOC[b.name]
    for n, v in NEUTRAL.items(): e = BASE_ROT[n]; pb[n].rotation_euler = (e[0] + d2r(v[0]), e[1] + d2r(v[1]), e[2] + d2r(v[2]))
    for n, v in vals.items():
        if len(v) == 3 and v[0] == 'loc': pb[n].location = BASE_LOC[n] + Vector((0, v[1], v[2])); continue
        e = pb[n].rotation_euler; pb[n].rotation_euler = (e[0] + d2r(v[0]), e[1] + d2r(v[1]), e[2] + d2r(v[2]))

if prev:  # render de prévia
    cs = [mesh.matrix_world @ Vector(c) for c in mesh.bound_box]; mn = Vector((min(c[i] for c in cs) for i in range(3))); mx = Vector((max(c[i] for c in cs) for i in range(3)))
    ctr = (mn + mx) / 2; size = (mx - mn).length
    sc.render.engine = 'CYCLES'; sc.cycles.samples = 8; sc.cycles.device = 'CPU'; sc.cycles.use_denoising = False; sc.render.resolution_x = 200; sc.render.resolution_y = 260
    sc.world = bpy.data.worlds.new('w'); sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.08, .08, .35, 1)
    bpy.ops.object.light_add(type='AREA', location=ctr + Vector((-1.2, -1.5, 1.6)) * size); L = bpy.context.object; L.data.energy = 900 * size * size; L.data.size = size
    bpy.ops.object.light_add(type='AREA', location=ctr + Vector((1.5, .8, .6)) * size); L2 = bpy.context.object; L2.data.energy = 300 * size * size; L2.data.size = size
    bpy.ops.object.camera_add(location=ctr + Vector((0, -1, .12)) * size * 1.7); cam = bpy.context.object; cam.rotation_euler = (ctr - cam.location).to_track_quat('-Z', 'Y').to_euler(); cam.data.lens = 60; sc.camera = cam
    only = sys.argv[4].split(',') if len(sys.argv) > 4 else list(CLIPS)
    for name in only:
        D = CLIPS[name][0]
        for i in range(8):
            apply(name, D * i / 8, D); sc.render.filepath = f'{prev}/{name}_{i}.png'; bpy.ops.render.render(write_still=True)
    sys.exit(0)

# ---------- cria as ações (uma por clipe, em laço: último quadro = primeiro) ----------
if arm.animation_data is None: arm.animation_data_create()
for name, (D, fn) in CLIPS.items():
    act = bpy.data.actions.new(name); act.use_fake_user = True; arm.animation_data.action = act
    n = int(round(D * FPS)); frames = list(range(0, n, STEP)) + [n]
    for f in frames:
        apply(name, (f % n) * 1.0 / FPS, D)
        for b in pb:
            b.keyframe_insert('rotation_euler', frame=f + 1)
            if b.name == 'root': b.keyframe_insert('location', frame=f + 1)
    act.frame_range = (1, n + 1)
arm.animation_data.action = None
for b in pb: b.rotation_euler = BASE_ROT[b.name]; b.location = BASE_LOC[b.name]
bpy.ops.export_scene.gltf(filepath=dst, export_format='GLB', export_animations=True, export_animation_mode='ACTIONS', export_skins=True, export_frame_range=False, export_optimize_animation_size=True)
print('EXPORT', dst, [a.name for a in bpy.data.actions])
