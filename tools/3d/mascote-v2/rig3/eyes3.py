import bpy,numpy as np,json
bpy.ops.wm.open_mainfile(filepath='rigged6.blend')
o=bpy.data.objects['Mascote'];me=o.data;co=np.array([v.co[:] for v in me.vertices]);col=np.load('vcol.npy')
for nm,cx in(('L',-.058),('R',.056)):
    d=np.hypot(co[:,0]-cx,co[:,2]-.731);m=(d<.030)&(co[:,1]<-.07)&(co[:,1]>-.2)
    p=co[m];print(nm,'n',m.sum(),'y min',p[:,1].min().round(3),'y pcts',np.percentile(p[:,1],[5,25,50,75]).round(3))
    # radial profile: y vs d
    for lo,hi in((0,.008),(.008,.016),(.016,.024),(.024,.030)):
        q=p[(d[m]>=lo)&(d[m]<hi)];print('  d',lo,hi,'n',len(q),'ymin',q[:,1].min().round(3) if len(q) else None,'ymed',np.median(q[:,1]).round(3) if len(q) else None)
    # fit sphere to outermost-front verts (y within .012 of local front surface per radial bin)
    sel=[]
    for lo in np.arange(0,.03,.004):
        q=np.nonzero(m&(d>=lo)&(d<lo+.004))[0]
        if len(q): sel+=list(q[co[q,1]<co[q,1].min()+.006])
    P=co[sel];A=np.c_[2*P,np.ones(len(P))];b=(P**2).sum(1);x=np.linalg.lstsq(A,b,rcond=None)[0];c=x[:3];r=np.sqrt(x[3]+c@c);print('  sphere',c.round(3),'r',round(r,3),'n',len(sel))
