import crypto from 'node:crypto';
import { promisify } from 'node:util';
const scrypt = promisify(crypto.scrypt);
const sha = (s) => crypto.createHash('sha256').update(s).digest('hex');
export async function hashPassword(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const h = (await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 })).toString('hex');
  return { hash: h, salt };
}
export async function verifyPassword(pw, hash, salt) {
  const h = (await scrypt(pw, salt, 64, { N: 16384, r: 8, p: 1 }));
  const b = Buffer.from(hash, 'hex');
  return b.length === h.length && crypto.timingSafeEqual(b, h);
}
export const SESSION_TTL = 12 * 3600 * 1000;
export async function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('base64url'), csrf = crypto.randomBytes(24).toString('base64url');
  await db.run('DELETE FROM sessions WHERE expires < $1', [Date.now()]);
  await db.run('INSERT INTO sessions(token_hash,user_id,csrf,expires) VALUES ($1,$2,$3,$4)', [sha(token), userId, csrf, Date.now() + SESSION_TTL]);
  return { token, csrf };
}
export async function getSession(db, token) {
  if (!token) return null;
  const s = await db.get('SELECT s.csrf, s.expires, u.id, u.username, u.must_change FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=$1', [sha(token)]);
  if (!s || Number(s.expires) < Date.now()) return null;
  return s;
}
export async function destroySession(db, token) { if (token) await db.run('DELETE FROM sessions WHERE token_hash=$1', [sha(token)]); }
export async function destroyUserSessions(db, userId, exceptToken) {
  await db.run('DELETE FROM sessions WHERE user_id=$1 AND token_hash<>$2', [userId, exceptToken ? sha(exceptToken) : '']);
}
// Limite de tentativas de login guardado no banco (funciona em ambiente serverless).
const WINDOW = 15 * 60 * 1000;
export async function loginThrottle(db, ip) {
  const now = Date.now();
  await db.run('DELETE FROM login_attempts WHERE ts < $1', [now - WINDOW]);
  const n = (await db.get('SELECT COUNT(*) n FROM login_attempts WHERE ip=$1', [ip])).n;
  return {
    blocked: Number(n) >= 6,
    fail: () => db.run('INSERT INTO login_attempts(ip,ts) VALUES ($1,$2)', [ip, Date.now()]),
    ok: () => db.run('DELETE FROM login_attempts WHERE ip=$1', [ip]),
  };
}
export function strongEnough(pw) { return typeof pw === 'string' && pw.length >= 10 && /[a-zA-Z]/.test(pw) && /\d/.test(pw); }
