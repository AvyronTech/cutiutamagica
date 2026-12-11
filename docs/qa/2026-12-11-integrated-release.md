# Verificarea publicării integrate · 11 decembrie 2026

## Scop și reconciliere

Ramură de livrare: `codex/final-release-20261211`, pornită din referința remote `af94472`. Autorizația administratorului din conversația curentă include push și deploy în producție. Nu include publicarea media neaprobate, activări cu cost, mesaje către clienți sau schimbări DNS.

Loturi reunite: `de5a91c` (compoziții responsive și fundaluri), `0990c76` (controale plutitoare și localizare), `367ddc0` (grafic dashboard și refuzuri la livrare), `0e5b03e` (dosare de produs și modele 360 private), `5283c05` (handoff Google), `1cfe84e`/`908b4b9` (Workers/cache), plus `863291a` (reconcilierea protecțiilor de coadă Trendyol). Singurul conflict la integrare era în documentația handoff; ambele secțiuni au fost păstrate.

Au fost inventariate și celelalte worktree-uri. Drafturile vechi de marketing, outreach, retragere editorială și refactorizare de cont rămân păstrate separat; nu înlocuiesc fluxurile actuale. Migrarea 0097 din vechiul lot de notificări este deja identică în referință. Lotul recent queue-guard, care lipsea efectiv, a fost integrat. Nu s-au resetat sau eliminat modificările altor agenți.

## Date și siguranța publicării

Baseline producție: Worker `67603875-0f64-4823-b443-17ecc6df373c`, schema 112. Destinația este exclusiv Workerul `cutiuta-magica-store`, D1 `cutiutamagica-db`, R2 `cutiutamagica`, KV și coada magazinului. Nicio nouă dependență de AVYRON.

Backupul D1 anterior publicării este păstrat privat în `.local-artifacts/release-20261211/private/before-release.sql`; nu se comite. Verificarea inițială: `foreign_key_check` gol, `quick_check=ok`, 10 produse/10 variante, 8 comenzi/11 linii. Prețurile, SKU-urile și EAN-ul existent au fost înregistrate pentru comparație. Cele 25 de fișiere de produs draft sunt nepublice și neaprobate.

Migrații append-only: 0113 completează instrucțiunile celor cinci produse; 0114 adaugă checkpointuri și sloturi Trendyol. Fișierul 0113 din worktree-ul queue-guard era neaplicat și a fost renumerotat 0114 pentru a evita coliziunea cu migrarea produselor. Nicio migrare aplicată nu a fost rescrisă.

Rollback: revenire la versiunea Worker anterioară dacă apar regresii, păstrând migrațiile aditive 113–114. Nu se restaurează automat backupul peste comenzi noi. Orice restaurare de date necesită evaluare separată. Modelele și documentele private nu sunt aprobate implicit de deploy.

## Verificări software

- Suită completă: 97 fișiere, 607 teste trecute, maximum doi workeri locali.
- Suită țintită coadă/dispatch/acces: 75 teste trecute.
- Typecheck, lint, build obișnuit, build production, verificarea bindingurilor și deploy dry-run trecute.
- Audit securitate: 1.386 fișiere, 108 funcții server, zero constatări; audit npm: zero vulnerabilități.
- Audit SEO live înainte: 52 pagini canonice, zero probleme detectate; sitemapuri XML/text, metadata, imagini, subsol, feed Merchant și legături interne verificate.

## Limitele verificării

Testele software și browserele emulate nu certifică imprimarea fizică, metrologia modelelor, toate modelele de telefon sau aprobarea Google. Nu se emit comenzi, plăți, facturi sau AWB-uri reale în QA. Modelul GLB devine public numai după aprobările distincte din Produse → 360° și verificarea drepturilor.

GSC verificat live înainte de publicare: sitemap-products, sitemap-core, sitemap-guides și sitemap.txt au `Succes`; indexul sitemap.xml încă raportează `Nu s-a putut prelua`. HTTP 200 și XML valid nu înseamnă procesare sau indexare confirmată. Cele trei exemple 404 sunt URL-uri de șablon invalide (`$ocazie`, `{$slug}`, `&`), nu pagini comerciale de redirecționat artificial. Raportul Google are întârziere și trebuie separat de verificarea curentă HTTP.

