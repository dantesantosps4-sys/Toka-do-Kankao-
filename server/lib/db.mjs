// Camada de banco: Postgres em produção (Supabase, schema "toca") e PGlite (Postgres embutido) em
// desenvolvimento/testes. Um único dialeto SQL (Postgres) nos dois ambientes.
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import { CATEGORIES } from './taxonomy.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');

const SCHEMA = `
CREATE TABLE IF NOT EXISTS products (
  sku text PRIMARY KEY, barcode text, gtin_ok boolean DEFAULT false, ref text, ncm text,
  name_src text NOT NULL, name text NOT NULL, name_manual boolean DEFAULT false,
  brand text, brand_manual boolean DEFAULT false, manufacturer text, model text, mfr_code text,
  category text NOT NULL, sub text, cat_manual boolean DEFAULT false,
  unit text, price double precision, box_m2 double precision, price_basis text, review_ok boolean DEFAULT false,
  active boolean NOT NULL DEFAULT true,
  image text, gallery jsonb NOT NULL DEFAULT '[]'::jsonb, image_source text, description text,
  attrs jsonb NOT NULL DEFAULT '{}'::jsonb, fkey text, grp text, featured boolean DEFAULT false,
  created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now()
);
CREATE INDEX IF NOT EXISTS ix_products_active ON products(active, category);
CREATE INDEX IF NOT EXISTS ix_products_grp ON products(grp);
CREATE TABLE IF NOT EXISTS categories (slug text PRIMARY KEY, name text NOT NULL, icon text, color text, position int DEFAULT 0, visible boolean DEFAULT true);
CREATE TABLE IF NOT EXISTS subcategories (category text NOT NULL, name text NOT NULL, position int DEFAULT 999, active boolean DEFAULT true, PRIMARY KEY (category, name));
CREATE TABLE IF NOT EXISTS catalogs (
  slug text PRIMARY KEY, title text NOT NULL, note text, rules jsonb NOT NULL, enabled boolean DEFAULT true, views int DEFAULT 0,
  created_by text, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS settings (k text PRIMARY KEY, v text);
CREATE TABLE IF NOT EXISTS users (
  id serial PRIMARY KEY, username text UNIQUE NOT NULL, pass_hash text NOT NULL, salt text NOT NULL,
  must_change boolean DEFAULT false, created_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS sessions (token_hash text PRIMARY KEY, user_id int NOT NULL, csrf text NOT NULL, expires bigint NOT NULL);
CREATE TABLE IF NOT EXISTS import_log (id serial PRIMARY KEY, ts timestamptz DEFAULT now(), filename text, usr text, summary jsonb);
CREATE TABLE IF NOT EXISTS media (name text PRIMARY KEY, kind text NOT NULL, data bytea NOT NULL, ctype text NOT NULL DEFAULT 'image/webp', updated_at timestamptz DEFAULT now());
CREATE TABLE IF NOT EXISTS meta (k text PRIMARY KEY, v text);
CREATE TABLE IF NOT EXISTS media_folders (slug text PRIMARY KEY, name text NOT NULL, position int DEFAULT 0, builtin boolean DEFAULT false);
CREATE TABLE IF NOT EXISTS media_files (
  id serial PRIMARY KEY, file text UNIQUE NOT NULL, name text NOT NULL, folder text NOT NULL DEFAULT 'outros', mode text NOT NULL DEFAULT 'square',
  orig_name text, hash text, w int, h int, bytes int, created_at timestamptz DEFAULT now(), updated_at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS ix_media_files_folder ON media_files(folder, created_at DESC);
CREATE INDEX IF NOT EXISTS ix_media_files_hash ON media_files(hash);
CREATE TABLE IF NOT EXISTS banners (id serial PRIMARY KEY, title text NOT NULL, image text, link text, position int DEFAULT 0, active boolean DEFAULT true, created_at timestamptz DEFAULT now());
ALTER TABLE categories ADD COLUMN IF NOT EXISTS image text;
ALTER TABLE products ADD COLUMN IF NOT EXISTS unit_src text;
ALTER TABLE catalogs ADD COLUMN IF NOT EXISTS cover text;
CREATE INDEX IF NOT EXISTS ix_products_featured ON products(featured) WHERE featured;
CREATE TABLE IF NOT EXISTS login_attempts (ip text NOT NULL, ts bigint NOT NULL);
CREATE TABLE IF NOT EXISTS privacy_requests (id serial PRIMARY KEY, ts timestamptz DEFAULT now(), tipo text NOT NULL, nome text NOT NULL, contato text NOT NULL, mensagem text, status text NOT NULL DEFAULT 'recebida');
CREATE TABLE IF NOT EXISTS security_log (id serial PRIMARY KEY, ts timestamptz DEFAULT now(), evento text NOT NULL, ip text, detalhe text);
CREATE INDEX IF NOT EXISTS ix_login_ip ON login_attempts(ip, ts);
CREATE TABLE IF NOT EXISTS game_scores (id serial PRIMARY KEY, week text NOT NULL, name text NOT NULL, score int NOT NULL, ip text, created_at timestamptz DEFAULT now());
CREATE INDEX IF NOT EXISTS ix_game_week ON game_scores(week, score DESC);
`;

