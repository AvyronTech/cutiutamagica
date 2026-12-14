# GSC și publicarea consolidată — 14 decembrie 2026

## Mandat confirmat

Administratorul a aprobat informarea Gift/Vote, înlocuirea voucherului recomandantului de 15 lei cu **30 de stele** și merge/deploy. Reducerea prietenului nu se schimbă. PR #166 include prin ancestry PR #165; migrări append-only 119–121. Nicio integrare plătită sau modificare DNS/DNSSEC; Recovery rămâne oprit.

## Audit GSC înainte de publicare

Proprietatea de domeniu `cutiutamagica.eu`, observată direct în Opera:

| Raport | Rezultat observat | Acțiune corectă |
|---|---|---|
| Fragmente de produse | 0 nevalide / 5 valide; `aggregateRating` și `review` lipsesc la 2 elemente | Verificare URL-uri și sursa recenziilor; fără date fabricate |
| Înregistrările comercianților | 0 nevalide / 5 valide; cele 4 probleme anterioare validate cu 0 elemente | Confirmare live după deploy |
| Căi de navigare | 0 nevalide / 8 valide | Păstrarea structurii |
| Fragmente de recenzii | 0 nevalide / 8 valide | Păstrarea moderării și datelor reale |
| HTTPS | 0 URL-uri non-HTTPS problematice | Păstrarea canonical și redirecturilor |
| Core Web Vitals | Date insuficiente, atât mobil cât și desktop | Nu se inventează scoruri CrUX |
| Acțiuni manuale / securitate | Nicio problemă detectată | Nicio eliminare sau cerere nejustificată |
| Eliminări | Nicio solicitare în ultimele 6 luni | Nu se elimină pagini comerciale valide |
| Setări / robots | Proprietar confirmat; toate robots valide; AI în Căutare inclus | Fără schimbări de proprietari sau permisiuni |
| Crawl | 1.460 cereri / 90 zile, 98% HTTP 200, răspuns mediu 259 ms | Resurse statice și cache păstrate |
| Starea gazdei | DNS și robots acceptabile; serverul a avut probleme în trecut, nu recent | Verificare publică curentă; fără schimbări DNS speculative |
| Indexare | 39 indexate / 21 excluse, 7 motive | Clasificare după comportamentul real, nu după culoarea raportului |
| Sitemap | Core/products/guides Succes; indexul principal încă „nu s-a putut prelua” | XML/antete/crawler și retrimitere după deploy; confirmarea primirii nu dovedește procesare |

### Exemple concrete de excluderi

404: `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&`. Sunt URL-uri invalide, nu pagini comerciale dispărute. Se verifică lipsa lor din linkuri și sitemap; se păstrează 404 real, fără redirect către homepage care ar crea soft-404.

Discrepanță canonică: `/en`, raportată după crawlul din 9 decembrie. Versiunea EN curentă trebuie verificată pentru traducere reală, self-canonical, hreflang și lipsa redirecționării crawlerelor după limba dispozitivului. O validare nouă nu șterge imediat selecția istorică Google.

12 URL-uri descoperite, încă neindexate: pagini EN, inclusiv Delivery, How a Music Box Works, catalog și cele șapte produse publicate. Se verifică 200, conținut tradus, self-canonical, linkuri interne și sitemap; se solicită procesarea în limita oferită de Google. Nu există un mecanism de garantare a indexării.

## Verificare a întregului inventar

[Inventar JSON, fiecare URL](gsc-indexation-inventory.json): toate cele **53 URL-uri** canonice comparate cu cele **39 rânduri indexate** afișate integral în GSC. Cele 39 sunt exact paginile RO actuale; cele 14 EN nu erau confirmate în raportul agregat. Inspecția individuală a tuturor celor 53 URL-uri a confirmat ulterior **42 indexate / 11 neindexate**: toate 39 RO și 3 EN (Harry Potter, Pisicuță și Lună, Winter Is Coming). Nu se afirmă că toate paginile sunt indexate. Starea individuală a paginilor EN se verifică prin inspecție după deploy, iar rezultatul este consemnat fără a confunda eligibilitatea LIVE cu indexarea.

Proprietatea prefix `https://cutiutamagica.eu/` arată tot 39 indexate și 20 excluse; diferența de o excludere este URL-ul HTTP, inclus numai de proprietatea domeniu. Sunt perspective suprapuse ale aceluiași site, fără operațiune de „merge proprietăți”. Canonical și redirecturile rămân unificate la HTTPS fără www. În ambele, Merchant: 0 nevalide / 5 valide; Product: 0 nevalide / 5 valide și aceleași avertismente opționale. Nu se șterge nicio proprietate sau verificare.