Profilul Google Business și Merchant au stările și blocajele externe în `docs/handoff/2026-12-11-google-business-merchant.md`; deployul nu reprezintă verificarea identității comerciantului.

## Probe și rezultat final

Probe locale (necomise): `.local-artifacts/release-20261211/`, `.local-artifacts/dashboard-overview/`, `.local-artifacts/product-models/app-review/`. Rezultatele integrate ale browserelor, performanței și versiunii publicate se completează după încheierea verificărilor.

### Dovezi integrate înainte de deploy

- Landing: opt configurații trecute, 360–1920 px, tabletă, reduced motion și WebKit; fără overflow sau erori JavaScript. Capturile confirmă titlurile centrate și caruselele poziționate conform dispozitivului.
- Configurator: Chromium desktop/mobil, WebKit iPhone/iPad și Firefox au încărcat 3D real la cerere; rotirea, capacul, perspectivele, uploadul/ștergerea fotografiei, audio și fallbackul fără WebGL au trecut. Local LCP observat 308–953 ms, fără throttling; acestea nu sunt valori de teren.
- Dashboard: desktop, mobil și WebKit; grafic compact sub primul card, filtre 7 zile/website/valoare, status „Refuzată la primire” și explicația suprimării e-mailurilor verificate pe fixture-uri locale. Nicio comandă reală modificată prin QA.
- Inițial, baza locală migrată înaintea catalogului nu avea profilurile atelierului. Am completat exclusiv fixture-ul local cu profilurile publice existente în producție; nu am modificat datele live sau logica aplicației pentru a ascunde problema de fixture.
- GSC: test live la 11 decembrie, 11:55:34 EET: Google Inspection Smartphone a preluat `/sitemap.xml` cu rezultat „Reușit”, accesare permisă. Această dovadă nu schimbă automat raportul de procesare a sitemapului.

- Paginile publice locale: 58 rute din sitemapul fixture-ului, fiecare verificată desktop și mobil, plus șapte șabloane în WebKit (123 verificări). HTTP 200, titlu/descriere, exact un H1, subsol, imagini încărcate, fără overflow sau excepții JavaScript. Catalogul local are mai multe produse indexabile decât inventarul public: auditul live separat rămâne autoritatea pentru sitemapul producției.
- Modele 360: cinci produse desktop plus două probe mobile/WebKit; încărcare la cerere, interacțiune, blocarea publicării fără drepturi și descărcarea privată a documentului testate. Aprobările temporare au fost făcute numai pe fixture-ul local și restabilite.
- Parcurs comercial: produs → coș → checkout, persistența coșului, validare formular gol, autentificare și protecția endpointurilor administrative/ciornelor trecute desktop și iPhone WebKit; oprire înaintea trimiterii comenzii.
- Retur/livrare și Imaginile Atelierului: două browsere trecute, revizuirea datelor fără trimiterea cererii, redirectul vechi și imaginile optimizate la cerere verificate.
- Șapte pagini EN verificate în browser; aceeași structură și conținut tradus. Textele românești detectate sunt exclusiv numele brandului fragmentat și opțiunea „Română” din selectorul de limbă, intenționat păstrată în limba destinației.
- Capturi publice urmărite în Git: `docs/release-evidence/2026-12-11/landing-desktop.png` și `landing-mobile.png`. Celelalte probe locale includ date sintetice și rămân în `.local-artifacts`.

### Performanță și limite de comparație

Lighthouse 13.6, mobil cu limitare simulată, Chrome for Testing, fără alte suite active: baseline public `/en` — performanță 68, FCP 1,4 s, LCP 3,5 s, TBT 1.100 ms, CLS 0; accesibilitate/bune practici/SEO 100. Rularea locală completă — performanță 57, FCP 1,6 s, LCP 5,7 s, TBT 890 ms, CLS 0, accesibilitate/bune practici 100. SEO local 69 este cauzat exclusiv de `noindex` intenționat în preview. Nu se compară scorurile de rețea local/public ca dovadă de câștig: Wrangler local și edge-ul public au condiții diferite de compresie/cache. Primele probe rulate în paralel cu build/teste sunt păstrate, dar nu constituie baseline controlat.

