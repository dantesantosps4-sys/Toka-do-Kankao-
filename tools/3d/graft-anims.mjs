import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {MeshoptDecoder} from 'meshoptimizer';
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
const [,, origP, animP, outP]=process.argv;
const O=await io.read(origP), A=await io.read(animP);
const byName=new Map(O.getRoot().listNodes().map(n=>[n.getName(),n]));
const aNodes=new Map(A.getRoot().listNodes().map(n=>[n.getName(),n]));
let ch=0,skipT=0;
for(const a of A.getRoot().listAnimations()){
  const na=O.createAnimation(a.getName());
  for(const c of a.listChannels()){
    const path=c.getTargetPath(), tn=c.getTargetNode()?.getName(), tgt=byName.get(tn); if(!tgt) continue;
    if(path==='scale') continue;
    const s=c.getSampler(); const inp=O.createAccessor().setType('SCALAR').setArray(s.getInput().getArray().slice());
    let arr=s.getOutput().getArray().slice();
    if(path==='translation'){
      const r=aNodes.get(tn).getTranslation(); const base=tgt.getTranslation();
      // só o 'root' anima translação de verdade: delta sobre o rest original
      let moved=false; for(let i=0;i<arr.length;i+=3){ if(Math.abs(arr[i]-arr[0])>1e-4||Math.abs(arr[i+1]-arr[1])>1e-4||Math.abs(arr[i+2]-arr[2])>1e-4) moved=true; }
      if(!moved){skipT++;continue;}
      for(let i=0;i<arr.length;i+=3){arr[i]=base[0]+arr[i]-arr[0];arr[i+1]=base[1]+arr[i+1]-arr[1];arr[i+2]=base[2]+arr[i+2]-arr[2];}
    }
    const out=O.createAccessor().setType(path==='rotation'?'VEC4':'VEC3').setArray(arr);
    const ns=O.createAnimationSampler().setInput(inp).setOutput(out).setInterpolation('LINEAR');
    const nc=O.createAnimationChannel().setTargetNode(tgt).setTargetPath(path).setSampler(ns);
    na.addSampler(ns).addChannel(nc); ch++;
  }
}
await io.write(outP,O); console.log('canais',ch,'translações estáticas puladas',skipT,'anims',O.getRoot().listAnimations().length);
