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
# --- PLUG DA NUCA (rig5): a malha original tem um buraco na nuca/gola traseira; fecha com luva elíptica (cores amostradas da própria textura) ---
uvl=bm.loops.layers.uv.active
img=[n.image for n in o.active_material.node_tree.nodes if n.type=='TEX_IMAGE'][0];IW,IH=img.size;IPX=np.array(img.pixels[:]).reshape(IH,IW,4)
def uv_pick(cond,reg):
    best=None;bs=-9
    for f in bm.faces:
        c=f.calc_center_median()
        if not reg(c) or f.calc_area()<2e-6: continue
        u=np.mean([l[uvl].uv[:] for l in f.loops],axis=0);px=IPX[min(IH-1,int(u[1]*IH)),min(IW-1,int(u[0]*IW)),:3]
        sc=cond(px)
        if sc>bs: bs=sc;best=u
    print('cor escolhida',bs);return best
UVW=uv_pick(lambda p:-np.abs(p-np.array([0.66,0.63,0.63])).sum(),lambda c:abs(c.x)<0.1 and 0.58<c.z<0.68 and c.y>-0.02)
UVB=uv_pick(lambda p:p[2]-p[0]*2-p[1]*1.2,lambda c:abs(c.x)<0.2 and 0.40<c.z<0.56 and c.y>0.0)
print('uv plug branco',UVW,'azul',UVB)
# mapeamento planar (x,z)->UV ajustado nos pelos vizinhos, para a luva branca herdar a textura de pelo
fit=[]
for f in bm.faces:
    c=f.calc_center_median()
    if abs(c.x)<0.10 and 0.585<c.z<0.70 and c.y>0.0:
        for l in f.loops:
            p=l.vert.co;fit.append((p.x,p.z,l[uvl].uv[0],l[uvl].uv[1]))
fit=np.array(fit);med=np.median(fit[:,2:],axis=0);keep=np.linalg.norm(fit[:,2:]-med,axis=1)<0.04;fit=fit[keep];print('pontos de ajuste uv',len(fit))
Mx=np.c_[fit[:,0],fit[:,1],np.ones(len(fit))];coef=np.linalg.lstsq(Mx,fit[:,2:],rcond=None)[0]
RZ=[0.44,0.47,0.50,0.53,0.56,0.59,0.62];NS=28
rings=[]
for z in RZ:
    t=min(1,(z-0.44)/0.21);rx=0.052+0.058*(1-t)**1.5;ry=0.026+0.026*(1-t);cy=0.0
    ring=[bm.verts.new((rx*math.cos(2*math.pi*i/NS),cy+ry*math.sin(2*math.pi*i/NS),z)) for i in range(NS)];rings.append(ring)
for a,(r0,r1) in enumerate(zip(rings[:-1],rings[1:])):
    uvc=UVB if RZ[a]<0.545 and UVB is not None else (UVW if UVW is not None else UVB)
    for i in range(NS):
        f=bm.faces.new((r0[i],r0[(i+1)%NS],r1[(i+1)%NS],r1[i]))
        for l in f.loops:
            if uvc is UVW and len(fit)>20: u_=np.array([l.vert.co.x,l.vert.co.z,1.0])@coef;l[uvl].uv=Vector((float(u_[0]),float(u_[1])))
            else: l[uvl].uv=Vector((float(uvc[0]),float(uvc[1])))
bmesh.ops.recalc_face_normals(bm,faces=bm.faces[-NS*(len(RZ)-1):])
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
bone('tfL',(-.03,.12,.20),(-.08,.22,.06),'tail1');bone('tfR',(.03,.12,.20),(.08,.22,.06),'tail1')
bone('crestA',(-.07,-.10,.80),(-.09,-.15,.86),'head');bone('crestB',(-.09,-.15,.86),(-.10,-.20,.90),'crestA')
for s_,n in((-1,'L'),(1,'R')):
    bone('fA'+n,(s_*.36,.03,.455),(s_*.49,.10,.45),'wrist'+n);bone('fB'+n,(s_*.36,-.03,.46),(s_*.49,-.10,.455),'wrist'+n)
    bone('sec'+n,(s_*.27,.045,.465),(s_*.36,.10,.46),'elbow'+n)
