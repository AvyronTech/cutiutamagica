# Rafinarea Jurnalului Cutiuței și a navigării Corporate

Lot local cumulativ pe `codex/storefront-editorial-corporate-polish-20261222`, de la `d6d79b8` (bază PR #210, `8149ee5`). Lansarea se face împreună cu următoarele modificări după aprobarea proprietarului. Nu există migrare D1 sau configurare externă necesară.

## Implementare

- Corporate: un singur buton Înapoi în hero, la o distanță constantă de antet, inclusiv în EN și la lățime mică.
- Jurnal: scenă nocturnă de lectură, cu jurnal, cutiuță muzicală și lampă aurie, disponibilă în variante desktop și mobil. Descrierea editorială existentă rămâne, însoțită de legături rapide către temele active. Titlul „Povestea recomandată” este în afara cardului, centrat deasupra lui. Urmează ultimele trei articole și caruselul manual al temelor, cu săgeți, scroll cu atingere și navigare cu tastatura.
- Cardurile de prezentare, temele și articolele conexe folosesc aceeași paletă caldă de lemn închis și text crem. Articolele au titlu și introducere centrate, lățime de lectură controlată, paragrafe cu alineat, subtitluri și figuri adaptate; sursele și fotografiile documentare existente sunt păstrate.
- Subsolul editorial grupează legăturile către Jurnal, Ghiduri, Melodii, Atelier, Magazin și suport. Identitatea vizuală și linkurile obligatorii pentru confidențialitate, termeni și cookie-uri sunt păstrate.
- Partajarea folosește URL-ul canonic al articolului în limba sa. Facebook, Threads și LinkedIn primesc linkuri de partajare. Pentru Instagram și TikTok, panoul oferă imaginea descărcabilă, copierea URL-ului, deschiderea platformei și, când browserul acceptă, distribuirea imaginii prin meniul nativ. Nicio încărcare a imaginii pentru această funcție până la deschiderea opțiunilor, niciun SDK, pixel sau postare automată. Conturile sociale nu sunt modificate. Articolul din arhiva editorială, disponibil doar în RO la URL-ul său original, folosește același panou și subsolul Jurnalului.
- SEO: imagini Open Graph 1200×630 specifice, actualizarea datelor de modificare, Blog/BlogPosting cu imagini reale din articol, număr de cuvinte și legătura spre Jurnal, breadcrumb, canonical și hreflang reciproc. Sitemapul păstrează URL-urile editoriale, cu imaginile noi.

## Imagini editoriale

Mod de lucru: ImageGen, editare cu referințe vizuale ale modelelor aprobate pentru scenele cu produse, generare de scenă pentru hero și livrare. Direcție comună: fotografie editorială cinematică, obiect realist, lemn și mecanism recognoscibile, fără text suprapus sau branding suplimentar; compoziție 3:2, claritate suficientă pentru citire și decupaj sigur. Imaginile sunt ilustrative, distincte de fotografiile documentare din fișele produselor, cu descrieri în ambele limbi.

| Scenă | Direcție specifică |
| --- | --- |
| Hero | Bibliotecă/atelier la amurg, lampă aurie, jurnal deschis și cutiuță pe masă; centru întunecat și aerisit pentru text |
| Winter Is Coming | Modelul negru cu deviza și lupul, piatră, țesătură, lumină de felinar, fereastră către iarnă |
| Pisicuță și Lună | Modelul deschis cu ilustrația de pe capac, texturi moi, lumină de lună și atmosfera unei seri liniștite |
| You Are My Sunshine | Modelul negru cu mesaj, lumină caldă dimineața, ceai și mimoze |
| Dimensiuni | Cutiuța Halloween lângă ceașcă și creion, proporții recognoscibile |
| Atelier | Model personalizat cu fotografie de munte, mostre și materiale de lucru |
| Livrare | Colet mic la locker, scenă ilustrativă de ridicare |

Fișierele finale sunt în `public/jurnal/editorial-v2/` și `public/jurnal/partajare/*-editorial-v2.jpg`. Sharp a fost folosit pentru variantele AVIF/WebP și pentru decupajele sociale. Hero AVIF 1672×941 desktop (55 KB) și 768×900 mobil (17 KB), cele șase scene AVIF la 640px (14–35 KB) și 1280px (52–107 KB). Șapte imagini sociale JPEG 1200×630 (84–157 KB). Fotografiile de produs din catalog rămân cele aprobate.

## Verificări

- Suite completă Vitest: **1069/1069 teste**, 146 fișiere. Typecheck trecut. ESLint zero erori, un avertisment preexistent în `src/admin/CarrierMark.tsx`. Build de producție și `cf:deploy:dry` trecute, verificarea bindingurilor de producție trecută. Scanner de securitate local: 2280 fișiere, 151 funcții server, zero constatări.
- Preview izolat: [Jurnal RO](http://127.0.0.1:8202/jurnal), [Jurnal EN](http://127.0.0.1:8202/en/journal), [Corporate RO](http://127.0.0.1:8202/cadouri-corporate), [Corporate EN](http://127.0.0.1:8202/en/corporate-gifts). Toate cele 14 pagini (hub + șase articole în două limbi) au răspuns HTTP 200, canonical propriu, hreflang reciproc, OG JPEG accesibil cu dimensiunile corecte și HTML SSR. Articolul arhivat RO este tot HTTP 200 cu canonicalul său și acțiunile de distribuire în SSR. Preview trimite `X-Robots-Tag: noindex, nofollow`; orice schimbare a indexării live rămâne pentru lansare.
- Browser: Chromium desktop 1440×900 RO/EN, Chromium 320×568 RO, WebKit 390×844 RO/EN. Hero, carduri, butoanele Înapoi, subsol, carusel, titlu/indentare, panoul și URL-urile de distribuire au trecut în toate profilele. Imaginile sunt încărcate, fără depășirea lățimii documentului sau excepții JavaScript. Swipe pe Chromium mobil prin evenimente touch și saltul din hero către temă au trecut. Distribuirea și clipboard-ul au fost simulate, cu fișier JPEG și URL canonic; nicio postare externă. Testele sunt pe emulatoare, nu pe telefoane fizice.
- Smoke Chromium 1440 și WebKit 390: formular administrativ, sesiune administrativă sintetică, dashboard Pagini și experiențe, catalog, fișă Pisicuță și Lună și adăugare în coș. Cu date locale, fără comandă/plată. Sesiunea QA temporară a fost eliminată.
- [Capturi desktop/mobil și raportul SSR](journal-editorial-2026-12-22/). Publicarea este amânată până la încheierea lotului; GSC, Bing și conturile sociale nu au fost modificate.
