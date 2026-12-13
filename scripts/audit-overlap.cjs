// Auditoria de sobreposição (Playwright). Uso: AUD_BASE=http://localhost:3113 NODE_PATH=$(npm root -g) node scripts/audit-overlap.cjs
// Varre 9 tamanhos de tela x páginas/estados (landing, loja, busca, categoria, sem-resultado, produto, toast, carrinho, checkout)
// e lista: elementos cobertos, mascote sobre botão/texto, alvos de toque < 24px, texto cortado, overflow horizontal.
const {chromium}=require('playwright');const B=process.env.AUD_BASE||'http://localhost:3113';
const VPS=[[320,480],[360,640],[390,844],[412,915],[768,1024],[1024,768],[1440,900],[844,390],[667,375]];
const MASC='.lp-k,.lp-uni-k,.lp-final-k,.k-state,.hero-k,.k-note img,.toast .tk,img[src*="/img/k/"],img[src*="kankao"]';
const FN=`(MASC,edge,scope)=>{
 const vw=innerWidth,vh=innerHeight,out=[];
 const vis=(e)=>{const r=e.getBoundingClientRect();if(r.width<2||r.height<2)return null;const cs=getComputedStyle(e);if(cs.visibility==='hidden'||cs.display==='none'||+cs.opacity<.05)return null;if(e.closest('[inert],[hidden],[aria-hidden=true]'))return null;return r};
 let inter=[...document.querySelectorAll('a[href],button,input:not([type=hidden]),select,textarea,summary,[role=button]')]; if(scope) inter=inter.filter(e=>e.closest(scope));
 const desc=(e)=>(e.id?'#'+e.id:'')+'.'+String(e.className&&e.className.baseVal!==undefined?e.className.baseVal:e.className).split(' ').filter(Boolean).slice(0,2).join('.')+'<'+e.tagName.toLowerCase()+'>'+(e.innerText||e.getAttribute('aria-label')||'').trim().slice(0,22).replace(/\\n/g,' ');
 for(const e of inter){const r=vis(e);if(!r)continue;if(r.bottom<0||r.top>vh||r.right<0||r.left>vw)continue;
  const cx=Math.min(Math.max(r.left+r.width/2,1),vw-1),cy=Math.min(Math.max(r.top+r.height/2,1),vh-1);
  if(r.left>=vw||r.right<=0)continue;
  const pts=[[cx,cy],[Math.max(r.left+4,1),Math.max(r.top+4,1)],[Math.min(r.right-4,vw-1),Math.min(r.bottom-4,vh-1)]];
  for(const [x,y] of pts){ if(x<0||y<0||x>vw||y>vh)continue; const hit=document.elementFromPoint(x,y);
   if(edge&&hit&&!e.contains(hit)&&!hit.contains(e)&&!(e.closest('label')&&e.closest('label').contains(hit))){ // coberto por outro elemento
     const cl=(hit.closest('.toast,#toasts,.stickybuy,.drawer,.modal,.suggest,header,.hd,.cookie')||hit); out.push({t:'coberto',el:desc(e),by:desc(cl),at:[Math.round(x),Math.round(y)]}); break; } }
  if(edge&&(r.width<24||r.height<24)){ if(!e.closest('.opt,.seg,label')&&!(e.tagName==='A'&&e.closest('p,li,.crumbs,footer,.foot')&&false)) out.push({t:'alvo-pequeno',el:desc(e),w:Math.round(r.width),h:Math.round(r.height)}); }
 }
 // mascote x interativo/texto
 for(const m of document.querySelectorAll(MASC)){const mr=vis(m);if(!mr)continue;if(mr.bottom<0||mr.top>vh)continue;
  const cs=getComputedStyle(m);
  for(const e of inter){const r=vis(e);if(!r||e.contains(m)||m.contains(e))continue;
   const ix=Math.min(mr.right,r.right)-Math.max(mr.left,r.left),iy=Math.min(mr.bottom,r.bottom)-Math.max(mr.top,r.top);
   if(ix>4&&iy>4){const cx2=Math.max(Math.min(Math.max(mr.left,r.left)+ix/2,vw-1),1),cy2=Math.max(Math.min(Math.max(mr.top,r.top)+iy/2,vh-1),1);const hh=document.elementFromPoint(cx2,cy2);if(!(hh&&(hh===m||m.contains(hh))))continue;const z=(a)=>{let n=a,zi=0;while(n&&n!==document.body){const c=getComputedStyle(n);if(c.zIndex!=='auto')zi=Math.max(zi,+c.zIndex||0);n=n.parentElement}return zi};
     out.push({t:'mascote-sobre-interativo',m:desc(m),el:desc(e),ov:[Math.round(ix),Math.round(iy)]});}}
  const tx=[...document.querySelectorAll('h1,h2,h3,p,.lp-title,.lp-sub,small,b')].filter(t=>!t.contains(m)&&!m.contains(t));
  for(const t of tx){const r=vis(t);if(!r||!(t.innerText||'').trim())continue;const ix=Math.min(mr.right,r.right)-Math.max(mr.left,r.left),iy=Math.min(mr.bottom,r.bottom)-Math.max(mr.top,r.top);if(ix>6&&iy>6&&(()=>{const hh=document.elementFromPoint(Math.max(Math.min(Math.max(mr.left,r.left)+ix/2,vw-1),1),Math.max(Math.min(Math.max(mr.top,r.top)+iy/2,vh-1),1));return hh&&(hh===m||m.contains(hh))})())out.push({t:'mascote-sobre-texto',m:desc(m),el:desc(t),ov:[Math.round(ix),Math.round(iy)]});}
 }
 const so=document.documentElement.scrollWidth-vw; if(so>1)out.push({t:'overflow-x',px:so});
 // texto cortado horizontalmente em botões
 for(const e of document.querySelectorAll('button,.btn,a.btn')){const r=vis(e);if(!r)continue;if(e.scrollWidth>e.clientWidth+2&&getComputedStyle(e).overflow!=='visible')out.push({t:'texto-cortado',el:desc(e)});}
 return out}`;