bpy.ops.object.mode_set(mode='OBJECT')
# pesos
segs={n:(np.array(b.head),np.array(b.tail)) for n,b in B.items()} if False else None
bn=arm.data.bones;seg={b.name:(np.array(b.head_local),np.array(b.tail_local)) for b in bn}
names=[n for n in seg if n!='root']
def dist(P,a,b):
    ab=b-a;t=np.clip(((P-a)@ab)/(ab@ab),0,1);return np.linalg.norm(P-(a+np.outer(t,ab)),axis=1)
D=np.stack([dist(co,*seg[n]) for n in names],1)
def allowed(n,P):  # P: (N,3)
    ok=np.ones(len(P),bool)
    if n[-1] in 'LR' and (n[:-1] in('shoulder','elbow','wrist','fA','fB')):
        sg=-1 if n[-1]=='L' else 1; ok=(P[:,0]*sg>=0.02)&(P[:,2]>=0.33)
    elif n[-1] in 'LR' and n[:-1] in('thigh','foot','toe'):
        sg=-1 if n[-1]=='L' else 1; ok=(P[:,0]*sg>=-0.01)&(P[:,2]<=0.30)
    elif n.startswith('crest'): ok=(P[:,2]>=0.79)&(P[:,1]<=-0.03)
    elif n in('tfL','tfR'):
        sg=-1 if n[-1]=='L' else 1; ok=(P[:,1]>=0.05)&(P[:,2]<=0.30)&(P[:,0]*sg>=-0.01)
    return ok
for j,n in enumerate(names): D[:,j]=np.where(allowed(n,co),D[:,j],D[:,j]*6+.2)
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
            if not allowed(n,cen)[0]: d[j]=d[j]*6+.2
        w=1/(d+.03)**2.5;w[np.argsort(-w)[3:]]=0;Wc[m]=w/w.sum()
# ===== campo de pesos CONTÍNUO para as asas (por vértice, ao longo do eixo da asa) =====
def sstep(x,a,b): t=np.clip((x-a)/(b-a),0,1);return t*t*(3-2*t)
wing_names=[n for n in names if n[:-1] in('shoulder','elbow','wrist','fA','fB','sec') and n[-1] in 'LR']
col={n:j for j,n in enumerate(names)}
Wc2=Wc.copy()
for sg,S_ in((-1,'L'),(1,'R')):
    side=(co[:,0]*sg>0)
    u=(np.abs(co[:,0])-0.06)/(0.49-0.06);y=co[:,1];z=co[:,2]
    # peças inteiras abaixo do cinto (ferramentas, tape) ficam fora do campo
    cz=np.zeros(len(co))
    for c in range(k): mk=comp_id==c;cz[mk]=co[mk,2].mean()
    mz=sstep(z,.34,.375)*(1-sstep(z,.58,.615))*sstep(cz,.368,.376)
    mw=mz*side*sstep(u,-0.02,0.10)
    a1=sstep(u,.04,.46);a2=sstep(u,.50,.70);a3=sstep(u,.74,.92)
    tfa=sstep(y,.0,.07);tfb=sstep(-y,.02,.08)
    f={}
    f['chest']=1-a1
    f['shoulder'+S_]=a1*(1-a2)
    el=a2*(1-a3);sec=el*tfa*sstep(u,.50,.60)
    f['sec'+S_]=sec;f['elbow'+S_]=el-sec
    wr=a3;fa=wr*tfa*sstep(u,.80,.95);fb=wr*tfb*sstep(u,.80,.95)
    f['fA'+S_]=fa;f['fB'+S_]=fb;f['wrist'+S_]=wr-fa-fb
    F=np.zeros_like(Wc)
    for n_,w_ in f.items(): F[:,col[n_]]=w_
    # parte antiga SEM os ossos da asa (resto: tórax/costas)
    Old=Wc.copy()
    for n_ in wing_names: Old[:,col[n_]]=0
    sm=Old.sum(1,keepdims=True);Old=np.where(sm>1e-6,Old/np.maximum(sm,1e-6),0)
    m=(mw>0.001)[:,None]
    new_=(1-mw)[:,None]*Old+mw[:,None]*F
    Wc2=np.where(m,new_,Wc2)
