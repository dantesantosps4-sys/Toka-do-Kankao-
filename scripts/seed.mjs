// Importa a planilha de produtos para o banco local.
// Uso: node scripts/seed.mjs caminho/da/planilha.xlsx [--desativar-ausentes]
import fs from 'node:fs';
import { openDb } from '../server/lib/db.mjs';
import { readRows, mapRecords, applyImport } from '../server/lib/importer.mjs';

const file = process.argv[2];
if (!file) { console.error('Informe a planilha: node scripts/seed.mjs planilha.xlsx'); process.exit(1); }
const db = openDb();
const rows = await readRows(fs.readFileSync(file), file);
const { records, errors, warnings } = mapRecords(rows);
console.log(`Linhas lidas: ${records.length} | erros: ${errors.length} | avisos: ${warnings.length}`);
errors.slice(0, 20).forEach(e => console.log('ERRO', e));
const sum = applyImport(db, records, { deactivateMissing: process.argv.includes('--desativar-ausentes'), filename: file, user: 'cli' });
console.log(sum);
const c = db.prepare('SELECT COUNT(*) n, SUM(active) a, COUNT(DISTINCT grp) g FROM products').get();
console.log(`Total no banco: ${c.n} | ativos: ${c.a} | famílias: ${c.g}`);
