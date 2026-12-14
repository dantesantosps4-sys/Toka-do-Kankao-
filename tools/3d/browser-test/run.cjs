const {chromium}=require('playwright');const fs=require('fs');
(async()=>{const b=await chromium.launch({args:['--use-gl=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});const p=await b.newPage();const logs=[];p.on('console',m=>m.type()==='error'&&logs.push(m.text()));p.on('pageerror',e=>logs.push(e.message));
await p.goto('http://localhost:8765/index.html');await p.waitForFunction(()=>window.ready,null,{timeout:60000});
console.log('errs',await p.evaluate(()=>window.errs),logs);const info=await p.evaluate(()=>window.info);console.log(JSON.stringify(info));
fs.mkdirSync('shots',{recursive:true});let stats=[];
for(const [n,d] of info.clips){for(let i=0;i<6;i++){const u=await p.evaluate(([n,t])=>window.play(n,t),[n,d*i/6]);fs.writeFileSync(`shots/${n}_${i}.png`,Buffer.from(u.split(',')[1],'base64'));}}
await b.close()})();
