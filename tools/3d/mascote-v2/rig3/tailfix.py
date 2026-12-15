import bpy,numpy as np,math,collections
bpy.ops.wm.open_mainfile(filepath='rigged9.blend')
o=bpy.data.objects['Mascote'];me=o.data;N=len(me.vertices)
vg={g.index:g.name for g in o.vertex_groups};co=np.array([v.co[:] for v in me.vertices])
W=[{vg[g.group]:g.weight for g in v.groups} for v in me.vertices]
dom=[max(w,key=w.get) if w else None for w in W]
TAIL={'tail1','tail2','tfL','tfR'}
sstep=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
def segd(p,a,b):
    ab=b-a;t=np.clip(np.dot(p-a,ab)/np.dot(ab,ab),0,1);return float(np.linalg.norm(p-(a+t*ab)))
S1=(np.array([0,.08,.30]),np.array([0,.14,.18]));S2=(np.array([0,.14,.18]),np.array([0,.24,.05]))
SF={'L':(np.array([-.03,.12,.20]),np.array([-.08,.22,.06])),'R':(np.array([.03,.12,.20]),np.array([.08,.22,.06]))}
sel=[i for i in range(N) if co[i,1]>0.04 and co[i,2]<0.34 and abs(co[i,0])<0.30 and (dom[i] in TAIL or (dom[i]=='hips' and co[i,1]>0.06))]
cnt=collections.Counter(dom[i] for i in sel);print('selecionados',len(sel),dict(cnt))
G={n:o.vertex_groups[n] for n in ['hips','tail1','tail2','tfL','tfR']}
for i in sel:
    p=co[i];s='L' if p[0]<0 else 'R'
    d={'t1':segd(p,*S1),'t2':segd(p,*S2),'tf':segd(p,*SF[s])}
    dm=min(d.values());w={k:math.exp(-((v-dm)/0.02)**2) for k,v in d.items()};sw=sum(w.values());w={k:v/sw for k,v in w.items()}
    wh=float(sstep(0.24,0.31,p[2]))*float(1-sstep(0.10,0.14,p[1]))     # raiz da cauda perto do quadril acompanha o quadril
    out={'hips':wh,'tail1':(1-wh)*w['t1'],'tail2':(1-wh)*w['t2'],'tf'+s:(1-wh)*w['tf']}
    for n_ in G:
        if out.get(n_,0)>1e-4: G[n_].add([i],out[n_],'REPLACE')
        elif n_ in W[i]: G[n_].remove([i])
bpy.ops.wm.save_as_mainfile(filepath='rigged10.blend');print('ok')
