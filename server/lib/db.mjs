import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import { CATEGORIES } from './taxonomy.mjs';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
export const DATA_DIR = process.env.DATA_DIR ? path.resolve(process.env.DATA_DIR) : path.join(ROOT, 'data');
export const MEDIA_DIR = path.join(DATA_DIR, 'media');

export function openDb(file = path.join(DATA_DIR, 'loja.db')) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const db = new DatabaseSync(file);
  db.exec(`
    PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;
    CREATE TABLE IF NOT EXISTS products (
      sku TEXT PRIMARY KEY, barcode TEXT, gtin_ok INTEGER DEFAULT 0, ref TEXT, ncm TEXT,
      name_src TEXT NOT NULL, name TEXT NOT NULL, name_manual INTEGER DEFAULT 0,
      brand TEXT, brand_manual INTEGER DEFAULT 0,
      category TEXT NOT NULL, sub TEXT, cat_manual INTEGER DEFAULT 0,
      unit TEXT, price REAL, active INTEGER NOT NULL DEFAULT 1,
      image TEXT, image_source TEXT, description TEXT,
      attrs TEXT NOT NULL DEFAULT '{}', fkey TEXT, grp TEXT, featured INTEGER DEFAULT 0,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS ix_products_active ON products(active, category);
    CREATE INDEX IF NOT EXISTS ix_products_grp ON products(grp);
    CREATE TABLE IF NOT EXISTS categories (
      slug TEXT PRIMARY KEY, name TEXT NOT NULL, icon TEXT, color TEXT, position INTEGER DEFAULT 0, visible INTEGER DEFAULT 1
    );
    CREATE TABLE IF NOT EXISTS catalogs (
      slug TEXT PRIMARY KEY, title TEXT NOT NULL, note TEXT, rules TEXT NOT NULL,
      enabled INTEGER DEFAULT 1, views INTEGER DEFAULT 0, created_by TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP, updated_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS settings (k TEXT PRIMARY KEY, v TEXT);
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT UNIQUE NOT NULL, pass_hash TEXT NOT NULL, salt TEXT NOT NULL,
      must_change INTEGER DEFAULT 0, created_at TEXT DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS sessions (
      token_hash TEXT PRIMARY KEY, user_id INTEGER NOT NULL, csrf TEXT NOT NULL, expires INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS import_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT DEFAULT CURRENT_TIMESTAMP, filename TEXT, user TEXT, summary TEXT
    );
  `);
  const n = db.prepare('SELECT COUNT(*) c FROM categories').get().c;
  if (!n) {
    const ins = db.prepare('INSERT INTO categories(slug,name,icon,color,position) VALUES (?,?,?,?,?)');
    CATEGORIES.forEach((c, i) => ins.run(c.slug, c.name, c.icon, c.color, i));
  }
  const defaults = {
    whatsapp: '5588999344679', store_name: 'Toca do Kankão', tagline: 'Tudo para construção',
    address: 'Rua São Sebastião, 20 – Centro, Monsenhor Tabosa – CE', hours: 'Seg a Sex: 7h às 18h · Sáb: 7h às 13h',
    instagram: 'tocadokankao', show_prices: '1', hero_title: 'A obra dos seus sonhos é garantida', hero_sub: 'Milhares de itens para construção e acabamento. Monte seu pedido e finalize direto no WhatsApp.',
  };
  const get = db.prepare('SELECT 1 FROM settings WHERE k=?'), put = db.prepare('INSERT INTO settings(k,v) VALUES (?,?)');
  for (const [k, v] of Object.entries(defaults)) if (!get.get(k)) put.run(k, v);
  return db;
}

const depth = new WeakMap();
export function tx(db, fn) {
  const d = depth.get(db) || 0;
  if (d > 0) return fn(); // transação já aberta: reaproveita
  db.exec('BEGIN'); depth.set(db, 1);
  try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; } finally { depth.set(db, 0); }
}
export function getSettings(db) {
  return Object.fromEntries(db.prepare('SELECT k,v FROM settings').all().map(r => [r.k, r.v]));
}