export async function openDb(opts = {}) {
  const url = opts.url ?? process.env.DATABASE_URL;
  let drv;
  if (url) {
    const pg = (await import('pg')).default;
    pg.types.setTypeParser(20, (v) => parseInt(v, 10)); // int8 -> number
    // Na Vercel cada instância da função abre o próprio pool, e o papel do app no Supabase aceita poucas
    // conexões (10). Depois de cada publicação a CDN esvazia e as imagens acordam muitas instâncias ao mesmo
    // tempo, então o padrão na Vercel é 2 conexões por instância (PG_POOL_MAX continua mandando).
    const max = +process.env.PG_POOL_MAX || (process.env.VERCEL ? 2 : 3);
    const pool = new pg.Pool({ connectionString: url, max, ssl: process.env.PG_SSL === 'off' ? false : { rejectUnauthorized: false }, idleTimeoutMillis: 10000, connectionTimeoutMillis: 8000 });
    drv = {
      kind: 'pg',
      query: async (sql, p = []) => { const r = await retryBusy(() => pool.query(sql, p)); return { rows: r.rows, rowCount: r.rowCount }; },
      tx: async (fn) => { const c = await retryBusy(() => pool.connect()); try { await c.query('BEGIN'); const t = wrap({ query: async (s, p = []) => { const r = await c.query(s, p); return { rows: r.rows, rowCount: r.rowCount }; } }); const out = await fn(t); await c.query('COMMIT'); return out; } catch (e) { try { await c.query('ROLLBACK'); } catch { /* conexão perdida */ } throw e; } finally { c.release(); } },
      close: () => pool.end(),
    };
  } else {
    const { PGlite } = await import('@electric-sql/pglite');
    const dir = opts.dir ?? process.env.PGLITE_DIR ?? path.join(DATA_DIR, 'pgdata');
    if (dir !== 'memory://') fs.mkdirSync(dir, { recursive: true });
    const lite = new PGlite(dir === 'memory://' ? undefined : dir);
    await lite.waitReady;
    await lite.exec('CREATE SCHEMA IF NOT EXISTS toca; SET search_path TO toca;');
    drv = {
      kind: 'pglite',
      query: async (sql, p = []) => { const r = await lite.query(sql, p); return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length }; },
      tx: async (fn) => lite.transaction(async (t) => fn(wrap({ query: async (s, p = []) => { const r = await t.query(s, p); return { rows: r.rows, rowCount: r.affectedRows ?? r.rows.length }; } }))),
      close: () => lite.close(),
    };
  }
  const db = wrap(drv); db.kind = drv.kind; db.tx = drv.tx; db.close = drv.close;
  if (!opts.noInit) await init(db);
  return db;
}
// "too many connections" (53300) é passageiro: outra instância solta a conexão em instantes. Tenta de novo
// algumas vezes, com espera crescente, em vez de devolver erro ao cliente.
const BUSY = new Set(['53300', '53400']);
export async function retryBusy(fn, waits = [150, 400, 900, 1800]) {
  for (let i = 0; ; i++) {
    try { return await fn(); }
    catch (e) {
      if (!BUSY.has(e?.code) || i >= waits.length) throw e;
      await new Promise((r) => setTimeout(r, waits[i] + Math.floor(Math.random() * 100)));
    }
  }
}
function wrap(d) {
  return {
    all: async (sql, p) => (await d.query(sql, p)).rows,
    get: async (sql, p) => (await d.query(sql, p)).rows[0] ?? null,
    run: async (sql, p) => (await d.query(sql, p)).rowCount,
    exec: async (sql) => { await d.query(sql); },
  };
}
// Assinatura de tudo que init() grava: muda quando o schema, as categorias, os padrões ou as pastas mudam.
const FOLDERS = [['produtos', 'Produtos'], ['tintas-e-cores', 'Tintas e cores'], ['pisos-e-revestimentos', 'Pisos e revestimentos'], ['ferramentas', 'Ferramentas'], ['banners', 'Banners'], ['categorias', 'Categorias'], ['marcas', 'Marcas'], ['identidade-visual', 'Identidade visual'], ['outros', 'Outros arquivos']];
const DEFAULTS = {
  whatsapp: '5588999344679', store_name: 'Toca do Kankão', tagline: 'Tudo para construção',
  address: 'Rua São Sebastião, 20 – Centro, Monsenhor Tabosa – CE', hours: 'Seg a Sex: 7h às 18h · Sáb: 7h às 13h',
  instagram: 'tocadokankao', show_prices: '1', hero_title: 'A obra dos seus sonhos é garantida',
  hero_sub: 'Milhares de itens para construção e acabamento. Monte seu pedido e finalize direto no WhatsApp.',
};
const SCHEMA_RACE = new Set(['42P07', '42710', '23505']);
export const SCHEMA_TAG = crypto.createHash('sha1').update(JSON.stringify([SCHEMA, CATEGORIES, DEFAULTS, FOLDERS])).digest('hex').slice(0, 16);

