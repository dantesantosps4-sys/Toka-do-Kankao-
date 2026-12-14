import bpy,bmesh,numpy as np,math,mathutils,colorsys,json
bpy.ops.wm.open_mainfile(filepath='rigged5.blend')
o=bpy.data.objects['Mascote'];me=o.data;co=np.array([v.co[:] for v in me.vertices])
import scipy.sparse as sp,scipy.sparse.csgraph as cg
e=np.array([[a,b] for a,b in (ed.vertices for ed in me.edges)]);n=len(co)
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n));k,cid=cg.connected_components(A,directed=False)
sel=[]
for c in range(k):
    p=co[cid==c]
    if p[:,1].min()<-0.085 and p[:,2].mean()>0.6 and p[:,2].mean()<0.8 and abs(p[:,0].mean())<0.12: sel.append(c)
print('face comps',len(sel))
for c in sel:
    p=co[cid==c];print(c,len(p),'mean',p.mean(0).round(3),'bbox',(p.max(0)-p.min(0)).round(3))
json.dump([int(c) for c in sel],open('facecomps.json','w'))
# render colored
bm=bmesh.new();bm.from_mesh(me)
vg={}
sc=bpy.context.scene;sc.render.engine='CYCLES';sc.cycles.samples=16;sc.cycles.device='CPU';sc.render.resolution_x=520;sc.render.resolution_y=520
sc.world=bpy.data.worlds.new('w');sc.world.use_nodes=True;sc.world.node_tree.nodes['Background'].inputs[0].default_value=(.9,.9,.9,1)
o.hide_render=True
for i,c in enumerate(sel):
    mesh=bpy.data.meshes.new('c%d'%c);b2=bmesh.new()
    idx=set(np.nonzero(cid==c)[0].tolist());mp={}
    bm.verts.ensure_lookup_table()
    for vi in idx: mp[vi]=b2.verts.new(bm.verts[vi].co)
    for f in bm.faces:
        if f.verts[0].index in idx: b2.faces.new([mp[v.index] for v in f.verts])
    b2.to_mesh(mesh);ob=bpy.data.objects.new('c%d'%c,mesh);sc.collection.objects.link(ob)
    m=bpy.data.materials.new('m%d'%c);m.use_nodes=True;r,g,bb=colorsys.hsv_to_rgb((i*0.137)%1,.8,.9);m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(r,g,bb,1);ob.data.materials.append(m)
# face region extra: show neighbors gray
cam=bpy.data.objects.new('c',bpy.data.cameras.new('c'));cam.data.type='ORTHO';cam.data.ortho_scale=.32;sc.collection.objects.link(cam);sc.camera=cam
for ee,r in((3,(.9,0,.5)),(1.5,(.9,0,-2.5))):
    l=bpy.data.objects.new('l',bpy.data.lights.new('l','SUN'));l.data.energy=ee;l.rotation_euler=r;sc.collection.objects.link(l)
tgt=mathutils.Vector((0,-.1,.72))
for vn,loc in(('s',(3,-.1,.72)),('f',(0,-3,.72)),('q',(-2.1,-2.1,.8))):
    cam.location=loc;cam.rotation_euler=(tgt-cam.location).to_track_quat('-Z','Y').to_euler();sc.render.filepath=f'bk_{vn}.png';bpy.ops.render.render(write_still=True)
