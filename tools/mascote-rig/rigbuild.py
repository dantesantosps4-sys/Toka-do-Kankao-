import json,struct,io,sys,numpy as np
from PIL import Image
import scipy.sparse as sp
from bones import B
CORE=float(sys.argv[3]) if len(sys.argv)>3 else .6
POW=float(sys.argv[4]) if len(sys.argv)>4 else 3
THR=float(sys.argv[2]) if len(sys.argv)>2 else .02
src=open('../dec.glb','rb').read()
jl=struct.unpack('<I',src[12:16])[0];J=json.loads(src[20:20+jl]);bin0=src[20+jl+8:]
def acc(i):
    a=J['accessors'][i];bv=J['bufferViews'][a['bufferView']];ct={5126:np.float32,5125:np.uint32,5123:np.uint16}[a['componentType']]
    n={'SCALAR':1,'VEC2':2,'VEC3':3,'VEC4':4}[a['type']];off=bv.get('byteOffset',0)+a.get('byteOffset',0)
    return np.frombuffer(bin0,ct,a['count']*n,off).reshape(a['count'],n) if n>1 else np.frombuffer(bin0,ct,a['count'],off)
p=J['meshes'][0]['primitives'][0];at=p['attributes']
pos=acc(at['POSITION']).astype(np.float64);nrm=acc(at['NORMAL']);uv=acc(at['TEXCOORD_0']);idx=acc(p['indices']).astype(np.uint32)
T=idx.reshape(-1,3);keep=pos[T][:,:,1].max(1)>=THR;T=T[keep];used=np.unique(T);remap=-np.ones(len(pos),np.int64);remap[used]=np.arange(len(used))
pos=pos[used];nrm=nrm[used];uv=uv[used];idx=remap[T].reshape(-1).astype(np.uint32)
N=len(pos);print('verts',N,'tris',len(idx)//3)
# --- pesos
names=[b[0] for b in B];nb=len(B)
def segd(P,A,Bp):
    A=np.array(A);Bp=np.array(Bp);d=Bp-A;L=(d@d)+1e-12;t=np.clip(((P-A)@d)/L,0,1);return np.linalg.norm(P-(A+t[:,None]*d),axis=1)
D=np.stack([segd(pos,b[2],b[3]) for b in B],1);R=np.array([b[4] for b in B])
W=np.clip(1-D/np.maximum(R,1e-6),0,1)**2;W[:,0]=0
none=W.sum(1)==0
if none.any():
    sc=D-R;sc[:,0]=9;W[none,np.argmin(sc[none],1)]=1
key=np.round(pos*4000).astype(np.int64);_,inv=np.unique(key,axis=0,return_inverse=True);inv=inv.ravel()
tri=inv[idx.reshape(-1,3)];e=np.concatenate([tri[:,[0,1]],tri[:,[1,2]],tri[:,[2,0]]]);e=np.concatenate([e,e[:,::-1]])
M=int(inv.max())+1;A=sp.coo_matrix((np.ones(len(e)),(e[:,0],e[:,1])),shape=(M,M)).tocsr();A.data[:]=1
deg=np.asarray(A.sum(1)).ravel();deg[deg==0]=1
Wm=np.zeros((M,nb));c=np.zeros(M);np.add.at(Wm,inv,W);np.add.at(c,inv,1);Wm/=c[:,None]
for it in range(int(sys.argv[1]) if len(sys.argv)>1 else 6):
    Wm=0.5*Wm+0.5*(A@Wm)/deg[:,None]
W=Wm[inv]
# top-4
top=np.argsort(-W,1)[:,:4];tw=np.take_along_axis(W,top,1);tw/=tw.sum(1,keepdims=True)+1e-9
J0=top.astype(np.uint8);W0=tw.astype(np.float32)
np.save('weights_top.npy',np.concatenate([top,tw],1))
# --- texturas
def img(i):
    im=J['images'][i];bv=J['bufferViews'][im['bufferView']];return Image.open(io.BytesIO(bin0[bv.get('byteOffset',0):bv.get('byteOffset',0)+bv['byteLength']]))
mat=J['materials'][0];pm=mat['pbrMetallicRoughness']
def tex_img(t):return img(J['textures'][t['index']]['source'])
base=tex_img(pm['baseColorTexture']).convert('RGB').resize((1024,1024),Image.LANCZOS)
rm=tex_img(pm['metallicRoughnessTexture']).convert('RGB').resize((512,512),Image.LANCZOS)
nm=tex_img(mat['normalTexture']).convert('RGB').resize((1024,1024),Image.LANCZOS)
def enc(im,fmt,**k):
    b=io.BytesIO();im.save(b,fmt,**k);return b.getvalue()
imgs=[enc(base,'JPEG',quality=86),enc(rm,'JPEG',quality=82),enc(nm,'JPEG',quality=90)]
print('texturas KB',[len(x)//1024 for x in imgs])
# --- GLB
chunks=[];views=[];accs=[]
def add(data,target=None):
    while sum(len(c) for c in chunks)%4:chunks.append(b'\0')
    off=sum(len(c) for c in chunks);chunks.append(data);v={'buffer':0,'byteOffset':off,'byteLength':len(data)}
    if target:v['target']=target
    views.append(v);return len(views)-1
def addacc(arr,ct,typ,target=None,minmax=False):
    bv=add(arr.tobytes(),target);a={'bufferView':bv,'componentType':ct,'count':int(arr.shape[0]),'type':typ}
    if minmax:a['min']=arr.min(0).tolist();a['max']=arr.max(0).tolist()
    accs.append(a);return len(accs)-1
aP=addacc(pos.astype(np.float32),5126,'VEC3',34962,True);aN=addacc(nrm.astype(np.float32),5126,'VEC3',34962);aU=addacc(uv.astype(np.float32),5126,'VEC2',34962)
aJ=addacc(J0,5121,'VEC4',34962);aW=addacc(W0,5126,'VEC4',34962);aI=addacc(idx,5125,'SCALAR',34963)
ibm=np.zeros((nb,16),np.float32)
for i,b in enumerate(B):
    m=np.eye(4);m[:3,3]=-np.array(b[2]);ibm[i]=m.T.reshape(-1)
aIB=addacc(ibm.reshape(nb,16),5126,'MAT4')
ims=[];
for im in imgs:ims.append({'bufferView':add(im),'mimeType':'image/jpeg'})
nodes=[{'name':'Mascote','mesh':0,'skin':0}]
for i,b in enumerate(B):
    par=[x[0] for x in B].index(b[1]) if b[1] else None
    t=np.array(b[2])-(np.array(B[par][2]) if par is not None else 0)
    nodes.append({'name':b[0],'translation':[float(x) for x in t]})
for i,b in enumerate(B):
    if b[1]:
        par=names.index(b[1]);nodes[1+par].setdefault('children',[]).append(1+i)
gl={'asset':{'version':'2.0','generator':'toca-do-kankao rigbuild'},'scene':0,'scenes':[{'nodes':[0,1]}],'nodes':nodes,
'skins':[{'joints':[1+i for i in range(nb)],'inverseBindMatrices':aIB,'skeleton':1,'name':'MascoteRig'}],
'meshes':[{'name':'Mascote','primitives':[{'attributes':{'POSITION':aP,'NORMAL':aN,'TEXCOORD_0':aU,'JOINTS_0':aJ,'WEIGHTS_0':aW},'indices':aI,'material':0}]}],
'materials':[{'name':'Mascote','pbrMetallicRoughness':{'baseColorTexture':{'index':0},'metallicRoughnessTexture':{'index':1},'metallicFactor':1,'roughnessFactor':1},'normalTexture':{'index':2}}],
'textures':[{'source':0},{'source':1},{'source':2}],'images':ims,'accessors':accs,'bufferViews':views}
binb=b''.join(chunks);binb+=b'\0'*((4-len(binb)%4)%4);gl['buffers']=[{'byteLength':len(binb)}]
js=json.dumps(gl,separators=(',',':')).encode();js+=b' '*((4-len(js)%4)%4)
out=struct.pack('<III',0x46546C67,2,12+8+len(js)+8+len(binb))+struct.pack('<II',len(js),0x4E4F534A)+js+struct.pack('<II',len(binb),0x004E4942)+binb
open('rigged_raw.glb','wb').write(out);print('rigged_raw.glb',len(out)//1024,'KB')
