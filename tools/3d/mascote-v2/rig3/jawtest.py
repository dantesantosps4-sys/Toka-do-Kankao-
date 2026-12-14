import bpy,math,mathutils,sys
blend=sys.argv[-2];tag=sys.argv[-1]
bpy.ops.wm.open_mainfile(filepath=blend)
o=bpy.data.objects['Mascote'];arm=bpy.data.objects['MascoteRig']
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.device='CPU';sc.render.resolution_x=640;sc.render.resolution_y=640
sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));cam.data.type='ORTHO';cam.data.ortho_scale=.30;sc.collection.objects.link(cam);sc.camera=cam
for ee,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
    l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=ee;l.rotation_euler=r;sc.collection.objects.link(l)
tgt=mathutils.Vector((0,-.07,.70))
def rot(name,e):
    pb=arm.pose.bones[name];pb.rotation_mode='XYZ';pb.rotation_euler=[math.radians(v) for v in e]
def shot(fn,view):
    loc={'f':(0,-3,.72),'s':(3,-.1,.72),'q':(-2.1,-2.1,.7)}[view]
    cam.location=loc;cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=fn;bpy.ops.render.render(write_still=True)
cases={'crista_a':{'crestA':(25,0,35),'crestB':(30,0,40)},'crista_b':{'crestA':(-20,0,-30),'crestB':(-25,0,-35)},'crista+giro':{'head':(0,0,30),'crestA':(25,0,35),'crestB':(30,0,40)}}
for k,v in cases.items():
    pass
    for p in arm.pose.bones: p.rotation_euler=(0,0,0)
    for b,e in v.items(): rot(b,e)
    bpy.context.view_layer.update()
    shot(f'jt_{tag}_{k}_f.png','f')
