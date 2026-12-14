import bpy,numpy as np,json
import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
import scipy.sparse as sp,scipy.sparse.csgraph as cg
bpy.ops.wm.open_mainfile(filepath='rigged5.blend')
o=bpy.data.objects['Mascote'];me=o.data
co=np.array([v.co[:] for v in me.vertices]);n=len(co)
e=np.array([ed.vertices[:] for ed in me.edges])
A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(n,n));k,cid=cg.connected_components(A,directed=False)
np.save('cid.npy',cid)
fig,ax=plt.subplots(1,2,figsize=(18,8))
sel=json.load(open('facecomps.json'))
cm=plt.get_cmap('tab20')
m=(abs(co[:,0])<.03)&(co[:,2]>.57)&(co[:,1]<-.06)
for i,c in enumerate(sel):
    mm=m&(cid==c)
    if mm.sum()>0:
        ax[0].scatter(co[mm,1],co[mm,2],s=4,color=cm(i%20));ax[0].annotate(str(c),(co[mm,1].mean(),co[mm,2].mean()),fontsize=11,weight='bold')
ax[0].set_aspect('equal');ax[0].grid();ax[0].set_title('sagital |x|<.03')
m=(co[:,1]<-.1)&(co[:,2]>.58)&(co[:,2]<.74)
for i,c in enumerate(sel):
    mm=m&(cid==c)
    if mm.sum()>0:
        ax[1].scatter(co[mm,0],co[mm,2],s=3,color=cm(i%20));ax[1].annotate(str(c),(co[mm,0].mean(),co[mm,2].mean()),fontsize=11,weight='bold')
ax[1].set_aspect('equal');ax[1].grid();ax[1].set_title('frontal')
plt.savefig('prof2.png',dpi=60)
