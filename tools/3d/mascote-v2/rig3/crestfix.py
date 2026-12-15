import bpy,numpy as np
import scipy.sparse as sp,scipy.sparse.csgraph as cg
bpy.ops.wm.open_mainfile(filepath='rigged7.blend')
o=bpy.data.objects['Mascote'];me=o.data;co=np.array([v.co[:] for v in me.vertices]);n=len(co)
e=np.array([ed.vertices[:] for ed in me.edges]);A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n));k,cid=cg.connected_components(A,directed=False)
gn={g.index:g.name for g in o.vertex_groups}
W=[{gn[g.group]:g.weight for g in v.groups} for v in me.vertices]
cr=np.array([sum(W[i].get('crestA',0)+W[i].get('crestB',0) for i in np.nonzero(cid==c)[0])/max(1,(cid==c).sum()) for c in range(k)])
cc=np.nonzero(cr>.5)[0];m=np.isin(cid,cc);P=co[m];print('crest verts',m.sum(),'comps',len(cc),'bbox',P.min(0).round(3),P.max(0).round(3))
b=np.array([-.07,-.10,.80]);tip=np.array([-.10,-.20,.90]);ax=tip-b;L=np.linalg.norm(ax);ax/=L
t=np.clip(((co-b)@ax)/L,0,1.2)
sstep=lambda x,a,bb:(lambda q:q*q*(3-2*q))(np.clip((x-a)/(bb-a),0,1))
vg=o.vertex_groups
for i in np.nonzero(m)[0]:
    wB=float(.85*sstep(t[i],.35,.95));wA=float(.9*sstep(t[i],.0,.3)*(1-wB/.85*.0));wA=min(wA,1-wB);h=max(0,1-wA-wB)
    for g in list(me.vertices[i].groups): vg[g.group].remove([int(i)])
    for nm,w in(('crestA',wA),('crestB',wB),('head',h)):
        if w>1e-3: vg[nm].add([int(i)],w,'REPLACE')
bpy.ops.wm.save_as_mainfile(filepath='rigged8.blend')
