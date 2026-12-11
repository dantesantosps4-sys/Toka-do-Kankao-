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
export function createSession(db, userId) {
  const token = crypto.randomBytes(32).toString('base64url'), csrf = crypto.randomBytes(24).toString('base64url');
  db.prepare('DELETE FROM sessions WHERE expires < ?').run(Date.now());
  db.prepare('INSERT INTO sessions(token_hash,user_id,csrf,expires) VALUES (?,?,?,?)').run(sha(token), userId, csrf, Date.now() + SESSION_TTL);
  return { token, csrf };
}
export function getSession(db, token) {
  if (!token) return null;
  const s = db.prepare('SELECT s.csrf, s.expires, u.id, u.username, u.must_change FROM sessions s JOIN users u ON u.id=s.user_id WHERE s.token_hash=?').get(sha(token));
  if (!s || s.expires < Date.now()) return null;
  return s;
}
export function destroySession(db, token) { if (token) db.prepare('DELETE FROM sessions WHERE token_hash=?').run(sha(token)); }
export function destroyUserSessions(db, userId, exceptToken) {
  db.prepare('DELETE FROM sessions WHERE user_id=? AND token_hash<>?').run(userId, exceptToken ? sha(exceptToken) : '');
}
const attempts = new Map();
export function loginThrottle(ip) {
  const now = Date.now(), a = (attempts.get(ip) || []).filter(t => now - t < 15 * 60 * 1000);
  attempts.set(ip, a);
  return { blocked: a.length >= 6, fail: () => { a.push(Date.now()); attempts.set(ip, a); }, ok: () => attempts.delete(ip) };
}
export function strongEnough(pw) { return typeof pw === 'string' && pw.length >= 10 && /[a-zA-Z]/.test(pw) && /\d/.test(pw); }
