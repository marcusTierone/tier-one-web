# tierone-hooks

Netlify-Projekt `tierone-hooks` (Site-ID 3096cd84-7720-4a0b-9170-961a05421b5e).
Stripe-Webhook `we_1UgpKaAKAF8Lqu4QiIUjLDK0` → `https://tierone-hooks.netlify.app/api/stripe-webhook`.

Nach dem Kauf: Kunden-Mail (DE/EN/ES) mit Produktlink und Rechnung (Link + PDF) über Brevo, interne Kopie an tierone@bml-advisory.com.
Jede Mail-Art höchstens einmal je Kauf (Netlify Blobs, Store `email_log`).

Umgebungsvariablen nur in Netlify: STRIPE_SECRET_KEY (Restricted Key, Lesezugriff Checkout Sessions + Invoices), STRIPE_WEBHOOK_SECRET, BREVO_API_KEY; optional MAIL_FROM, MAIL_INTERNAL, MAIL_DRY_RUN=1.
