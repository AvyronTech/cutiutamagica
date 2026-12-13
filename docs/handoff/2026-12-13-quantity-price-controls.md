# Prețuri și cantitate în carusele și bara mobilă de cumpărare

Bază `4475c08`, ramură `codex/quantity-price-controls`. Acest lot are prioritate pentru aranjarea prețurilor față de lotul `landing-card-compact-controls`.

- Caruselele 01–03 păstrează între minus și plus prețul anterior documentat, prețul final și numărul de bucăți. Prețurile sunt alăturate pe ecranele cu spațiu suficient; până la 400 px prețul anterior este deasupra celui final, iar bucățile rămân lângă prețul final. Niciun preț anterior fictiv când nu există reducere.
- Calculul folosește în continuare `ProductPrice` și promoțiile existente. Fără eticheta suplimentară de total în landing. Pauza persistentă la editarea cantității, melodia centrată și cantitatea adăugată în coș rămân păstrate.
- Bara mobilă a produsului înlocuiește audiția cu plus sus, bucăți, minus jos, între prețuri și Adaugă în coș. Același `qty` controlează prețul, selectorul principal și adăugarea. Limitele existente 1–MAX_QTY sunt păstrate; serverul și coșul validează în continuare disponibilitatea.
- Audiția din pagina produsului și galeria nu sunt modificate. Bara rămâne exclusiv mobilă și păstrează pragul Povestea cutiuței, ascunderea la footer/dialog și tranzițiile existente.

Fără migrări, API-uri, schimbări comerciale, DNS ori servicii externe.

## Verificare și rollback

`npm run typecheck`, `npm test` (637 teste / 99 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry`. Rezultatele finale de release sunt în receipt-ul PR-ului.

`scripts/test-landing-quantity-controls.mjs` verifică cele trei categorii pe desktop 1440, mobil 320 RO/EN și 361 EN și WebKit 390: toate prețurile între controale, rândul preț/bucăți, centrare melodie, pauză autoplay și cantitate corectă în coș. `scripts/test-product-buy-quantity.mjs` verifică bara pe Chromium 320/390 și WebKit 390, sincronizarea selectorului principal, prețul dinamic, minimul 1, plus deasupra minusului, coș cu 3 bucăți și lipsa barei pe desktop. Capturi și rezultate locale: `.local-artifacts/landing-compact-controls/` și `.local-artifacts/quantity-controls/`.

Testele nu plasează comenzi și nu trimit plăți sau e-mailuri. Rollback prin versiunea Worker anterioară; baza de date nu se restaurează.
