import test from 'node:test';
import assert from 'node:assert/strict';
import { init, retryBusy, SCHEMA_TAG } from '../server/lib/db.mjs';

// banco falso: guarda os comandos e responde à leitura da assinatura
function fakeDb(tag) {
  const calls = [];
  return {
    calls,
    get: async (sql) => { calls.push(sql); if (tag === 'missing') { const e = new Error('relation "meta" does not exist'); e.code = '42P01'; throw e; } return tag ? { v: tag } : null; },
    run: async (sql) => { calls.push(sql); return 1; },
  };
}

test('init pula o schema quando a assinatura já está gravada', async () => {
  const db = fakeDb(SCHEMA_TAG);
  await init(db);
  assert.equal(db.calls.length, 1);
});

test('init roda tudo e grava a assinatura quando ela mudou ou o banco é novo', async () => {
  for (const tag of ['antiga', null, 'missing']) {
    const db = fakeDb(tag);
    await init(db);
    assert.ok(db.calls.length > 20);
    assert.match(db.calls.at(-1), /INSERT INTO meta\(k,v\) VALUES \('schema'/);
  }
});

test('init force ignora a assinatura', async () => {
  const db = fakeDb(SCHEMA_TAG);
  await init(db, { force: true });
  assert.ok(db.calls.length > 20);
});

test('retryBusy tenta de novo só em "too many connections"', async () => {
  let n = 0;
  const busy = () => { n++; if (n < 3) { const e = new Error('too many connections'); e.code = '53300'; throw e; } return 'ok'; };
  assert.equal(await retryBusy(busy, [1, 1, 1]), 'ok');
  assert.equal(n, 3);

  let m = 0;
  const other = () => { m++; const e = new Error('syntax'); e.code = '42601'; throw e; };
  await assert.rejects(retryBusy(other, [1, 1, 1]), /syntax/);
  assert.equal(m, 1);

  let k = 0;
  const always = () => { k++; const e = new Error('too many connections'); e.code = '53300'; throw e; };
  await assert.rejects(retryBusy(always, [1, 1]), /too many/);
  assert.equal(k, 3);
});

test('init segue em frente quando outra cópia criou a tabela ao mesmo tempo', async () => {
  const db = fakeDb('antiga');
  let thrown = 0;
  const run = db.run;
  db.run = async (sql) => {
    if (/CREATE TABLE IF NOT EXISTS security_log/.test(sql)) { thrown++; const e = new Error('relation "security_log" already exists'); e.code = '42P07'; throw e; }
    return run(sql);
  };
  await init(db);
  assert.equal(thrown, 1);
  assert.match(db.calls.at(-1), /INSERT INTO meta\(k,v\) VALUES \('schema'/);
});

test('init não engole outros erros do schema', async () => {
  const db = fakeDb('antiga');
  db.run = async () => { const e = new Error('permission denied'); e.code = '42501'; throw e; };
  await assert.rejects(init(db), /permission denied/);
});
