import bpy,sys,math,mathutils,os
a=sys.argv[sys.argv.index('--')+1:];BL=a[0];OUT=a[1]
bpy.ops.wm.open_mainfile(filepath=BL);exec(open('fk.py').read())
def W(sd,l,y,e,w):
    s=1 if sd=='L' else -1
    return {'shoulder'+sd:(0,s*l,y),'elbow'+sd:(0,s*e,0),'wrist'+sd:(0,s*w,0)}
POSES={'repouso':{},'aberta_cima':{**W('L',75,0,10,10),**W('R',75,0,10,10)},'fechada_baixo':{**W('L',-45,0,0,0),**W('R',-45,0,0,0)},'batida_alta':{**W('L',85,10,25,35),**W('R',85,10,25,35)},'cotovelo':{**W('L',40,10,70,0),**W('R',40,10,70,0)}}
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=8;sc.cycles.device='CPU';sc.render.resolution_x=260;sc.render.resolution_y=240
sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.85,.85,.85,1)
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));sc.collection.objects.link(cam);sc.camera=cam;cam.data.lens=60
for e,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
    l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=e;l.rotation_euler=r;sc.collection.objects.link(l)
os.makedirs(OUT,exist_ok=True)
for pn,vals in POSES.items():
    pose(vals)
    for vn,ang in(('f',0),('b',180),('s',90),('q',-35)):
        t=math.radians(ang);cam.location=(3.0*math.sin(t),-3.0*math.cos(t),.5);cam.rotation_euler=(mathutils.Vector((0,0,.45))-cam.location).to_track_quat('-Z','Y').to_euler()
        sc.render.filepath=f'{OUT}/{pn}_{vn}.png';bpy.ops.render.render(write_still=True)
