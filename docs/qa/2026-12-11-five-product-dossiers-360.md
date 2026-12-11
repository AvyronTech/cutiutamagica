# Cinci produse: documente și modele 360° — 11 decembrie 2026

## Starea livrării

Ramură `codex/product-dossiers-360-20261211`, peste loturile locale până la `367ddc0`; referința remote verificată la începutul lucrării: `af94472`. Fără push, merge sau deploy de cod în această rundă. Lotul rămâne pentru publicarea comună cerută anterior.

**LIVE, privat:** 25 de fișiere încărcate în R2-ul existent și înregistrate în D1: cinci GLB, zece PDF și zece DOCX. Toate sunt draft, nepublice, neaprobate, cu drepturile în verificare. Cele cinci configurații 360 sunt dezactivate. Nu s-au modificat prețuri, stocuri, comenzi, identificatori de furnizor sau drepturi aprobate. Nu s-a transmis niciun document către terți. Schema live rămâne 112.

**Local, implementat și verificat:** completările de utilizare/îngrijire în migrarea 0113, vizualizatorul GLB, aprobarea din Produse → 360° și afișarea modelului aprobat după fotografii. Noua interfață necesită publicarea codului; încărcarea fișierelor private nu constituie deploy.

## Inventar și surse

| Produs real                            | SKU păstrat   | Dimensiunile existente, în cm                    | Identitate și melodie păstrate                                                         |
| -------------------------------------- | ------------- | ------------------------------------------------ | -------------------------------------------------------------------------------------- |
| Pisicuță și Lună                       | CM-KITTEN     | aprox. 6,4 × 3,6 × 5                             | La Vie en Rose                                                                         |
| You Are My Sunshine                    | CM-SUNSHINE   | 6,5 × 3,8 × 5                                    | You Are My Sunshine                                                                    |
| Halloween                              | CM-HALLOWEEN  | aprox. 6,4 × 3,8 × 5                             | Înregistrarea și mecanismul originale; identificarea completă rămâne în dosarul privat |
| Cutiuta Muzicala Intro Harry Potter WB | CM-HP-KEEPER  | aprox. 6,5 × 5 × 4; deschisă aprox. 6,2 înălțime | Hedwig's Theme; nu se schimbă identitatea WB                                           |
| Game of Thrones „Winter Is Coming”     | CM-GOT-WINTER | 6,5 × 4 × 5                                      | Game of Thrones - Main Theme                                                           |

Sursa autoritativă: snapshotul D1 `docs/catalog/2026-12-11/catalog-source.json`; fotografiile existente în `public/produse/{slug}`, inclusiv AVIF @2x. Nu s-au preluat imagini aleatorii sau înregistrări noi. EAN-ul existent al produsului kitten este păstrat, iar câmpurile nule ale celorlalte nu au fost completate fictiv. Greutățile necunoscute nu au fost deduse din fotografii.

Fotografia/infograficul HP și catalogul nu concordă în toate dimensiunile. Dosarul semnalează diferența; modelul folosește dimensiunile nominale ale catalogului, fără certificarea unor măsurători fizice. Convenția axelor de randare este dedusă din fotografii; exportul vizual nu este un CAD metrologic sau o matriță de fabricație.

## Completarea fișelor

Migrarea append-only `0113_product_usage_care_details.sql` adaugă numai detaliile lipsă despre melodia originală, acționarea prin manivelă fără baterii, curățarea uscată, protecția împotriva apei/căldurii/șocurilor și absența decorurilor de ambient din pachet. Inserările sunt idempotente. Textele publice au traduceri EN în aceeași infrastructură; nu există rute paralele noi.

Câmpurile name, slug, dimensions_text, weight_g, SKU, EAN/GTIN, MPN, preț, inventar și rights_status sunt păstrate. Planul exact este în `completion-plan.json`. Nu se atribuie fabricant, responsabil UE, adresă economică, compoziție exactă, clasificare de jucărie, CE sau conformitate pe baza unor presupuneri.

## Documente specifice fiecărui produs

În `docs/partners/product-packets/2026-12-11/{slug}` sunt patru fișiere/produs:

