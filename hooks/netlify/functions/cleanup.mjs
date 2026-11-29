// Tägliche Löschung technischer Daten (siehe Datenschutzerklärung 5a „Technische Verarbeitung“)
// konto_rl (Missbrauchsschutz) und konto_used (Anmeldelinks): nach 30 Tagen · email_log (Versandprotokoll): nach 12 Monaten
import { getStore } from '@netlify/blobs';

export const config = { schedule: '@daily' };

const DAY = 24 * 3600 * 1000;

async function sweep(name, isOld) {
  const store = getStore(name);
  let removed = 0;
  for await (const page of store.list({ paginate: true })) {
    for (const b of page.blobs) {
      const v = await store.get(b.key);
      if (isOld(b.key, v)) { await store.delete(b.key); removed++; }
    }
  }
  return removed;
}

export default async () => {
  const now = Date.now();
  const r = {
    konto_rl: await sweep('konto_rl', (k) => Number(k.split(':').pop()) * 3600000 < now - 30 * DAY),
    konto_used: await sweep('konto_used', (k, v) => Number(v) * 1000 < now - 30 * DAY),
    email_log: await sweep('email_log', (k, v) => !v || Date.parse(v) < now - 365 * DAY),
  };
  console.log('cleanup', JSON.stringify(r));
  return new Response(JSON.stringify(r), { headers: { 'content-type': 'application/json' } });
};
