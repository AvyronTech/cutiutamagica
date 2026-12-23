# Navigare Înapoi integrată în upbar · 24 decembrie 2026

Ramură locală `codex/storefront-back-control-20261224`, pornită din `9e298f4` (`codex/cutiuta-cloudflare-final`). Administratorul a confirmat că publicarea se face cumulativ, după modificările următoare. Nu există push, merge, deploy, migrare sau modificări de date reale pentru acest lot.

## Remediere

- Banda crem din captura Harry Potter WB era creată de `page-back-dock` în root, între Header și Outlet, cu padding suplimentar și buton de 44 px. Root randează acum navigarea în `Header`, în aceeași bară cu identitatea magazinului; blocul separat a fost eliminat structural, inclusiv CSS-ul lui.
- Toate paginile cu upbar comun, inclusiv melodiile, Corporate, jurnalul și articolele, Atelierul, contul, produsele, ghidurile, documentele legale și serviciile Magic folosesc o singură instanță. Pagina principală RO/EN rămâne fără buton. Autentificarea și checkoutul mobil păstrează controalele din propriile bare de navigare, iar checkoutul desktop folosește upbarul comun. Deconectarea în cont rămâne în dreapta.
- `PreviousPageLink` păstrează istoricul navigării și alternativa contextuală pentru acces direct. Rutele RO/EN sunt rezolvate prin helper-ul existent `languagePair`. Pe mobil, săgeata are zonă activă de 44 × 44 px, cu nume accesibil localizat; desktopul păstrează eticheta textuală. Comenzile pentru sunet, meniu, catalog și logoul rămân accesibile. Pe cele mai înguste ecrane din Magic, legătura spre catalog se afișează ca pictogramă cu etichetă accesibilă.
- Au fost eliminate copiile locale ale controlului din hero-uri, cont și jurnal, plus CSS neutilizat; grilele hero au fost recalculate pentru numărul real de elemente. Nu se modifică SEO, prețuri, sesiuni, plăți, stocuri sau date comerciale.

## Teste și capturi

`node scripts/test-storefront-back-browser.mjs` folosește exclusiv o adresă loopback, sitemapul local și viewporturile Chromium 1440/320 px și WebKit 390 px, cu verificare a unicității controlului, poziției în bară, zonei tactile, lipsei golului dintre header și conținut, coliziunilor brand/acțiuni și numelor accesibile. Verifică navigarea din intrare directă și din istoric pentru produs RO și EN. Opțional, `QA_CUSTOMER_TOKEN` permite verificarea ambelor limbi cu un cont sintetic deja creat în baza locală. Pe fiecare rută se folosește o pagină de browser nouă, pentru a evita erorile WebKit provenite din cereri asincrone întrerupte la trecerea între documente.

Preview local al artefactului Worker, cu D1 sintetizat din migrații/seeds și integrarea outbound blocată. Sitemapul fixture are 90 de pagini, conține integral cele 84 din sitemapul de producție. Cele șase rute suplimentare din fixture aparțin unor modele de test și nu reprezintă o modificare a catalogului live. Se testează în plus `/cont`, `/en/account`, `/auth`, `/cos`, `/en/cart`, `/comanda`.

Capturi locale desktop/mobil (în worktree, neversionate): `.local-artifacts/storefront-back-20261224/`. Pentru verificarea fotografiei originale se folosește `iphone-produs-cutiuta-muzicala-harry-potter-hedwig.png`; `iphone-cont-signed-in.png` arată contul sintetic autentificat. Nu sunt capturi de producție.

Rezultate verificate:

- 96 rute pentru fiecare dintre cele trei profiluri, deci 288 combinații rută/device validate. Au trecut și navigările cu fallback și istoric RO/EN pe fiecare profil și cele șase verificări ale contului autentificat. Cererile WebKit întrerupte la trecerea între documente au fost reverificate pe pagini noi: toate cazurile au trecut. După ultima ajustare a linkului Magic s-au repetat 33 de verificări de rută/device, inclusiv RO/EN și checkout, fără probleme.
- `npm run typecheck`, `npm run lint` (un avertisment preexistent în `CarrierMark.tsx`), `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Suitele complete `npm test` au dat 1.105/1.111 la execuția paralelă (șase teste de costuri de transport au depășit limita de 5 s). Rerularea izolată a fișierului respectiv, împreună cu testele de navigație, cu buget de 30 s/test, a trecut 10/10; nu rămâne un test funcțional eșuat. Nu a fost modificată logica de transport.
- Preview local pe `http://127.0.0.1:8183`, artefactul final, date fictive. În această etapă nu s-a făcut niciun deploy, conform instrucțiunii administratorului de a publica la finalul lotului cumulativ.
