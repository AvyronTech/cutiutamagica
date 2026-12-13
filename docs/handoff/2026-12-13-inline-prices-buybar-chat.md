# Prețuri inline, selector lateral și antetul asistentului

Bază `da70d31`, ramură `codex/compact-controls-assistant`. Cerințele acestui lot au prioritate față de aranjările istorice cu prețul anterior deasupra și plus/minus vertical.

- **Catalog RO/EN:** prețul anterior documentat stă în stânga celui redus, pe același rând cu bucățile, inclusiv la 320 px. Dimensiunile și centrarea cardurilor din lotul anterior rămân păstrate. Economia și CTA rămân dedesubt. Nu se modifică sumele sau promoțiile.
- **Magia care urmează:** numai pe mobil, perechea de săgeți este centrată. Numărătorul rămâne separat în stânga și nu deplasează centrul perechii. Navigarea existentă și desktopul sunt păstrate.
- **Bara de cumpărare a produsului:** minus → bucăți → plus pe orizontală, între prețuri și Adaugă în coș. Aceeași stare a cantității controlează selectorul principal, totalul și coșul; limitele 1–5 rămân. Eticheta redundantă de total este omisă numai în această bară. Aranjarea adaptivă rezervă spațiu pentru EN la 320 px, inclusiv cinci bucăți. Pragurile de afișare, ascunderea la subsol/dialog și desktopul rămân păstrate.
- **Asistent:** pictograma Sparkles din antet este înlocuită cu MessageCircleMore din biblioteca Lucide existentă. Subtitlul „Asistent virtual · răspuns în câteva clipe” are un rând propriu complet, fără trunchiere sau trecere pe două rânduri; aceeași regulă pentru EN. Titlul, închiderea, conversația, contrastul și efectul glass sunt păstrate. Mesajele configurabile ale operatorului pot continua să se încadreze natural când AI nu este activ.

## Verificări

Typecheck, 644 teste / 100 fișiere, lint, build normal și build producție/dry-run. Rezultatele finale de CI, publicare și verificare live se consemnează în receipt-ul PR-ului.

- `scripts/test-catalog-purchase-layout.mjs`: 30 scenarii catalog complet/filtrat, RO/EN, Chromium/WebKit, 320–1920 px. Verifică explicit poziția prețului anterior, rândul comun, prețurile 1–5, economiile, bucățile adăugate în coș și, pe mobil, centrarea săgeților și navigarea efectivă.
- `scripts/test-product-buy-quantity.mjs`: cele cinci modele disponibile, RO/EN, ecran 320/390/430 px și WebKit, plus desktop păstrat; selector lateral, pragul de afișare, limite, total, sincronizarea selectorului principal și adăugarea a trei bucăți în coș.
- `scripts/test-chat-header-browser.mjs`: șase profiluri RO/EN, 320/390/1440 px, Chromium/WebKit; măsoară dreptunghiurile textului complet pentru a confirma un singur rând, vizibilitatea, lipsa depășirilor și pictograma. Deschiderea antetului se verifică fără trimiterea vreunui mesaj. În copia locală izolată se poate folosi `CHAT_QA_PUBLIC_CONFIG` cu snapshotul read-only al configurației publice; acesta verifică UI, fără a simula un răspuns AI.

Capturi și rezultate private în `.local-artifacts/compact-controls-assistant/`. Copia temporară D1 este separată de producție. Nu se plasează comenzi, plăți sau mesaje reale și nu se activează servicii AI.

Fără migrări, API-uri, dependențe sau configurări externe noi. Rollback: Worker `adbe3599-cb4d-47ad-9d80-4425b09a2939`, schema 116.