async function scan(p,label,issues,{scroll=true,scope=''}={}){
  const h=await p.evaluate(()=>document.documentElement.scrollHeight),vh=p.viewportSize().height;
  const ys=scroll?[...Array(Math.min(8,Math.ceil(h/vh))).keys()].map(i=>i*vh*0.85).concat([1e6]):[0];
  for(const y of ys){await p.evaluate(y=>scrollTo(0,y),y);await p.waitForTimeout(350);
    const maxY=await p.evaluate(()=>document.documentElement.scrollHeight-innerHeight);const edge=y<=2||y>=maxY-2||!scroll;const r=await p.evaluate(`(${FN})(${JSON.stringify(MASC)},${edge},${JSON.stringify(scope)})`);
    for(const it of r){const k=label+'|'+JSON.stringify(it);if(!issues.has(k))issues.set(k,{label,y:Math.round(y),...it})}}
  await p.evaluate(()=>scrollTo(0,0));
}
(async()=>{const b=await chromium.launch();const issues=new Map();
for(const [w,h] of VPS){const c=await b.newContext({viewport:{width:w,height:h},hasTouch:w<1000,isMobile:w<800,deviceScaleFactor:1});const p=await c.newPage();p.setDefaultTimeout(12000);
 const L=(n)=>`${w}x${h} ${n}`;
 const go=async(u,n,sel)=>{try{await p.goto(B+u,{waitUntil:'load'});if(sel)await p.waitForSelector(sel,{timeout:9000});await p.waitForTimeout(1300);await scan(p,L(n),issues)}catch(e){issues.set(L(n)+'ERR',{label:L(n),t:'erro-nav',m:e.message.slice(0,80)})}};
 await go('/','landing','.lp-k, .lp-title, h1');
 await go('/loja','loja','.card');
 await go('/busca?q=cimento','busca','.card');
 await go('/categoria/pisos-revestimentos','categoria','.card');
 await go('/busca?q=zzzqq','sem-resultado','.k-state');
 try{await p.goto(B+'/busca?q=porcelanato');await p.waitForSelector('.card');await p.click('.card a');await p.waitForSelector('.pd h1');await p.waitForTimeout(900);await scan(p,L('produto'),issues);
  await p.locator('.pd .btn-primary:has-text("Adicionar"), .stickybuy .btn-primary').first().click();await p.waitForSelector('.added-t.in');await p.waitForTimeout(500);await scan(p,L('produto+toast'),issues,{scroll:false});
  await p.waitForTimeout(3500);
  await p.click('.cartbtn');await p.waitForSelector('.drawer.in .line');await p.waitForTimeout(700);await scan(p,L('carrinho'),issues,{scroll:false,scope:'.drawer'});
  await p.click('.drawer footer .btn-wa');await p.waitForSelector('#ckform');await p.waitForTimeout(600);await scan(p,L('checkout'),issues,{scroll:false,scope:'.drawer'});
  await p.click('label:has(input[value=entrega])');await p.waitForTimeout(500);await scan(p,L('checkout-entrega'),issues,{scroll:false,scope:'.drawer'});
 }catch(e){issues.set(L('fluxo')+'ERR',{label:L('fluxo'),t:'erro-fluxo',m:e.message.slice(0,100)})}
 await c.close();}
const arr=[...issues.values()];console.log(JSON.stringify(arr,null,0).replace(/\},\{/g,'},\n{'));console.log('TOTAL',arr.length);await b.close()})();
