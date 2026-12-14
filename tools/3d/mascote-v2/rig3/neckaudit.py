import bpy,numpy as np,bmesh,sys,json,math
from scipy.spatial import cKDTree
a=sys.argv[sys.argv.index('--')+1:];BL,OUT=a[0],a[1]
bpy.ops.wm.open_mainfile(filepath=BL)
exec(open('fk.py').read())
o=bpy.data.objects['Mascote'];me=o.data;N=len(me.vertices)
co=np.array([v.co[:] for v in me.vertices])
Wn0={'shoulderL':(0,-72,14),'shoulderR':(0,72,-14),'elbowL':(0,-18,0),'elbowR':(0,18,0),'wristL':(0,14,0),'wristR':(0,-14,0)}
pose(Wn0);_ev=o.evaluated_get(bpy.context.evaluated_depsgraph_get());_m=_ev.to_mesh();co=np.array([v.co[:] for v in _m.vertices]);_ev.to_mesh_clear()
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
zone=(np.abs(co[:,0])<0.16)&(co[:,2]>0.48)&(co[:,2]<0.92)
idx=np.nonzero(zone)[0];T=cKDTree(co[idx]);pr=T.query_pairs(0.012,output_type='ndarray')
P=idx[pr];P=P[cid[P[:,0]]!=cid[P[:,1]]]
d0=np.linalg.norm(co[P[:,0]]-co[P[:,1]],axis=1)
zz=(co[P[:,0],2]+co[P[:,1],2])/2;ZB=zz<0.66;ZW=~ZB;print('pares pescoço/peito:',ZB.sum(),' cabeça/capacete:',ZW.sum())
Wn={'shoulderL':(0,-72,14),'shoulderR':(0,72,-14),'elbowL':(0,-18,0),'elbowR':(0,18,0),'wristL':(0,14,0),'wristR':(0,-14,0)}
def H(h=(0,0,0),n=(0,0,0),c=(0,0,0)): return {**Wn,'head':h,'neck':n,'chest':c}
POSES={'repouso':H(),'yaw+50':H((0,0,38),(0,0,12)),'yaw-50':H((0,0,-38),(0,0,-12)),'pitch+30':H((24,0,0),(6,0,0)),'pitch-30':H((-24,0,0),(-6,0,0)),'roll+20':H((0,16,0),(0,4,0)),'roll-20':H((0,-16,0),(0,-4,0)),'yaw+60 pitch+20':H((14,0,46),(6,0,14),(0,0,6)),'yaw-60 pitch-20':H((-14,0,-46),(-6,0,-14),(0,0,-6)),'cabeça só yaw+60':H((0,0,60))}
dg=bpy.context.evaluated_depsgraph_get();res={}
for n,vals in POSES.items():
    pose(vals);dg=bpy.context.evaluated_depsgraph_get();ev=o.evaluated_get(dg);m2=ev.to_mesh();c2=np.array([v.co[:] for v in m2.vertices]);ev.to_mesh_clear()
    # coords evaluated estão no espaço do objeto (malha filha da armature) -> mesmo espaço do repouso
    d=np.linalg.norm(c2[P[:,0]]-c2[P[:,1]],axis=1);inc=d-d0
    ratio=np.ones(2)
    res[n]={'base_max_cm':round(float(inc[ZB].max()*100),2),'base_>3cm':int((inc[ZB]>0.03).sum()),'asa_max_cm':round(float(inc[ZW].max()*100),2),'asa_p99_cm':round(float(np.percentile(inc[ZW],99)*100),2),'asa_>1.5cm':int((inc[ZW]>0.015).sum()),'asa_>3cm':int((inc[ZW]>0.03).sum())}
json.dump(res,open(OUT,'w'),indent=1)
print('%-17s %9s %8s | %8s %8s %8s %8s'%('pose','base.max','base>3','asa.max','asa.p99','asa>1.5','asa>3'))
for n,r in res.items():print('%-17s %9.2f %8d | %8.2f %8.2f %8d %8d'%(n,r['base_max_cm'],r['base_>3cm'],r['asa_max_cm'],r['asa_p99_cm'],r['asa_>1.5cm'],r['asa_>3cm']))
