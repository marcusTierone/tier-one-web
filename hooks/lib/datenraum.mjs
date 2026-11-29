// Datenraum je Kunde in Supabase Storage (Frankfurt), privater Bucket „datenraum“
import crypto from 'node:crypto';
import { env } from './auth.mjs';

export const BUCKET = 'datenraum';
export const CATEGORIES = ['00_Selbstauskunft', '01_Unternehmen', '02_Finanzen', '03_Bonitaet', '04_Objekt', '05_Sonstiges'];
export const ALLOWED_EXT = ['pdf', 'jpg', 'jpeg', 'png', 'heic', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'txt', 'zip'];
export const MAX_BYTES = 50 * 1024 * 1024;

const base = () => {
  const u = env('SUPABASE_URL');
  if (!u) throw new Error('SUPABASE_URL fehlt');
  return u.replace(/\/$/, '') + '/storage/v1';
};
const headers = (extra = {}) => {
  const k = env('SUPABASE_SERVICE_ROLE_KEY');
  if (!k) throw new Error('SUPABASE_SERVICE_ROLE_KEY fehlt');
  // Neue Supabase-Schlüssel (sb_secret_…) sind keine JWTs: nur als apikey senden, das Gateway setzt die Rolle.
  // Alte service_role-Schlüssel (JWT, beginnen mit eyJ) zusätzlich als Bearer.
  return { apikey: k, ...(k.startsWith('eyJ') ? { authorization: `Bearer ${k}` } : {}), ...extra };
};
const enc = (p) => p.split('/').map(encodeURIComponent).join('/');

async function call(method, path, body, extraHeaders = {}) {
  const isJson = body && !(body instanceof Uint8Array) && !(body instanceof ArrayBuffer) && !(body instanceof Buffer);
  const r = await fetch(base() + path, {
    method,
    headers: headers({ ...(isJson ? { 'content-type': 'application/json' } : {}), ...extraHeaders }),
    body: body == null ? undefined : isJson ? JSON.stringify(body) : body,
  });
  const text = await r.text();
  let data; try { data = JSON.parse(text); } catch { data = text; }
  if (!r.ok) { const e = new Error(`Supabase ${method} ${path.split('?')[0]}: ${r.status} ${text.slice(0, 200)}`); e.status = r.status; e.data = data; throw e; }
  return data;
}

let bucketReady = false;
export async function ensureBucket() {
  if (bucketReady) return;
  try {
    await call('POST', '/bucket', { id: BUCKET, name: BUCKET, public: false, file_size_limit: MAX_BYTES });
  } catch (e) {
    if (!(e.status === 409 || /already exists|Duplicate/i.test(String(e.message)))) throw e;
  }
  bucketReady = true;
}

// Ordner je Kunde: lesbar fürs Team + kurzer Hash, damit nichts kollidiert
export function customerFolder(email) {
  const e = String(email).trim().toLowerCase();
  const slug = e.replace(/@/, '_at_').replace(/[^a-z0-9_]+/g, '-').replace(/^-|-$/g, '').slice(0, 60);
  return `kunden/${slug}-${crypto.createHash('sha256').update(e).digest('hex').slice(0, 6)}`;
}

export function safeFileName(name) {
  const n = String(name || 'datei').normalize('NFKD').replace(/[̀-ͯ]/g, '');
  const ext = (n.match(/\.([a-z0-9]{1,5})$/i)?.[1] || '').toLowerCase();
  const stem = n.replace(/\.[^.]*$/, '').replace(/[^A-Za-z0-9._-]+/g, '_').replace(/^_+|_+$/g, '').slice(0, 80) || 'datei';
  return { name: ext ? `${stem}.${ext}` : stem, ext };
}

export const stamp = (d = new Date()) => d.toISOString().slice(0, 16).replace(/[-:]/g, '').replace('T', '-');

export async function signedUploadUrl(path) {
  await ensureBucket();
  const r = await call('POST', `/object/upload/sign/${BUCKET}/${enc(path)}`, {});
  return base() + (r.url.startsWith('/') ? r.url : '/' + r.url);
}

export async function putObject(path, bytes, contentType) {
  await ensureBucket();
  return call('POST', `/object/${BUCKET}/${enc(path)}`, bytes, { 'content-type': contentType, 'x-upsert': 'true' });
}

export async function signedDownloadUrl(path, expiresIn = 60) {
  const r = await call('POST', `/object/sign/${BUCKET}/${enc(path)}`, { expiresIn });
  return base() + (r.signedURL.startsWith('/') ? r.signedURL : '/' + r.signedURL);
}

export async function listFiles(prefix) {
  await ensureBucket();
  const r = await call('POST', `/object/list/${BUCKET}`, { prefix, limit: 1000, sortBy: { column: 'created_at', order: 'desc' } });
  return (r || []).filter((o) => o.id); // Ordner haben keine id
}

export async function exists(path) {
  const dir = path.slice(0, path.lastIndexOf('/'));
  const file = path.slice(path.lastIndexOf('/') + 1);
  return (await listFiles(dir)).some((o) => o.name === file);
}

// Ganzer Datenraum eines Kunden: { kategorie: [ {name, path, size, created} ] }
export async function listDatenraum(email) {
  const folder = customerFolder(email);
  const out = {};
  await Promise.all(CATEGORIES.map(async (c) => {
    out[c] = (await listFiles(`${folder}/${c}`)).map((o) => ({ name: o.name, path: `${folder}/${c}/${o.name}`, size: o.metadata?.size || 0, created: o.created_at }));
  }));
  return out;
}