Wc=Wc2
# --- CABEÇA/PESCOÇO (rig4): campo contínuo em z; capacete/cabeça rígidos no osso head ---
zz=co[:,2];axx=np.abs(co[:,0])
zm=((zz>.50)&(axx<.10))|((zz>.60)&(axx<.25))
t_ch=1-sstep(zz,.50,.60);t_hd=sstep(zz,.60,.68);t_nk=1-t_ch-t_hd
hc,nc,cc=col['head'],col['neck'],col['chest']
oth=Wc.copy();oth[:,[hc,nc,cc]]=0;sfree=np.clip(1-oth.sum(1),0,1)
for j,t in((cc,t_ch),(nc,t_nk),(hc,t_hd)): Wc[zm,j]=(sfree*t)[zm]
# --- CAPACETE rígido: componentes amarelos (pela textura) seguem 100% o osso da cabeça (sem rachaduras com a rotação) ---
uvd=o.data.uv_layers.active.data;vuv=np.zeros((len(co),2))
for l_ in o.data.loops: vuv[l_.vertex_index]=uvd[l_.index].uv
pxv=IPX[(vuv[:,1]*IH).astype(int).clip(0,IH-1),(vuv[:,0]*IW).astype(int).clip(0,IW-1),:3]
yel=(pxv[:,0]>.55)&(pxv[:,1]>.35)&(pxv[:,2]<.35)&(pxv[:,0]-pxv[:,2]>.3)
hel=np.zeros(len(co),bool)
for c_ in range(k):
    m_=comp_id==c_
    if m_.sum()>20 and yel[m_].mean()>.45 and co[m_,2].mean()>.66: hel|=m_
Wc[hel]=0;Wc[hel,col['head']]=1.0;print('capacete rígido: verts',int(hel.sum()))
# suavização de pesos entre peças vizinhas (zona ombro/base): evita que peças coladas sigam ossos diferentes
from scipy.spatial import cKDTree
zone=(np.abs(co[:,0])<0.19)&(co[:,2]>0.29)&(co[:,2]<0.50)
zi=np.nonzero(zone)[0];tr=cKDTree(co[zi])
pairs=tr.query_pairs(0.02,output_type='ndarray')
A=np.concatenate([pairs[:,0],pairs[:,1]]);B=np.concatenate([pairs[:,1],pairs[:,0]])
for it in range(14):
    acc=np.zeros((len(zi),Wc.shape[1]));cnt=np.zeros(len(zi))
    np.add.at(acc,A,Wc[zi[B]]);np.add.at(cnt,A,1)
    avg=np.where(cnt[:,None]>0,acc/np.maximum(cnt[:,None],1),Wc[zi])
    Wc[zi]=0.5*Wc[zi]+0.5*avg
# no máximo 4 influências por vértice (limite do glTF), normalizadas
idx4=np.argsort(-Wc,1)[:,4:];np.put_along_axis(Wc,idx4,0,1);Wc=Wc/np.maximum(Wc.sum(1,keepdims=True),1e-9)
for j,n in enumerate(names):
    vg=o.vertex_groups.new(name=n)
    for i in np.nonzero(Wc[:,j]>0.01)[0]: vg.add([int(i)],float(Wc[i,j]),'REPLACE')
o.parent=arm;md=o.modifiers.new('Armature','ARMATURE');md.object=arm
bpy.ops.wm.save_as_mainfile(filepath='rigged5.blend');print('OK',k,'componentes')
