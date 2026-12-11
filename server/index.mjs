import fs from 'node:fs';
import path from 'node:path';
import { openDb, DATA_DIR } from './lib/db.mjs';
import { createApp, ensureAdmin } from './app.mjs';
import { readRows, mapRecords, applyImport } from './lib/importer.mjs';

const db = await openDb();
const first = await ensureAdmin(db);
if (first) {
  console.log('\n=== PRIMEIRO ACESSO AO PAINEL (/admin) ===');
  console.log(`Usuário: ${first.username}`);
  console.log(first.password ? `Senha temporária: ${first.password}  (será exigida a troca no primeiro login)` : 'Senha definida pela variável ADMIN_PASSWORD.');
  console.log('==========================================\n');
}
const seedFile = process.env.PRODUCTS_FILE || path.join(DATA_DIR, 'produtos.xlsx');
if (!(await db.get('SELECT COUNT(*)::int n FROM products')).n && fs.existsSync(seedFile)) {
  const { records, errors } = mapRecords(await readRows(fs.readFileSync(seedFile), seedFile));
  const sum = await applyImport(db, records, { filename: path.basename(seedFile), user: 'inicializacao' });
  console.log(`Catálogo importado de ${seedFile}: ${sum.created} produtos (${sum.newActive} ativos), ${errors.length} linhas com erro.`);
}
if (!(await db.get('SELECT COUNT(*)::int n FROM products')).n) console.log('Banco sem produtos. Importe a planilha: npm run seed -- caminho/planilha.xlsx  (ou pelo painel > Importar).');
const { app } = createApp(db);
const port = +process.env.PORT || 3000;
app.listen(port, () => console.log(`Loja no ar: http://localhost:${port}  |  Painel: http://localhost:${port}/admin`));
