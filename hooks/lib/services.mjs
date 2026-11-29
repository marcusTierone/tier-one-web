// Gemeinsame Zugriffe auf Stripe und Brevo
import { env } from './auth.mjs';

export const FROM = () => env('MAIL_FROM', 'tierone@bml-advisory.com');
export const INTERNAL = () => env('MAIL_INTERNAL', 'tierone@bml-advisory.com');

export async function stripeGet(path) {
  const r = await fetch(`https://api.stripe.com/v1/${path}`, { headers: { Authorization: `Bearer ${env('STRIPE_SECRET_KEY')}` } });
  if (!r.ok) throw new Error(`Stripe ${path.split('?')[0]}: ${r.status} ${(await r.text()).slice(0, 200)}`);
  return r.json();
}

export async function sendMail({ to, toName, subject, html, attachment, replyTo }) {
  const body = {
    sender: { name: 'Tier One International', email: FROM() },
    to: [{ email: to, ...(toName ? { name: toName } : {}) }],
    replyTo: { email: replyTo || FROM(), name: 'Tier One International' },
    subject, htmlContent: html,
    ...(attachment ? { attachment } : {}),
  };
  if (env('MAIL_DRY_RUN') === '1') { console.log('[DRY RUN]', to, subject); return; }
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': env('BREVO_API_KEY'), 'content-type': 'application/json', accept: 'application/json' },
    body: JSON.stringify(body),
  });
  if (!r.ok) throw new Error(`Brevo ${r.status}: ${(await r.text()).slice(0, 200)}`);
}