Excluderi legitime identificate: `/cont?mod=creare` noindex; `/produse?q={search_term_string}` canonical spre catalog; `favicon.ico` nu este o pagină comercială; redirectul HTTP spre HTTPS este intenționat. Acestea nu justifică indexarea contului, paginilor de căutare ori icoanei.

## Release și verificări finale

PR **#166** merged la commitul canonic **`92d9f8fe02fb01134c79b05c8d7cdad079e16bce`**, cu PR #165 inclus și marked merged prin ancestry. CI pe capul exact **`b03353f`** a trecut toate gateurile; arborele commitului canonic este identic. Buildul canonic și simularea de deploy au trecut.

Backup D1 complet, privat, 0600, înainte de migrare; migrările **119/120/121** aplicate în `cutiutamagica-db`, zero erori foreign key. Worker **`ef0cd5f2-46b5-4093-8b9b-b34a6a7707b3`** la **100%**, pe cele patru hostname-uri Cutiuța, cu bindingurile existente și `--keep-vars`. Health public: ok / production / schemaVersion 121. Nu s-au modificat DNS, planuri sau infrastructura AVYRON.

Audit public după deploy: **53 URL-uri sitemap, 53 pagini cu metadate sociale, 75 imagini, 8 icoane, 0 orfani, 0 probleme obligatorii**. Manifest public anonim respins și fără cache; politica publică include textele Gift/Vote aprobate. API-ul de recenzii și schema folosesc numai date reale. Statistica de 42 indexate provine din inspecția individuală, nu din numărul de cereri acceptate.

Nu s-a trimis nicio comandă, plată, factură, AWB, dedicație sau notificare de test în producție. Testele comerciale complete folosesc D1 izolat. Recompensele noi nu emit voucher; rândurile legacy și codurile istorice rămân nealterate.


### Acțiuni GSC efectuate după publicare

- **Toate 53 URL-uri** au fost inspectate individual, pe lângă raportul agregat. Rezultat: **42 sunt pe Google** (39 RO + EN Harry Potter/Pisicuță/Winter) și **11 EN nu sunt încă indexate**. Inventarul JSON păstrează separat raportul istoric și inspecția actuală.
- Au fost solicitate separat toate cele **11 pagini EN neindexate**. Pentru fiecare, Google a afișat **„Indexarea a fost solicitată”**, adăugare în coada prioritară. Nicio cerere repetată pentru a simula creșterea priorității și nicio evitare a limitelor. Include `/en`, pentru reevaluarea alegerii canonice, și noul `/en/gift-guides`, încă necunoscut în raportul vechi.
- `sitemap.xml` și `sitemap-core.xml` au fost retrimise după publicarea structurii; ambele au confirmarea **„Sitemapul a fost trimis”**. La verificarea finală din 14 decembrie, Core are **Succes, ultima citire 14 decembrie, 16 pagini**; Products are **Succes, 14 pagini**, iar Guides **Succes, 23 pagini**. Cele trei sitemapuri de conținut însumează toate cele 53 de URL-uri publice. Indexul principal încă afișează **„Nu s-a putut prelua”**, fără o dată de citire; XML-ul live este 200, valid și verificat. Primirea cererii și descoperirea URL-urilor nu dovedesc indexarea lor.
- Probleme critice Product/Merchant/Breadcrumb/Review: **zero**. Avertismentele opționale de review pentru produse fără recenzii rămân justificate. Excluderile pentru cont, căutări, favicon, redirecturi și URL-uri invalide sunt intenționate, nu se „repară” prin indexare forțată ori soft-404.


### Verificare browser public și notificări de descoperire

**21 verificări live** (7 rute × Chromium 1440, Chromium 390 și WebKit 390), numai GET/HEAD, fără mutații: homepage, catalog, produs RO/EN, coș gol, checkout gol și politica actualizată. HTTP 200, fără overflow, fără manifest public, documente private no-store/noindex și informare aprobată vizibilă. Nu echivalează cu o plată sau comandă de test în producție; fluxurile comerciale sunt acoperite în cele 786 teste izolate.

Prima rulare WebKit a semnalat o eroare tranzitorie de rețea la citirea configurației chatului. API-ul a fost verificat separat cu 200; o reproducere instrumentată a aceleiași navigări a avut zero cereri eșuate și zero erori, apoi matricea completă a trecut 21/21. Nu s-au ascuns erori în colector și nu s-a modificat aplicația fără o cauză reproductibilă.

IndexNow existent: **21 URL-uri publice canonice modificate**, răspuns **HTTP 200 / received**. Niciun link privat nu a fost trimis. Primirea nu confirmă indexarea Bing.

CI pe commitul canonic **`92d9f8f`** a trecut de asemenea integral, [rularea exactă](https://github.com/AvyronTech/cutiutamagica/actions/runs/49396174889). Documentația de receipt se adaugă separat, fără schimbarea codului publicat și fără redeploy inutil.
