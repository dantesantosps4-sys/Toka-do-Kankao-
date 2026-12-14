import bpy,numpy as np,bmesh,sys,json,math
from scipy.spatial import cKDTree
a=sys.argv[sys.argv.index('--')+1:];BL,OUT=a[0],a[1]
bpy.ops.wm.open_mainfile(filepath=BL)
exec(open('fk.py').read())
o=bpy.data.objects['Mascote'];me=o.data;N=len(me.vertices)
co=np.array([v.co[:] for v in me.vertices])
bm=bmesh.new();bm.from_mesh(me);bm.verts.ensure_lookup_table();cid=-np.ones(N,int);k=0
for v in bm.verts:
    if cid[v.index]>=0: continue
    st=[v];cid[v.index]=k
    while st:
        x=st.pop()
        for e in x.link_edges:
            b=e.other_vert(x)
            if cid[b.index]<0: cid[b.index]=k;st.append(b)
    k+=1
edges=np.array([[e.verts[0].index,e.verts[1].index] for e in bm.edges]);bm.free()
wing=(np.abs(co[:,0])>0.10)&(co[:,2]>0.34)&(co[:,2]<0.60)
idx=np.nonzero(wing)[0];T=cKDTree(co[idx]);pr=T.query_pairs(0.012,output_type='ndarray')
P=idx[pr];P=P[cid[P[:,0]]!=cid[P[:,1]]]   # pares de peças diferentes encostadas em repouso
d0=np.linalg.norm(co[P[:,0]]-co[P[:,1]],axis=1)
xz=np.minimum(np.abs(co[P[:,0],0]),np.abs(co[P[:,1],0]));ZB=xz<0.20;ZW=~ZB;print('pares base/ombro(|x|<20cm):',ZB.sum(),' asa livre:',ZW.sum())
el=np.linalg.norm(co[edges[:,0]]-co[edges[:,1]],axis=1);ew=wing[edges[:,0]]&wing[edges[:,1]]
print('pares encostados em repouso',len(P),'arestas de asa',ew.sum())
def W(lift=-42,yaw=6,elb=-6,wr=-6,fan=0,sd='LR'):
    v={}
    for s_ in 'LR':
        s=1 if s_=='L' else -1;l=lift if s_ in sd else -42
        v['shoulder'+s_]=(0,s*l,s*(yaw if s_ in sd else 6));v['elbow'+s_]=(0,s*(elb if s_ in sd else -6),0);v['wrist'+s_]=(0,s*(wr if s_ in sd else -6),0)
        if 'fA'+s_ in pb: v['fA'+s_]=(0,0,(-fan if s_=='L' else fan));v['fB'+s_]=(0,0,(fan if s_=='L' else -fan))
    return v
POSES={'repouso':W(),'aberta_T':W(0,0,0,0),'aberta_cima':W(75,10,15,15),'fechada_baixo':W(-85,0,-10,-10),
 'frente_70':W(-10,70,0,0),'tras_-50':W(-10,-50,0,0),'cotovelo_dobrado':W(-5,60,100,0),'punho_dobrado':W(0,0,0,70),
 'leque_aberto':W(40,0,10,10,fan=35),'leque_fechado':W(40,0,10,10,fan=-20),'batida_alta':W(90,20,25,35,fan=25),'batida_baixa':W(-30,10,-15,-30,fan=-10),
 'so_esquerda_cima':W(80,10,10,10,sd='L')}
dg=bpy.context.evaluated_depsgraph_get();res={}
for n,vals in POSES.items():
    pose(vals);dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m2=ev.to_mesh();c2=np.array([v.co[:] for v in m2.vertices]);ev.to_mesh_clear()
    # coords evaluated estão no espaço do objeto (malha filha da armature) -> mesmo espaço do repouso
    d=np.linalg.norm(c2[P[:,0]]-c2[P[:,1]],axis=1);inc=d-d0
    e2=np.linalg.norm(c2[edges[:,0]]-c2[edges[:,1]],axis=1);ratio=e2[ew]/np.maximum(el[ew],1e-6)
    res[n]={'base_max_cm':round(float(inc[ZB].max()*100),2),'base_>3cm':int((inc[ZB]>0.03).sum()),'asa_max_cm':round(float(inc[ZW].max()*100),2),'asa_p99_cm':round(float(np.percentile(inc[ZW],99)*100),2),'asa_>1.5cm':int((inc[ZW]>0.015).sum()),'asa_>3cm':int((inc[ZW]>0.03).sum())}
json.dump(res,open(OUT,'w'),indent=1)
print('%-17s %9s %8s | %8s %8s %8s %8s'%('pose','base.max','base>3','asa.max','asa.p99','asa>1.5','asa>3'))
for n,r in res.items():print('%-17s %9.2f %8d | %8.2f %8.2f %8d %8d'%(n,r['base_max_cm'],r['base_>3cm'],r['asa_max_cm'],r['asa_p99_cm'],r['asa_>1.5cm'],r['asa_>3cm']))
