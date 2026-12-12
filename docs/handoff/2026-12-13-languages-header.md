# Traduceri și upbar de atelier · 13 decembrie 2026

Bază `2dd3255`, ramură `codex/languages-story-header-20261213`. Magazinul păstrează infrastructura sa independentă. Fără migrare, servicii noi, modificări de stoc/preț ori documente juridice RO schimbate.

## Inventar și reutilizare

Cele 13 destinații EN folosesc paginile originale prin rescrierea existentă a routerului: homepage, Produse, Despre Cutiuță, Personalizează, Livrare, Retur și cele șapte produse publicate. Nu se extinde automat traducerea la ghiduri, conturi, checkout sau admin; decizia anterioară a fost traducerea paginilor principale relevante. URL-urile existente sunt păstrate.

Auditul public anterior: 52 URL-uri canonice, 52 previzualizări, zero probleme în criteriile structurale verificate. Toate cele 44 imagini JPEG pentru partajare au fost citite și confirmate la 1200×630; fotografiile produselor păstrează dimensiunile și identitatea lor, fără metadate dimensionale inventate. Imaginile tematice existente sunt reutilizate, nu înlocuite prin imagini generice.

## Modificări

- Detectarea de limbă era limitată la homepage. Helperul `automaticStoreLanguagePath` permite prima intrare directă în orice pagină din setul bilingv și păstrează query/hash. Prima limbă suportată din lista dispozitivului este folosită; o preferință manuală RO/EN are prioritate. Linkurile EN explicite, navigarea internă, sesiunile deja vizitate și crawlerele păstrează URL-ul cerut. Blocarea stocării preferințelor nu mai anulează detectarea dispozitivului. Dacă utilizatorul a început deja completarea unui câmp înainte de pornirea aplicației, auto-selecția nu îl mută din acel flux și nu pierde datele.
- Traducerea se face înainte de extragerea primei propoziții sau a etichetei ocaziei: altfel cheia completă din dicționar nu era găsită. FAQ-ul melodiei și descrierile imaginilor folosesc variabile traduse. Sunt corectate etichetele de ghid și terminologia crank/lid, plus formulările EN ale titlurilor, descrierilor și recomandărilor.
- Recenziile rămân conținut original al clienților: `lang` și `translate=no` pe citat, eticheta limbii și explicația ei. Nu se transformă recenziile românești în texte inventate în engleză.
- OG/Twitter primesc numele brandului, limba alternativă și dimensiunile reale ale cardurilor JPEG standard. Sitemapul reflectă actualizarea conținutului EN, iar llms.txt enumeră explicit destinațiile EN principale și produsele. Nu se schimbă artificial toate datele RO pentru o modificare decorativă.
- Upbarul are un fond de pergament cald cu gravuri vectoriale discrete: lună, constelație, cutiuță, rotiță și note. SVG-ul este static, inline, ascuns tehnologiilor asistive și nu interceptează pointerul. Nu cere imagini, WebGL, biblioteci sau bucle de animație noi. Înălțimea și cele trei controale existente sunt păstrate, inclusiv meniul cu singura limbă alternativă.

## Verificări

Suita locală a trecut 620 teste în 97 fișiere. Typecheck, lint și build obișnuit au trecut; dry runul final verifică destinația Cloudflare. Auditul browserului inițial a verificat opt scenarii de limbă și patru scenarii pentru header: desktop, 320 px, WebKit iPhone și profil 2 GB/2 core + reduced motion/save-data. Zero overflow/excepții JS în aceste probe. Auditul final și publicarea sunt identificate în receipt-ul PR-ului, distinct de pregătirea locală.

Regresie reproductibilă: `scripts/test-store-languages-browser.mjs`, cu `QA_ORIGIN` pentru preview-ul existent și, dacă este necesar, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` / `PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH`. Nu plasează comenzi și nu accesează conturi. Dovezi locale în `.local-artifacts/languages-header-20261213`, inclusiv baseline, audit EN și capturi desktop/mobil. Testele mobile sunt emulate; nu se declară teste pe dispozitive fizice ori îmbunătățiri Lighthouse nemăsurate.

Revenire: revert al lotului / versiunea Worker anterioară; fără rollback D1. Păstrați corecția anterioară pentru tastarea în timpul încărcării catalogului și pauza comercială a atelierului.

Surse: [Google, versiuni lingvistice](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites), [Google, hreflang](https://developers.google.com/search/docs/specialty/international/localized-versions), [Open Graph](https://ogp.me/). Auto-selecția cerută este client-side; ambele versiuni rămân HTML accesibil și indexabil la URL-urile proprii. Verificarea HTTP nu certifică procesarea sau poziția în Google.
