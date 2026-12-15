import bpy,math,mathutils,sys
bpy.ops.wm.open_mainfile(filepath='rigged8.blend')
o=bpy.data.objects['Mascote'];arm=bpy.data.objects['MascoteRig']
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=24;sc.cycles.device='CPU';sc.render.resolution_x=700;sc.render.resolution_y=700
sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));cam.data.type='ORTHO';cam.data.ortho_scale=.25;sc.collection.objects.link(cam);sc.camera=cam
for ee,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
    l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=ee;l.rotation_euler=r;sc.collection.objects.link(l)
def rot(n,e):
    pb=arm.pose.bones[n];pb.rotation_mode='XYZ';pb.rotation_euler=[math.radians(v) for v in e]
tgt=mathutils.Vector((-.03,-.1,.82))
for tag,pose in(('rest',{}),('idle',{'crestA':(3,0,5),'crestB':(5,0,7)}),('big',{'crestA':(12,0,15),'crestB':(15,0,18)})):
    for p in arm.pose.bones: p.rotation_euler=(0,0,0)
    for b,e in pose.items(): rot(b,e)
    for vn,loc in(('f',(0,-3,.82)),('t',(-.03,-.1,3.5)),('q',(-1.8,-2.2,1.5))):
        cam.location=loc;cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'cr_{tag}_{vn}.png';bpy.ops.render.render(write_still=True)
