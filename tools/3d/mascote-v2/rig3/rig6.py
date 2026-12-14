# rig6: corrige rosto/bico: remove vazamento das cristas, rosto rigido na cabeca, bone de mandibula (beakLow)
import bpy,numpy as np,mathutils
import scipy.sparse as sp,scipy.sparse.csgraph as cg
bpy.ops.wm.open_mainfile(filepath='rigged5.blend')
o=bpy.data.objects['Mascote'];me=o.data;arm=bpy.data.objects['MascoteRig']
co=np.array([v.co[:] for v in me.vertices]);n=len(co)
e=np.array([ed.vertices[:] for ed in me.edges])
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n));k,cid=cg.connected_components(A,directed=False)
sstep=lambda x,a,b:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
# 1) bone mandibula
bpy.context.view_layer.objects.active=arm;bpy.ops.object.mode_set(mode='EDIT')
eb=arm.data.edit_bones.new('beakLow');eb.head=(0,-.105,.672);eb.tail=(0,-.20,.652);eb.parent=arm.data.edit_bones['head'];eb.use_connect=False;eb.use_deform=True
bpy.ops.object.mode_set(mode='OBJECT')
gn={g.index:g.name for g in o.vertex_groups}
W=[{gn[g.group]:g.weight for g in v.groups} for v in me.vertices]
# 2) componentes de crista de verdade
crest=np.array([sum(W[i].get('crestA',0)+W[i].get('crestB',0) for i in np.nonzero(cid==c)[0])/max(1,(cid==c).sum()) for c in range(k)])
crest_comp=crest>.5
print('crest comps',int(crest_comp.sum()))
JAW={154,181,78}
leak=0;face=0;jaw=0
for i in range(n):
    w=W[i];c=cid[i];x,y,z=co[i]
    if not crest_comp[c]:
        cr=w.pop('crestA',0)+w.pop('crestB',0)
        if cr>0: leak+=1; w['head']=w.get('head',0)+cr
    if (not crest_comp[c]) and y<-.085 and z>.575:
        s=float(sstep(z,.585,.625)); h=max(w.get('head',0),s)
        oth=sum(v for kk,v in w.items() if kk!='head')
        if oth>1e-9: 
            for kk in list(w):
                if kk!='head': w[kk]*=(1-h)/oth
        else: h=1.0
        w['head']=h; face+=1
    if c in JAW:
        wj=float(sstep(-y,.125,.155)) if c==78 else float(sstep(-y,.10,.125)); tot=sum(w.values()) or 1
        for kk in list(w): w[kk]=w[kk]/tot*(1-wj)
        w['beakLow']=wj; jaw+=1
    W[i]=w
print('crest leaks fixed',leak,'face rigid',face,'jaw verts',jaw)
# aplicar
vg=o.vertex_groups
if 'beakLow' not in vg: vg.new(name='beakLow')
names={g.name:g for g in vg}
for i,v in enumerate(me.vertices):
    for g in list(v.groups): vg[g.group].remove([i])
for i,w in enumerate(W):
    t=sum(w.values())
    if t<=0: continue
    items=sorted(w.items(),key=lambda kv:-kv[1])[:4];t=sum(x for _,x in items)
    for kk,val in items:
        if val/t>1e-4: names[kk].add([i],val/t,'REPLACE')
bpy.ops.wm.save_as_mainfile(filepath='rigged6.blend')
