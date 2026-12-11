// Entrada serverless (Vercel): o Express roda como uma função; o banco é o Postgres do Supabase (DATABASE_URL).
import { openDb } from '../server/lib/db.mjs';
import { createApp, ensureAdmin } from '../server/app.mjs';

let ready;
function boot() {
  return (ready ||= (async () => {
    const db = await openDb({ noInit: process.env.SKIP_DB_INIT === '1' });
    await ensureAdmin(db);
    return createApp(db).app;
  })().catch((e) => { ready = null; throw e; }));
}
export default async function handler(req, res) {
  try { (await boot())(req, res); }
  catch (e) { console.error('boot', e); res.statusCode = 503; res.setHeader('Content-Type', 'text/plain; charset=utf-8'); res.end('Loja temporariamente indisponível. Tente novamente em instantes.'); }
}
