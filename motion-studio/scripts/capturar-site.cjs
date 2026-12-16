// Grava a navegação REAL do site público (busca por "cimento" → resultados → produto → pedido). Sem dados pessoais, sem admin.
const { chromium } = require("playwright"); const fs = require("fs");
(async () => {
  fs.mkdirSync("public/captura", { recursive: true });
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 1280, height: 720 }, recordVideo: { dir: "out/rec", size: { width: 1280, height: 720 } } });
  const p = await ctx.newPage(); const w = (ms) => p.waitForTimeout(ms);
  await p.goto("https://toka-do-kankao.vercel.app/", { waitUntil: "networkidle" }); await w(500);
  const rec = p.getByText("Recusar opcionais"); if (await rec.count()) await rec.first().click(); await w(900);
  const inp = p.locator('input[name="q"]').first(); await inp.click(); await w(300); await inp.type("cimento", { delay: 170 }); await w(900);
  await inp.press("Enter"); await p.waitForLoadState("networkidle"); await w(1800);
  await p.mouse.wheel(0, 420); await w(1200);
  const a = p.locator('a[href^="/produto/"]').first(); if (await a.count()) { await a.click(); await p.waitForLoadState("networkidle"); await w(2200); }
  await p.mouse.wheel(0, 300); await w(1500);
  const path = await p.video().path(); await ctx.close(); await b.close(); fs.copyFileSync(path, "out/rec/captura.webm"); console.log("ok", path);
})();
