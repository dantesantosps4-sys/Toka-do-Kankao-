# rig7: olhos (ossos eyeL/R para olhar) + palpebras (calotas esfericas, ossos lidL/R) sobre rigged6.blend -> rigged7.blend
import bpy,bmesh,numpy as np,math,mathutils
bpy.ops.wm.open_mainfile(filepath='rigged6.blend')
o=bpy.data.objects['Mascote'];me=o.data;arm=bpy.data.objects['MascoteRig']
co=np.array([v.co[:] for v in me.vertices]);col=np.load('vcol.npy')
EC={'L':(-.058,-.118,.731),'R':(.056,-.118,.731)}
LID_R=.045;THETA=math.radians(60);OPEN=-110.0
# cor/UV da pele escura em volta dos olhos
uvl=me.uv_layers.active.data
vuv={}
for l in me.loops: vuv.setdefault(l.vertex_index,uvl[l.index].uv.copy())
d=np.minimum(np.hypot(co[:,0]+.058,co[:,2]-.731),np.hypot(co[:,0]-.056,co[:,2]-.731))
ring=np.nonzero((d>.034)&(d<.06)&(co[:,1]<-.1)&(co[:,1]>-.2))[0]
dark=ring[(col[ring].sum(1)<.9)&(col[ring].sum(1)>.12)&(col[ring].max(1)-col[ring].min(1)<.12)]
med=np.median(col[dark],axis=0);pick=dark[np.argmin(np.abs(col[dark]-med).sum(1))]
print('pele escura: cor',med.round(3),'verts',len(dark),'uv',tuple(vuv[pick]))
UV=vuv[pick]
# bones
bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT');E=arm.data.edit_bones
for s,(cx,cy,cz) in EC.items():
    for nm,ln in(('eye',.03),('lid',.03)):
        b=E.new(nm+s);b.head=(cx,cy,cz);b.tail=(cx,cy-ln,cz);b.parent=E['head'];b.use_connect=False;b.use_deform=True
bpy.ops.object.mode_set(mode='OBJECT')
# calotas
bm=bmesh.new();bm.from_mesh(me);uv=bm.loops.layers.uv.active;dl=bm.verts.layers.deform.new() if not bm.verts.layers.deform.active else bm.verts.layers.deform.active
vg={g.name:g.index for g in o.vertex_groups}
for nm in('lidL','lidR','eyeL','eyeR'):
    if nm not in vg: vg[nm]=o.vertex_groups.new(name=nm).index
NR,NL=10,28
for s,(cx,cy,cz) in EC.items():
    C=mathutils.Vector((cx,cy,cz));rot=mathutils.Matrix.Rotation(math.radians(OPEN),3,'X')
    rings=[]
    for i in range(NR+1):
        th=THETA*i/NR;ring=[]
        for j in range(NL if i>0 else 1):
            ph=2*math.pi*j/NL
            p=mathutils.Vector((LID_R*math.sin(th)*math.cos(ph),-LID_R*math.cos(th),LID_R*math.sin(th)*math.sin(ph)))
            v=bm.verts.new(C+rot@p);v[dl][vg['lid'+s]]=1.0;ring.append(v)
        rings.append(ring)
    def face(vs):
        f=bm.faces.new(vs)
        for l in f.loops: l[uv].uv=UV
        return f
    for j in range(NL): face([rings[0][0],rings[1][j],rings[1][(j+1)%NL]])
    for i in range(1,NR):
        for j in range(NL): face([rings[i][j],rings[i][(j+1)%NL],rings[i+1][(j+1)%NL],rings[i+1][j]][::-1])
bm.normal_update()
# normais para fora do centro do olho
for f in bm.faces:
    pass
bm.to_mesh(me);bm.free()
# olhar: peso do globo (domo frontal) nos ossos eye*, vindo da cabeca
co=np.array([v.co[:] for v in me.vertices])
sstep=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
nface=0
for s,(cx,cy,cz) in EC.items():
    dxz=np.hypot(co[:,0]-cx,co[:,2]-cz);idx=np.nonzero((dxz<.032)&(co[:,1]<-.115)&(co[:,1]>-.2))[0]
    for i in idx:
        v=me.vertices[i]
        if any(o.vertex_groups[g.group].name.startswith('lid') for g in v.groups): continue
        w=float(1-sstep(dxz[i],.019,.030))
        if w<=1e-3: continue
        hw=0.0
        for g in v.groups:
            if o.vertex_groups[g.group].name=='head': hw=g.weight
        if hw<=0: continue
        take=min(hw,w);o.vertex_groups['head'].add([int(i)],hw-take,'REPLACE');o.vertex_groups['eye'+s].add([int(i)],take,'REPLACE');nface+=1
print('verts de globo ocular',nface)
bpy.ops.wm.save_as_mainfile(filepath='rigged7.blend')