- Dosar revânzător/producător: PDF + DOCX, trei pagini. Identitate și instrucțiuni specifice, formular de origine/trasabilitate pentru furnizor, fișă de producție/asamblare și verificări interne. Rolul de producător nu este atribuit automat magazinului.
- Solicitare de autorizare: PDF + DOCX, două pagini în engleză. Identifică produsul, arta, melodia și utilizările propuse. Permisiuni separate pentru revânzare unde sunt necesare, mărci/desene, fotografii/3D, compoziție, înregistrare audio și fabricare. Teritoriul, durata, canalele, costurile și semnatarii se completează de părțile competente.

Există formulare pentru toate cinci, deoarece nici catalogul generic nu probează automat drepturile asupra compoziției sau înregistrării. Pentru HP/GOT/Halloween sunt explicit diferențiate operele și elementele vizuale; nu se inventează deținătorul juridic actual. Documentele sunt propuneri nesemnate și nu sunt certificate sau dovezi de licență. Nu au fost trimise către branduri.

Cele 25 de pagini PDF au fost randate și inspectate vizual individual. Word-urile rămân editabile; semnăturile și datele furnizorului sunt necompletate.

## Modele GLB și fidelitate

Cinci modele reale, distincte, cu corp, pereți, îmbinări, capac cu pivot, balamale, manivelă și mecanism. Reutilizează geometria mecanismului din `catalog-movement.ts`; nu adaugă un al doilea mecanism comercial. Texturile sunt rectificate prin perspectivă din fotografiile reale, fără a genera sau înlocui desenele originale. Capacul interior folosește suprafața completă.

Modelele au aproximativ 22,5 mii de vârfuri și 2,3–4,3 MB fiecare. Texturile UV sunt optimizate pentru web, pornind din originalele disponibile; nu sunt declarate imagini native 4K/8K. Suprafața gravată folosește proiecția fotografică, nu relief metrologic reconstituit. Iluminarea de studio nu supraexpune ilustrația.

Fețele nevăzute în surse rămân material simplu, fără desene inventate. `model-manifest.json`, câmpul `unverifiedSurfaces`, enumeră exact aceste limite pentru fiecare model. Parametrii fizici au `physicalMeasurementsValidated:false`; aprobarea de marketing nu îi transformă în măsurători validate. Nu se pretinde fidelitate 1:1 pe fețele nedocumentate sau pentru mecanismul interior în toate toleranțele sale.

### Performanță și siguranță

Motorul se importă și GLB-ul se descarcă numai la comanda „Explorează în 3D”; fotografia rămâne fallback. Nu se încarcă Five WebGL contexts la deschiderea dashboardului. Rotire liberă, zoom, reset, tastatură, capac cu tranziție de 1.050 ms, reduced-motion. Randare la cerere, oprită când scena nu este vizibilă; DPR limitat pe mobil și desktop. GPU, obiectele URL și ascultătorii sunt eliberați la demontare. Timeout 35 s cu revenire la fotografie.

Upload și viewer verifică GLB 2.0, lungimea și bugetele de complexitate, refuză URI-uri externe/data și decodoare externe, limitează imaginile încorporate și dimensiunea totală la 20 MB. Fetchul este limitat la media de aceeași origine. Nu există servicii facturabile sau noi abonamente.

## Administrare și aprobare

După publicarea comună a codului:

1. Produse → produsul dorit → 360° (`/admin/products/{productId}#spin360`). Selectează modelul și „Explorează în 3D”. Inspectează fețele, mecanismul, capacul și dimensiunile relative pe desktop și mobil.
2. Confirmă verificarea fidelității. „Aprobă vizual” salvează aprobarea de marketing, păstrând modelul privat și configurația dezactivată.
3. În editorul media existent înregistrează documentele și verificarea drepturilor. O cerere nesemnată nu justifică `cleared`.
4. „Aprobă și afișează în galerie” este disponibil doar după verificarea drepturilor și confirmarea fidelității. Folosește aceleași API-uri și controale server existente; nu există ocolire pentru drafturi.
5. Vizualizarea aprobată apare după toate fotografiile produsului. Modelul poate fi ascuns ulterior din același panou. Aprobarea nu schimbă originalul produsului și nu modifică audio.
6. Documentele se găsesc în fila Documente; PDF pentru citire, DOCX pentru completare. Sunt servite autentificat cu `no-store`.

