# tierone-hooks

Netlify-Projekt `tierone-hooks` (Site-ID 3096cd84-7720-4a0b-9170-961a05421b5e).
Stripe-Webhook `we_1UgpKaAKAF8Lqu4QiIUjLDK0` → `https://tierone-hooks.netlify.app/api/stripe-webhook`.

Nach dem Kauf: Kunden-Mail (DE/EN/ES) mit Produktlink und Rechnung (Link + PDF) über Brevo, interne Kopie an tierone@bml-advisory.com.
Jede Mail-Art höchstens einmal je Kauf (Netlify Blobs, Store `email_log`).

Umgebungsvariablen nur in Netlify: STRIPE_SECRET_KEY (Restricted Key, Lesezugriff Checkout Sessions + Invoices), STRIPE_WEBHOOK_SECRET, BREVO_API_KEY; optional MAIL_FROM, MAIL_INTERNAL, MAIL_DRY_RUN=1.

## Kundenbereich `/konto`
Login per E-Mail-Link (30 Min., einmalig; GET zeigt nur einen Knopf, damit Mail-Scanner den Link nicht verbrauchen), Sitzungs-Cookie 7 Tage.
Käufe werden live aus Stripe gelesen (Checkout Sessions mit `metadata.key`, Kundensuche unabhängig von Groß-/Kleinschreibung).
Produkt- und Rechnungslinks `/api/konto/go|invoice?s=<session>` nur mit Anmeldung und nur für eigene Käufe.
Stripe-Schlüssel braucht Lesen: Checkout Sessions, Rechnungen, Kunden. Optional `T1_AUTH_SECRET` (sonst aus STRIPE_WEBHOOK_SECRET abgeleitet).

## Selbstauskunft und Datenraum (Supabase Frankfurt)
- `/konto/selbstauskunft`: Online-Formular (DE/EN/ES), Pflichtfelder, PEP-Frage, Ertragsqualität. Ergebnis als PDF + JSON in `00_Selbstauskunft`, PDF per Mail an Kunde und Team.
- `/api/konto/selbstauskunft.pdf`: leeres, ausfüllbares PDF.
- Upload direkt vom Browser in den privaten Bucket `datenraum` (signierte Upload-Adresse), Ordner je Kunde `kunden/<email-slug>-<hash>/{00_Selbstauskunft,01_Unternehmen,02_Finanzen,03_Bonitaet,04_Objekt,05_Sonstiges}`. Team bekommt je Upload eine Mail mit 7-Tage-Links.
- Nur Kunden mit Check/Dossier/ähnlichem Kauf haben einen Datenraum.
- Env: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY; optional KONTO_URL.
