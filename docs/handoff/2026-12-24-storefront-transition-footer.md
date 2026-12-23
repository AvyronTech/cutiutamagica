# Tranziția spre produs și subsol compact · 24 decembrie 2026

Continuare cumulativă pe `codex/storefront-back-control-20261224`, după commitul local `6d64050`. Administratorul a confirmat publicarea la finalul lotului. Fără migrare, stocuri, comenzi, plăți sau configurări externe.

## Tranziția dintre pagini

Reproducerea în Chromium și WebKit, cu întârzierea resursei CSS de produs, a arătat stilurile paginii de pornire eliminate înainte de commit și un interval cu fundalul `body` transparent, inclusiv după apariția `.product-world`. `RootShell` urmărește acum ruta comisă, nu adresa optimistă din timpul navigării. `storefront-route-styles.ts` pregătește CSS-ul destinației înainte de commit, menține CSS-ul paginii curente și comută foile încărcate prin CSSOM înainte de următorul cadru randat. Fișierul pregătit este reutilizat la revenire; intent preload nu activează inutil stilurile altei rute. Schimbarea atributului `media` a fost evitată după reproducerea refetch-ului în WebKit. SSR continuă să livreze o singură foaie critică potrivită fiecărui tip de pagină, iar CSS-ul secundar al landingului rămâne amânat ca înainte.

## Subsol

În grupul „Comanda ta”, după Livrare și Retur apar Jurnalul Cutiuței, Magic Digital Experiences și, dedesubt, preferințele RON/EUR și RO/EN. A fost eliminat duplicatul contextual al Jurnalului, precum și blocul anterior al preferințelor de lângă siglele din partea inferioară. Se păstrează ruta publică corectă, traducerea, schimbarea limbii cu parametrii de navigare și afișarea cursului când moneda indicativă este EUR. Bannerul ANPC folosește `public/anpc-sal.png`, originalul de 468 × 116 disponibil în repository, cu raportul de aspect păstrat și eticheta DETALII complet vizibilă. Linkul oficial nu se schimbă. Spațierile subsolului au fost reduse pe desktop/mobil pentru a păstra un subsol compact. Subsolul editorial distinct al Jurnalului rămâne dedicat lecturii.

## Verificări

`node scripts/test-storefront-transition-footer-browser.mjs`: preview loopback, Chrome la 320/1440 px, WebKit la 390 px, RO/EN. Se întârzie CSS-ul produsului cu 1,2 s și se inspectează fiecare cadru, navigarea landing → produs → landing, catalog → produs → catalog, reutilizarea aceleiași resurse și schimbarea limbii. Se verifică ordinea linkurilor, funcționarea selectorului valutar, lățimea coloanei și imaginea ANPC fără decupare. Capturile sunt în `.local-artifacts/storefront-footer-20261224/`, iar exemplul `footer-390-ro.png` este din preview, nu din producție.

Rezultate pe artefactul final: șase scenarii RO/EN, 555 cadre analizate, fără cadru cu `body` transparent, cu CSS-ul potrivit prezent și reutilizat fără al doilea download în fiecare scenariu. Fluxurile de catalog, schimbare limbă și monedă au trecut. Regresie suplimentară de upbar: 13 pagini pe WebKit 390 px, istoricul/fallbackul RO/EN și cele două conturi sintetice autentificate au trecut.

Înălțimea totală a subsolului în preview, măsurată înainte/după pe aceleași profiluri (px CSS):

| Viewport | Limba | Înainte | După |
| --- | --- | ---: | ---: |
| 320 | RO | 782,5 | 754,7 |
| 320 | EN | 821,4 | 791,7 |
| 390 | RO | 756,8 | 735,9 |
| 390 | EN | 779,5 | 762,5 |
| 1440 | RO | 469,9 | 462,0 |
| 1440 | EN | 454,5 | 446,6 |

Typecheck, lint (același avertisment preexistent în `CarrierMark.tsx`), build de producție și `cf:deploy:dry` au trecut. 83/83 teste relevante (navigare, traduceri, valută, încărcare, performanță și SEO) au trecut, precum și cele 10 scenarii `test-critical-assets-browser.mjs` privind imaginea principală, fonturile și încărcarea amânată a imaginii din footer. Rularea integrală a suitei cumulative va fi reluată la publicare, după celelalte modificări aprobate. Preview local `http://127.0.0.1:8183`, date sintetice, nu producție.
