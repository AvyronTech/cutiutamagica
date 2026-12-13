# Magic Express · estimarea din pagina produsului

Bază `8192391`, ramură `codex/magic-express-estimate`. Cardul existent de livrare al produselor disponibile este reutilizat; titlul devine **Magic Express**, cu data estimată la două zile lucrătoare după ziua curentă și formularea „începând cu ora 09:00”. Ziua de astăzi nu se numără. Pentru luni, 14 decembrie 2026, rezultă miercuri, 16 decembrie.

## Calendar și prezentare

- Calculul folosește ziua civilă în `Europe/Bucharest`, indiferent de fusul serverului sau al vizitatorului. Sunt excluse sâmbăta, duminica, sărbătorile fixe din România, Vinerea Mare, a doua zi de Paști și a doua zi de Rusalii conform calendarului ortodox. Nu sunt introduse automat punțile de zile libere specifice sectorului bugetar sau excepții individuale ale curierilor.
- Surse verificate la implementare: [Codul muncii, art. 139, Portal Legislativ](https://legislatie.just.ro/Public/DetaliiDocument/128647); [calendarul/Pascalia 2026–2030](https://roea.org/files/Calendar/2026/Calendarul-2026_ROM.pdf) pentru validarea datelor mobile. Calendarul trebuie reverificat dacă se modifică sărbătorile sau regulile operaționale.
- Pagina și cardul RO/EN folosesc aceeași regulă, aceeași oră și o dată reală în elementul semantic `time`. Titlul și data păstrează fontul și tonurile calde ale produsului, fără imagini, animații sau biblioteci noi.
- Textul secundar rămâne Curier / Easybox conform politicii publice verificate, urmat de **cost în checkout**, fără „și termen”. Beneficiul primei comenzi și linkul spre Cont sunt păstrate.
- Produsele indisponibile și personalizarea În curând nu primesc estimarea. Nu se modifică disponibilitatea, taxele, ofertele curierilor, documentele juridice publice, checkoutul sau datele structurate de livrare existente. Ora 09:00 este începutul estimării cerute, nu o programare AWB sau un interval garantat de curier.

## SSR și resurse

Ziua de referință se adaugă în loaderul existent al produsului și se serializează cu pagina, fără un API sau un apel D1 nou. Prima randare de hidratare folosește aceeași zi ca SSR. Formatarea din părți Intl păstrează punctuația identică între versiunile ICU ale Workerului și browserului.

După montare, cardul verifică ceasul numai când pagina este vizibilă, la schimbarea minutului, fără cereri de rețea. Revine la ziua curentă la focus, pageshow/BFCache și revenirea într-un tab vizibil; timerul se oprește în fundal. Trecerea peste miezul nopții nu cere reîncărcarea paginii și nu afectează cantitatea din coș.

## Verificări și livrare

`src/lib/magic-express.test.ts`: 19 cazuri pentru zile normale, weekend, Crăciun, Anul Nou, 6/7 ianuarie, 30 noiembrie/1 decembrie, Paști 2026–2028, Rusalii, DST, miezul nopții în România, RO/EN și intrări invalide. `scripts/test-magic-express-browser.mjs`: cele cinci modele disponibile, RO/EN, Chromium/WebKit, 320/390/768/1440 px, date în SSR și după hidratare, fusuri diferite, schimbarea zilei fără reload, sărbători, schimbarea anului, produs indisponibil și lipsa depășirilor/erorilor de hidratare.

Typecheck, suita completă de teste, lint, build normal și build producție/dry-run sunt obligatorii. Rezultatele finale de CI, publicare și verificare live se consemnează în receipt-ul PR-ului. Capturi și rezultate private în `.local-artifacts/magic-express/`.

Fără migrări, API-uri, dependențe sau servicii externe noi. Nu se plasează comenzi, plăți sau mesaje reale. Rollback: Worker `d2ec978e-93c4-41e1-8d15-c20ebe21003f`, schema 116.
