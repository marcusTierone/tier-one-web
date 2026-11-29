// Signierte Tokens für den Kundenbereich (Login-Link und Sitzungs-Cookie)
import crypto from 'node:crypto';

export const env = (k, d) => (globalThis.Netlify?.env?.get(k) ?? process.env[k] ?? d);

function secret() {
  const s = env('T1_AUTH_SECRET');
  if (s) return s;
  const w = env('STRIPE_WEBHOOK_SECRET');
  if (!w) throw new Error('T1_AUTH_SECRET fehlt');
  return crypto.createHash('sha256').update('tierone-konto:' + w).digest('hex');
}

const b64 = (s) => Buffer.from(s).toString('base64url');

export function sign(payload, ttlSec) {
  const body = b64(JSON.stringify({ ...payload, exp: Math.floor(Date.now() / 1000) + ttlSec }));
  const mac = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  return `${body}.${mac}`;
}

export function verify(token, purpose) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [body, mac] = token.split('.');
  const expected = crypto.createHmac('sha256', secret()).update(body).digest('base64url');
  if (mac.length !== expected.length || !crypto.timingSafeEqual(Buffer.from(mac), Buffer.from(expected))) return null;
  let p;
  try { p = JSON.parse(Buffer.from(body, 'base64url').toString()); } catch { return null; }
  if (!p.exp || p.exp < Date.now() / 1000) return null;
  if (purpose && p.p !== purpose) return null;
  return p;
}

export const COOKIE = 't1_session';
export function readCookie(req, name = COOKIE) {
  const c = req.headers.get('cookie') || '';
  const m = c.match(new RegExp(`(?:^|;\\s*)${name}=([^;]+)`));
  return m ? decodeURIComponent(m[1]) : null;
}
export function sessionFrom(req) {
  return verify(readCookie(req), 'session');
}
export const normEmail = (e) => String(e || '').trim().toLowerCase();
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(e) && e.length <= 200;