Pe landing se păstrează SSR complet și toate efectele/funcțiile; `content-visibility:auto` amână pictarea capitolelor îndepărtate, cu fallback nativ pentru browserele fără suport. Scena sticky și hero nu sunt izolate prin această regulă. Probele de layout/scroll/CLS au trecut. Numele accesibile ale butonului de limbă și CTA-ului includ acum textul vizibil, conform verificării de accesibilitate.

Pragurile Lighthouse 95+/LCP sub 2,5 s nu sunt declarate atinse. Verificarea publică după deploy și dovada versiunii/migrărilor se atașează pull requestului acestei ramuri; starea furnizorului și endpointul health se verifică independent de acest raport pregătit înaintea publicării.

## Publicarea integrată confirmată

PR [#128](https://github.com/AvyronTech/cutiutamagica/pull/128) integrat în `d7a486f5b8564cc0303bb0805836e95e917d2b8a`; CI pe PR și pe commitul de merge au trecut. Worker `007986ee-2311-4ef4-9b7b-451f6229b347`, activ 100% la 11 decembrie, 12:12 EET. Schema remote 114, ambele migrații aplicate, FK/integritate/prețuri/SKU/EAN/drafturi private verificate din nou. Backupul imediat anterior este `private/before-release-final.sql`, exclus din Git.

Verificarea independentă a comparat SHA-256 pentru opt assets publice cu buildul local; toate identice. Endpointurile private resping cererile anonime cu 401, media draft cu 404; contul/autentificarea/dashboardul nu au cache public. Cele trei înregistrări audio ale scenei răspund corect cu Range 206. Auditul live confirmă 52 URL-uri, 52 metadate sociale, 74 imagini, opt iconuri, zero pagini orfane și zero probleme detectate. Normalizarea `$ocazie` face întâi 307 spre forma percent-encoded, apoi 404 corect.

Controalele live au trecut desktop, 390 px, 360 px, profil cu resurse reduse și WebKit. Caruselul hero avansează vizibil și se oprește în afara ecranului; caruselul colecției interpolează mișcarea (șase mostre distincte). Scena despre cutiuță a trecut cinci etape și play/pause desktop/mobil. Testele au închis întâi bannerul de consimțământ; nu au trimis cereri comerciale.

Comanda refuzată păstrează `cancelled`, expedierea istorică `shipped`, `delivery_refused=1` și `customer_email_suppressed=1`. Nu este declarată recepția fizică a returului. Starea istorică Trendyol rămânea la ultima verificare cu `TRENDYOL_SYNC_FAILED` anterior publicării și fără cursor; tabelul nou de sloturi nu avea încă execuții. Următorul ciclu automat trebuie observat în exploatare, nu înlocuit cu o pretinsă sincronizare live verificată sau cu ștergerea artificială a erorii.

### Corecție suplimentară de indexare

Proba Lighthouse a identificat că solicitarea `/` dintr-un browser englezesc este mutată la `/en` de alegerea automată a limbii. Prin urmare raportul inițial numit „after-ro” măsura două navigări și versiunea finală EN; nu este o măsurătoare validă a paginii RO. Scorurile 49 (două navigări) și 61 (EN direct) nu sunt prezentate ca un câștig față de baselineul 68. Este necesară măsurarea cu limba efectivă a browserului setată la română.

Aceeași logică putea muta și crawlerul Google de pe URL-ul RO cerut. Corecția restrânge exclusiv selecția automată pentru user-agenturi de crawl/preview recunoscute; acestea primesc pagina canonică cerută. Vizitatorii obișnuiți păstrează detectarea limbii și selectorul RO/EN. Nu se acordă acces, permisiuni sau excepții de securitate pe baza user-agentului. Testele acoperă Googlebot, Google Inspection Tool, Bing, Facebook preview, GPTBot și un vizitator Android obișnuit. Recomandarea relevantă: [Google Search Central, gestionarea versiunilor lingvistice](https://developers.google.com/search/docs/specialty/international/managing-multi-regional-sites).
