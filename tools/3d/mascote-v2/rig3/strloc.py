import bpy,numpy as np,collections,os,sys
sys.argv=['x','--','walk','/dev/null']
src=open('anim7.py').read().split("if MODE=='stretch':")[0]
exec(src)
o=bpy.data.objects['Mascote'];me=o.data;E=np.array([e.vertices[:] for e in me.edges]);vg={g.index:g.name for g in o.vertex_groups}
dom=[vg[max(v.groups,key=lambda g:g.weight).group] if len(v.groups) else None for v in me.vertices]
def ev():
    e_=o.evaluated_get(bpy.context.evaluated_depsgraph_get());m_=e_.to_mesh();c=np.array([q.co[:] for q in m_.vertices]);e_.to_mesh_clear();return c
pose(P(base()));c0=ev();zone=(c0[:,2]<0.32)&(c0[:,1]<0.10)&(np.abs(c0[:,0])<0.16)
Es=E[zone[E[:,0]]&zone[E[:,1]]];L0=np.linalg.norm(c0[Es[:,0]]-c0[Es[:,1]],axis=1);ok=L0>0.002
D,f=CLIPS['walk'];worst=np.zeros(len(Es))
for i in range(24):
    pose(P(f(D*i/24,D)));c=ev();L=np.linalg.norm(c[Es[:,0]]-c[Es[:,1]],axis=1);worst=np.maximum(worst,np.where(ok,L/np.maximum(L0,1e-5),1))
bad=np.nonzero(worst>3)[0];print('arestas>3x',len(bad),'de',int(ok.sum()))
cnt=collections.Counter()
for k in bad: cnt[(dom[Es[k,0]],round(float(c0[Es[k,0],2]),1),'y>.06' if c0[Es[k,0],1]>.06 else 'y<.06')]+=1
for k,v in cnt.most_common(12): print(k,v)
print('L0 mediana das ruins (mm)',round(1000*float(np.median(L0[bad])),1) if len(bad) else None)