// Cada instância nova chamava init() inteiro (~70 comandos) antes de responder, segurando conexões no pior
// momento. Agora uma consulta confere a assinatura e só roda o resto quando algo mudou.
export async function init(db, { force = false } = {}) {
  if (!force) {
    try { if ((await db.get("SELECT v FROM meta WHERE k='schema'"))?.v === SCHEMA_TAG) return; }
    catch (e) { if (e?.code !== '42P01') throw e; /* banco novo: tabela meta ainda não existe */ }
  }
  // Duas cópias iniciando juntas podem criar a mesma tabela ao mesmo tempo; o IF NOT EXISTS não cobre essa
  // corrida e o Postgres acusa "already exists" (42P07/42710) ou chave duplicada no catálogo (23505). A tabela
  // existe de qualquer jeito, então segue em frente.
  for (const stmt of SCHEMA.split(/;\s*\n/).map(s => s.trim()).filter(Boolean)) {
    try { await db.run(stmt); } catch (e) { if (!SCHEMA_RACE.has(e?.code)) throw e; }
  }
  // categorias novas entram sozinhas (ON CONFLICT preserva edições do painel); "hidden" nasce fora da vitrine
  for (let i = 0; i < CATEGORIES.length; i++) { const c = CATEGORIES[i]; await db.run('INSERT INTO categories(slug,name,icon,color,position,visible) VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT DO NOTHING', [c.slug, c.name, c.icon, c.color, i, !c.hidden]); }
  for (const [k, v] of Object.entries(DEFAULTS)) await db.run('INSERT INTO settings(k,v) VALUES ($1,$2) ON CONFLICT DO NOTHING', [k, v]);
  await db.run("INSERT INTO meta(k,v) VALUES ('version','1') ON CONFLICT DO NOTHING");
  for (let i = 0; i < FOLDERS.length; i++) await db.run('INSERT INTO media_folders(slug,name,position,builtin) VALUES ($1,$2,$3,true) ON CONFLICT DO NOTHING', [FOLDERS[i][0], FOLDERS[i][1], i]);
  await db.run("INSERT INTO meta(k,v) VALUES ('schema',$1) ON CONFLICT (k) DO UPDATE SET v=EXCLUDED.v", [SCHEMA_TAG]);
}
export const bumpVersion = (db) => db.run("UPDATE meta SET v=((v::bigint)+1)::text WHERE k='version'");
export const getVersion = async (db) => (await db.get("SELECT v FROM meta WHERE k='version'"))?.v ?? '0';
export async function getSettings(db) { return Object.fromEntries((await db.all('SELECT k,v FROM settings')).map(r => [r.k, r.v])); }