## Verificări

- Typecheck și lint: trecute. Build normal și `cf:deploy:dry`: trecute; dry-run nu publică.
- Suita completă: 97 fișiere, 599 teste trecute. Ulterior, testul nou pentru ciclul de aprobare a trecut în suita țintită de 36 teste; nu se prezintă acest rezultat drept o a doua rulare completă de 600 teste.
- Parserul GLB: șase teste pentru structură validă, fișiere corupte, URI-uri externe/data, extensii și bugete. Toate cele cinci fișiere finale sunt acceptate de parser.
- Viewer izolat: 15 combinații produs/dispozitiv, Chromium desktop/mobil și WebKit mobil. Rotire, capac, fără overflow sau erori JavaScript. Nu echivalează cu probă pe iPhone fizic ori toate GPU-urile reale.
- Aplicație compilată: toate cinci modelele pe desktop, Sunshine pe Chromium mobil și Halloween pe WebKit mobil; încărcare numai la cerere, control capac, rotire, blocarea publicării fără drepturi. Aprobare vizuală și descărcare privată PDF verificate. Publicarea temporară STRICT LOCALĂ confirmă poziția finală în galerie, apoi revine la starea inițială.
- Identitatea QA este numai locală, fără sesiune, rol sau credentiale după test; păstrată suspendată pentru integritatea auditului. În prima curățare, ștergerea ei a fost corect blocată de jurnalul imuabil; utilitarul de probă a fost adaptat fără alterarea protecției.
- LIVE: cinci API-uri publice răspund 200 fără spin; un model și o propunere de drepturi eșantionate pe ruta publică răspund 404, iar descărcarea administrativă fără sesiune răspunde 401. Interogarea D1 confirmă toate cele 25 de fișiere private/neaprobate, documente pending, configurații disabled și schema 112.

Capturi: `docs/qa/product-models-2026-12-11/`. Rezultate și manifeste: `docs/catalog/2026-12-11/`. Proba locală folosește fixtures, nu comenzi reale sau aprobări de drepturi reale.

## Reproducere, publicare și rollback

`python scripts/product-models/rectify.py` necesită Pillow și NumPy; produce UV-uri și manifestul în `.local-artifacts/product-models`. `node scripts/product-models/export.mjs` folosește esbuild/Playwright și browserul local pentru GLTFExporter; `CM_CHROMIUM_PATH` poate indica executabilul instalat. Serverul temporar ascultă exclusiv pe loopback. `python scripts/product-models/documents.py` necesită python-docx și generează Word-uri. PDF-urile se exportă prin LibreOffice, apoi se randează și se inspectează înainte de livrare.

`node scripts/product-models/register-drafts.mjs` fără argumente pregătește numai planul. `--remote` efectuează upload R2 și inserări D1 private, este o mutație autorizabilă și nu este un test. Înregistrarea este idempotentă după SHA-256 și nu înlocuiește configurații 360 existente. Nu rerula inutil lotul final deja încărcat. Fișierele private finale ocupă 18.683.488 bytes, în infrastructura existentă.

La release: reconciliază loturile locale anterioare și ramura Workers, verifică commitul/destinația și backupul, aplică migrarea 0113 numai alături de codul traducerilor; rulează verificările prevăzute de AGENTS. Migrarea este locală în această rundă. Reconfirmă galeria publică și descărcarea privată după publicare. La rollback, dezactivează configurația 360 și arhivează media prin sistemul existent; nu șterge auditul sau rescrie migrațiile. Datele de îngrijire pot rămâne, iar orice corecție ulterioară se livrează append-only.

Surse tehnice și de structurare: [Three.js GLTFLoader](https://threejs.org/docs/pages/GLTFLoader.html), [GLTFExporter](https://threejs.org/docs/pages/GLTFExporter.html), [WIPO — assignment/licensing](https://www.wipo.int/en/web/business/assignment-licensing), [GPSR — text oficial](https://eur-lex.europa.eu/eli/reg/2023/988). Formularele necesită completare de către operatorii și titularii competenți; nu substituie probele materiale sau licențele executate.
