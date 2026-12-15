import bpy,numpy as np,math
bpy.ops.wm.open_mainfile(filepath='rigged8.blend')
o=bpy.data.objects['Mascote'];me=o.data;N=len(me.vertices)
vg={g.index:g.name for g in o.vertex_groups};co=np.array([v.co[:] for v in me.vertices])
LEG={'thighL','thighR','footL','footR','toeL','toeR'}
img=[i for i in bpy.data.images if i.size[0]>0 and 'normal' not in i.name.lower() and 'metal' not in i.name.lower() and 'rough' not in i.name.lower()]
img=max(img,key=lambda i:i.size[0]);print('textura',img.name,img.size[:])
pix=np.array(img.pixels[:],dtype=np.float32).reshape(img.size[1],img.size[0],4)[:,:,:3]
uv=np.zeros((N,2));cn=np.zeros(N);uvl=me.uv_layers['UVMap'].data
for l in me.loops: uv[l.vertex_index]+=uvl[l.index].uv;cn[l.vertex_index]+=1
uv/=np.maximum(cn,1)[:,None];px=np.clip((uv[:,0]%1*img.size[0]).astype(int),0,img.size[0]-1);py=np.clip((uv[:,1]%1*img.size[1]).astype(int),0,img.size[1]-1)
vcol=pix[py,px]
white=(vcol.min(axis=1)>0.55)&((vcol.max(axis=1)-vcol.min(axis=1))<0.16)
W=[{vg[g.group]:g.weight for g in v.groups} for v in me.vertices]
dom=[max(w,key=w.get) if w else None for w in W]
sstep=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
P=[(.25,0.0),(.14,-.01),(.04,-.05)]  # (z,y) de quadril, joelho, tornozelo
CH={'t':np.array([[0,0.0,.25],[0,-.01,.14]]),'f':np.array([[0,-.01,.14],[0,-.05,.04]]),'o':np.array([[0,-.05,.04],[0,-.22,.02]])}
def segd(p,a,b):
    ab=b-a;t=np.clip(np.dot(p-a,ab)/np.dot(ab,ab),0,1);return np.linalg.norm(p-(a+t*ab))
sel=[]
for i in range(N):
    x,y,z=co[i]
    if y>0.10 or z>0.32 or abs(x)>0.15: continue
    if dom[i] in LEG or (dom[i]=='hips' and z<0.30 and (white[i] or z<0.22)): sel.append(i)
print('selecionados',len(sel))
G={n:o.vertex_groups[n] for n in ['hips','thighL','thighR','footL','footR','toeL','toeR']}
chg=0
for i in sel:
    x,y,z=co[i];s='L' if x<0 else 'R';sx=-1 if x<0 else 1
    q=np.array([abs(x)-0.069,y,z])   # referencial da perna (x relativo ao eixo)
    d={k:segd(q,CH[k][0],CH[k][1]) for k in CH}
    dm=min(d.values());w={k:math.exp(-((d[k]-dm)/0.016)**2) for k in d}
    # perto da articulacao a mistura segue a distancia ao longo da cadeia; longe do eixo prevalece o segmento mais proximo
    sw=sum(w.values());w={k:v/sw for k,v in w.items()}
    lat=float(sstep(0.018,0.055,abs(x)))              # centro (barriga entre as pernas) fica no quadril
    wh=max(float(sstep(0.22,0.29,z)),1-lat)
    # pontas: abaixo do tornozelo e a frente => dedos; atras do calcanhar nao vira dedo
    out={'hips':wh}
    for k,name in(('t','thigh'),('f','foot'),('o','toe')): out[name+s]=(1-wh)*w[k]
    for n_ in list(vg.values()):
        if n_ in G and n_ not in out: pass
    # zera pesos antigos dos grupos de perna/quadril e escreve os novos (outros grupos, ex. asas, permanecem)
    old={n_:W[i].get(n_,0) for n_ in G}
    for n_ in G:
        if n_ in out and out[n_]>1e-4: G[n_].add([i],out[n_],'REPLACE')
        elif n_ in W[i]: G[n_].remove([i])
    chg+=1
bpy.ops.wm.save_as_mainfile(filepath='rigged9.blend')
print('alterados',chg)
