import bpy,numpy as np,bmesh,math
from mathutils import Vector
bpy.ops.wm.open_mainfile(filepath='dec.blend')
o=bpy.data.objects['Mascote']
# remove base (disco do chão): faces planas rente ao chão + ilhas soltas
bm=bmesh.new();bm.from_mesh(o.data);bm.faces.ensure_lookup_table()
bmesh.ops.delete(bm,geom=[f for f in bm.faces if max(v.co.z for v in f.verts)<0.04 and abs(f.normal.z)>0.6],context='FACES')
bmesh.ops.delete(bm,geom=[v for v in bm.verts if not v.link_faces],context='VERTS')
bm.verts.ensure_lookup_table();vis=set();kill=[]
for v in bm.verts:
    if v.index in vis: continue
    st=[v];vis.add(v.index);c=[]
    while st:
        a=st.pop();c.append(a)
        for e in a.link_edges:
            b2=e.other_vert(a)
            if b2.index not in vis: vis.add(b2.index);st.append(b2)
    if max(x.co.z for x in c)<0.05 and len(c)<400: kill+=c
bmesh.ops.delete(bm,geom=kill,context='VERTS');print('ilhas removidas',len(kill))
bm.to_mesh(o.data);bm.free()
co=np.array([v.co[:] for v in o.data.vertices]);print('verts',len(co),'min z',co[:,2].min())
# estimativa das pernas
sel=co[(co[:,2]>0.06)&(co[:,2]<0.16)&(np.abs(co[:,0])<0.16)]
lx=np.median(np.abs(sel[:,0]));print('leg x',lx,'y med',np.median(sel[:,1]))
toe=co[(co[:,2]<0.06)];print('toe y min',toe[:,1].min(),'heel y max',toe[:,1].max())
bpy.ops.object.mode_set(mode='OBJECT') if bpy.context.object else None
arm=bpy.data.objects.new('MascoteRig',bpy.data.armatures.new('MascoteRig'));bpy.context.scene.collection.objects.link(arm)
bpy.context.view_layer.objects.active=arm;arm.select_set(True);bpy.ops.object.mode_set(mode='EDIT')
B={}
def bone(n,h,t,par=None,roll=0):
    e=arm.data.edit_bones.new(n);e.head=h;e.tail=t;e.roll=roll
    if par:e.parent=B[par]
    B[n]=e
lxx=lx
bone('root',(0,0,0),(0,0,.08))
bone('hips',(0,.01,.30),(0,.01,.36),'root')
bone('spine',(0,.01,.36),(0,0,.44),'hips')
bone('chest',(0,0,.44),(0,-.01,.54),'spine')
bone('neck',(0,-.02,.54),(0,-.04,.60),'chest')
bone('head',(0,-.04,.60),(0,-.04,.82),'neck')
for s,n in((-1,'L'),(1,'R')):
    bone('shoulder'+n,(s*.09,0,.485),(s*.27,0,.47),'chest')
    bone('elbow'+n,(s*.27,0,.47),(s*.38,0,.462),'shoulder'+n)
    bone('wrist'+n,(s*.38,0,.462),(s*.49,0,.455),'elbow'+n)
    bone('thigh'+n,(s*lxx,.0,.25),(s*lxx,-.01,.14),'hips')
    bone('foot'+n,(s*lxx,-.01,.14),(s*lxx,-.05,.04),'thigh'+n)
    bone('toe'+n,(s*lxx,-.05,.04),(s*lxx,-.22,.02),'foot'+n)
bone('tail1',(0,.08,.30),(0,.14,.18),'hips')
bone('tail2',(0,.14,.18),(0,.24,.05),'tail1')
bpy.ops.object.mode_set(mode='OBJECT')
# pesos
segs={n:(np.array(b.head),np.array(b.tail)) for n,b in B.items()} if False else None
bn=arm.data.bones;seg={b.name:(np.array(b.head_local),np.array(b.tail_local)) for b in bn}
names=[n for n in seg if n!='root']
def dist(P,a,b):
    ab=b-a;t=np.clip(((P-a)@ab)/(ab@ab),0,1);return np.linalg.norm(P-(a+np.outer(t,ab)),axis=1)
D=np.stack([dist(co,*seg[n]) for n in names],1)
# regras: ossos de asa só para quem está lateral; pernas/ pés só abaixo
x=co[:,0];z=co[:,2]
for j,n in enumerate(names):
    if n[-1] in 'LR' and n[:-1] in('shoulder','elbow','wrist'):
        sgn=-1 if n[-1]=='L' else 1
        D[:,j]=np.where((x*sgn<0.02)|(z<0.33),D[:,j]*6+.2,D[:,j])
    if n[-1] in 'LR' and n[:-1] in('thigh','foot','toe'):
        sgn=-1 if n[-1]=='L' else 1
        D[:,j]=np.where((x*sgn<-0.01)|(z>0.30),D[:,j]*6+.2,D[:,j])
W=1/(D+0.03)**2.5
idx=np.argsort(-W,1)[:,3:];np.put_along_axis(W,idx,0,1)
# componentes rígidas
comp_id=np.zeros(len(co),int)
bm=bmesh.new();bm.from_mesh(o.data);bm.verts.ensure_lookup_table();vis=set();k=0
for v in bm.verts:
    if v.index in vis: continue
    st=[v];vis.add(v.index);c=[]
    while st:
        a=st.pop();c.append(a.index)
        for e in a.link_edges:
            b=e.other_vert(a)
            if b.index not in vis: vis.add(b.index);st.append(b)
    comp_id[c]=k;k+=1
bm.free()
Wn=W/W.sum(1,keepdims=True)
Wc=Wn.copy()
for c in range(k):
    m=comp_id==c
    if m.sum()<4000:
        cen=co[m].mean(0)[None];d=np.stack([dist(cen,*seg[n]) for n in names],1)[0]
        d=d.copy()
        for j,n in enumerate(names):
            if n[-1] in 'LR' and n[:-1] in('shoulder','elbow','wrist'):
                sgn=-1 if n[-1]=='L' else 1
                if cen[0,0]*sgn<0.02 or cen[0,2]<0.33: d[j]=d[j]*6+.2
            if n[-1] in 'LR' and n[:-1] in('thigh','foot','toe'):
                sgn=-1 if n[-1]=='L' else 1
                if cen[0,0]*sgn<-0.01 or cen[0,2]>0.30: d[j]=d[j]*6+.2
        w=1/(d+.03)**2.5;w[np.argsort(-w)[3:]]=0;Wc[m]=w/w.sum()
for j,n in enumerate(names):
    vg=o.vertex_groups.new(name=n)
    for i in np.nonzero(Wc[:,j]>0.01)[0]: vg.add([int(i)],float(Wc[i,j]),'REPLACE')
o.parent=arm;md=o.modifiers.new('Armature','ARMATURE');md.object=arm
bpy.ops.wm.save_as_mainfile(filepath='rigged.blend');print('OK',k,'componentes')
