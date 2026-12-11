// Importa a planilha de produtos para o banco (local: PGlite; com DATABASE_URL: Postgres/Supabase).
// Uso: node scripts/seed.mjs caminho/da/planilha.xlsx [--desativar-ausentes]
import fs from 'node:fs';
import { openDb } from '../server/lib/db.mjs';
import { readRows, mapRecords, applyImport } from '../server/lib/importer.mjs';

const file = process.argv[2];
if (!file) { console.error('Informe a planilha: node scripts/seed.mjs planilha.xlsx'); process.exit(1); }
const db = await openDb();
const rows = await readRows(fs.readFileSync(file), file);
const { records, errors, warnings } = mapRecords(rows);
console.log(`Linhas lidas: ${records.length} | erros: ${errors.length} | avisos: ${warnings.length}`);
errors.slice(0, 20).forEach(e => console.log('ERRO', e));
const t0 = Date.now();
const sum = await applyImport(db, records, { deactivateMissing: process.argv.includes('--desativar-ausentes'), filename: file.split('/').pop(), user: 'cli' });
await db.run("UPDATE meta SET v=((v::bigint)+1)::text WHERE k='version'");
console.log(sum, `(${((Date.now() - t0) / 1000).toFixed(1)}s)`);
const c = await db.get('SELECT COUNT(*)::int n, SUM(CASE WHEN active THEN 1 ELSE 0 END)::int a, COUNT(DISTINCT grp)::int g FROM products');
console.log(`Total no banco: ${c.n} | ativos: ${c.a} | famílias: ${c.g}`);
await db.close();
