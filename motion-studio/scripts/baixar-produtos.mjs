// Baixa as fotos REAIS dos produtos ativos pela API pública do site (ids em produtos.json). Não alteramos as imagens.
import fs from "node:fs";
const BASE = process.env.SITE ?? "https://toka-do-kankao.vercel.app";
const P = JSON.parse(fs.readFileSync("scripts/produtos.json", "utf8")); fs.mkdirSync("public/produtos", { recursive: true });
for (const [slug, p] of Object.entries(P)) {
  const r = await fetch(BASE + p.img); if (!r.ok) throw new Error(slug + " " + r.status);
  fs.writeFileSync(`public/produtos/${slug}.webp`, Buffer.from(await r.arrayBuffer())); console.log("ok", slug, p.nome);
}
