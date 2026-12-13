# Magic Rewards și cardul despre noi înainte de FAQ

Bază `ab6843e`, ramură `codex/landing-rewards-faq-order`. Ordinea comună RO/EN și desktop/mobil devine: Calendarul cadourilor → Magic Rewards → Cine se află în spatele poveștii → întrebări frecvente → rețele sociale și contact.

`src/routes/index.tsx` mută cele două carduri înainte de FAQ, scoțând numai cardul despre noi din interiorul secțiunii de contact. `src/styles.css` reduce paddingul vertical și distanța dintre conținut și butonul cardului despre noi. Textul, traducerile, linkurile, întrebările, stilul tematic și centrările rămân păstrate. Fără migrări, API-uri, schimbări comerciale sau integrări externe.

Verificări cerute: typecheck, cele 637 teste, lint, build și dry-run Cloudflare. Probe browser înainte/după la 1440/320/390 px, Chromium/WebKit, RO/EN: ordinea DOM și vizuală, un singur exemplar al fiecărui card, înălțime redusă, CTA-uri, deschidere/închidere FAQ, fără overflow sau erori JavaScript. Capturi și măsurători în `.local-artifacts/rewards-faq/`. Rezultatele finale, CI și versiunea publicată se consemnează în receipt-ul PR-ului; acest document nu confirmă singur publicarea.

Rollback prin versiunea Worker anterioară, fără restaurare DB. Testele nu trimit comenzi, plăți sau mesaje clienților.
