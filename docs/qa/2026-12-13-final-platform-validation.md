# Verificare finală a platformei · 13 decembrie 2026

## Versiune și limite

Bază verificată: `9aeadf1`, ramura `codex/cutiuta-cloudflare-final`, inclusiv PR-urile #152–154. Lotul curent: `codex/final-platform-qa`. `main` și checkoutul istoric nu sunt surse pentru această publicare. Nu există migrări noi, modificări de preț/stoc, activări cu cost sau modificări DNS.

Producția înaintea lotului: Worker `cutiuta-magica-store`, versiune `b9300228-f950-415b-a9bb-7982d942153b`, trafic 100%, schema 116. Receipt-ul PR-ului consemnează commitul și versiunea publicate. Revenire: rollback la această versiune, fără rollback D1 necesar pentru acest lot.

## Remedieri

1. **Backup D1 parțial.** Interogarea veche unea șase SELECT-uri prin UNION ALL, dar D1 acceptă maximum cinci termeni într-o interogare compusă. Reproducerea pe D1 local a produs `too many terms in compound SELECT`, cu 222 de tabele omise. Exportul folosește acum declarații separate în loturi de zece, cu maximum 40 de apeluri de date, inclusiv încercările individuale de recuperare. Un lot contează ca un apel la binding. Rezultatele eșuate rămân raportate drept parțiale. Excluderea autentificării, redactarea coloanelor sensibile, limita de rânduri și stocarea privată R2 sunt păstrate. [Limitele oficiale D1](https://developers.cloudflare.com/d1/platform/limits/).
2. **Descoperirea resurselor hero.** Landingul RO/EN anunță anticipat exact varianta AVIF potrivită ecranului. Sursa este comună cu picture, fără solicitare dublă desktop/mobil. Numai landingul RO preîncarcă subsetul românesc de font de aproximativ 1,8 KB, prin aceeași adresă utilizată de CSS. Nu se modifică timpii loading screenului, efectele sau geometria paginii. Subsolul rămâne încărcat la apropierea de viewport.
3. **Comenzi acoperite în Despre, reduced motion.** În varianta statică, elementul relativ păstra top-ul de 60/65 px al versiunii sticky. Secțiunea avea înălțimea inițială și tăia partea inferioară, acoperită de secțiunea următoare. `top: 0` numai în varianta statică păstrează comenzile în suprafața proprie. Varianta 3D cu scroll rămâne neschimbată.
4. **Regresii de test.** Testul controalelor flotante reflectă cerința actuală: catalogul are numai coș, iar cardurile mobile sunt centrate și compacte. Adaptorul SQLite de test returnează și rezultatele SELECT din batch, ca D1 real. Testele backup simulează limitele D1 și erorile tranzitorii/persistente.

Fișiere: `backup-center.ts`, testele backup și adaptorul SQLite, `LandingBackdrop.tsx`, `landing-artwork.ts`, `__root.tsx`, o regulă în `styles.css`, testele browser pentru controale, resurse critice și scena Despre, acest raport și handofful. Nu există noi API-uri sau tabele.

## Verificări și dovezi

Artefactele private se află în `.local-artifacts/final-platform-qa/`, neincluse în Git. Capturile cu dashboardul și manifestul backup nu trebuie publicate.

| Domeniu                     | Probe executate                                                                                                                                                                                    |
| --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Verificări obligatorii      | Typecheck, 644 teste / 100 fișiere, lint, build, build de producție și dry-run Worker; verificarea bindingurilor de producție                                                                      |
| Paginile publice            | 52 rute × desktop Chromium, mobil 320 px Chromium și mobil WebKit: 156 cazuri, fără erori JS sau overflow raportat                                                                                 |
| SEO public                  | 52 URL-uri, șapte produse, 14 oferte RO/EN, cinci produse Merchant; audit fără probleme; metadate, canonical, sitemap, robots, llms și lipsa datelor private verificate prin scripturile existente |
| Domeniu și recuperare       | Zece probe: canonical HTTPS, redirecturi, metode cu date, erori și fallback offline                                                                                                                |
| Prețuri                     | 60 scenarii RO/EN, cantități 1/2/5, catalog, SSR/schema, filtre și coș salvat; oferta veche de 75 lei este încheiată                                                                               |
| Coș                         | Cinci variante, inclusiv tabletă, desktop, EN și WebKit; cantitate, reducere, economii, ștergere, swipe din antet, focus/Escape și acces checkout fără plasare                                     |
| Bara mobilă produs          | Patru variante; cantitate comună cu pagina, praguri de afișare și desktop păstrat                                                                                                                  |
| Controale flotante          | Cinci variante; porți hero/produs, excepția adăugării din hero, număr corect de butoane și ascundere la subsol                                                                                     |
| Limbi și meniu              | Opt scenarii limbă și patru antet; limba dispozitivului, alegerea manuală, query/hash, storage blocat, crawler și ecrane mici                                                                      |
| Galeria produsului          | Șase variante: prima imagine zece secunde, apoi cinci, un rând tactil, poziția melodiei, pauză manuală și reduced motion                                                                           |
| Landing și CTA              | Opt dimensiuni/profiluri Chromium/WebKit, de la telefon la 1920 px, numerotare 01–04 și poziționări; cinci probe meniu/Calendar/Rewards și cinci probe cantitate, preț și oprire autoplay          |
| Scena Despre                | Patru cazuri după corecție: 3D desktop/telefon, fotografie statică reduced motion Chromium/WebKit; butoane neacoperite, redare/oprire reală, fără download audio                                   |
| Configurator                | Patru variante Chromium/WebKit, inclusiv iPad și telefon; canvas real, rotire, capac, reset/perspective, Bej/Negru, reguli melodii, încărcare/ștergere fotografie, audio și fallback fără WebGL    |
| Autentificare și securitate | 19 probe pe D1 local izolat, schema 116: owner/staff/consultant/service, CSRF, revocare/rotație și izolarea conturilor; toate trecute                                                              |
| Backup efectiv              | D1/Miniflare și R2 locale: completed, 227 tabele, skipped=[], truncated=[], exclude materialul de autentificare; nu doar un mock SQLite                                                            |
| Dashboard                   | 12 pagini autentificate locale: prezentare generală, comenzi, produse, personalizări × desktop, 320 px și WebKit; fără overflow/erori JS                                                           |
| Resurse critice             | Zece cazuri RO/EN, 320/640/641/1440 px și WebKit: un singur preload corespunzător imaginii încărcate, font RO numai pe RO, nicio imagine de subsol solicitată inițial                              |

Testele locale folosesc stări temporare `cutiuta-security-*`, fără secrete, email, AI, cronuri sau integrare externă. Copia de test a fost actualizată local de la schema 115 la 116; producția nu a fost migrată. Verificarea read-only a comenzii refuzate confirmă stările comerciale anulată/neplătită și livrare returnată. Nu au fost retrimise notificări.

Regresii reproductibile suplimentare:

```sh
STOREFRONT_PREVIEW=http://127.0.0.1:8088 node scripts/test-critical-assets-browser.mjs
STOREFRONT_PREVIEW=http://127.0.0.1:8088 node scripts/test-about-scene-browser.mjs
```

Sunt necesare motoare Playwright instalate; pentru executabile locale se folosesc `PLAYWRIGHT_CHROMIUM_EXECUTABLE` și `PLAYWRIGHT_WEBKIT_EXECUTABLE`. Scena verifică și hit testing real al comenzilor, fără force-click. Nu sunt plasate comenzi sau plăți.

Pentru copia locală fără media, testul scenei a folosit `STORY_SCENE_PUBLIC_ORIGIN=https://cutiutamagica.eu`: preia read-only playlistul public și redă fișierele audio reale, fără a simula redarea sau a modifica datele locale/producția. În verificarea directă de producție nu se folosește această opțiune.

Pe baseline, WebKit a raportat intermitent `ResizeObserver loop completed with undelivered notifications` în două execuții ale layoutului. Instrumentarea ulterioară nu l-a reprodus; execuția completă a versiunii noi, inclusiv WebKit, a trecut fără erori. Nu este declarată o cauză definitivă sau o remediere separată neprobată; se reverifică după publicare.

## Performanță: măsurat și încă de comparat

Baseline Chrome DevTools, 390×844, DPR 2, Slow 4G, CPU ×4, HTTP cache rece, sesiune cu intro deja văzut: home LCP 4.372 ms, CLS 0,0442; catalog LCP 3.308 ms, CLS 0. Resursa hero era descoperită cu 784 ms întârziere; încărcarea târzie a subsetului RO contribuia la deplasarea textului. Schimbările țintesc aceste două cauze. Aceste măsurători sunt de laborator, nu date de teren sau garanție pentru orice telefon.

Snapshotul Lighthouse pentru catalog a raportat 100 pentru accesibilitate, bune practici și SEO, fără audituri eșuate. Instrumentul nu a măsurat scorul Performance în acel snapshot; nu se raportează 100 Performance. Comparația după publicare și rezultatele testelor finale browser sunt consemnate în receipt-ul PR-ului.

## Cerințe păstrate și limite externe

- Catalogul mobil rămâne centrat și maximum 280 px; hero și poziționările desktop nu sunt mutate.
- Ordinea și numerotarea landing 01–04, CTA-urile Calendar/Rewards, controalele cantitate/preț și galeria urmează ultimele handoffuri, nu variante istorice.
- Personalizarea rămâne **În curând**, cu pagina și configuratorul accesibile; nu este activată plasarea unei comenzi personalizate.
- Subsolul cinematic folosește sursele aprobate din PR #154, AVIF/WebP responsive și gradiente pentru contrast. Nu este prezentat drept imagine nativă 4K/8K.
- Configurația comercială publică arată Stripe și ramburs active; **NETOPIA nu este activă**. Nu se pretinde finalizată o integrare fără POS și acceptarea furnizorului.
- Sesiunea administrativă Opera este expirată; accesul GSC/alte taburi a întâmpinat timeout în instrument. Nu se raportează o nouă verificare a conturilor private Google/Lovable. Ultima verificare directă GSC/Merchant și examinarea Merchant aflată la Google sunt documentate în raportul GSC anterior.
- Avertismentele opționale de review/aggregateRating fără recenzii aprobate nu sunt rezolvate prin inventarea de recenzii. Redirecturile/noindex/canonical intenționate nu sunt transformate artificial în pagini indexabile.
- Nu au fost efectuate teste fizice iOS/Android, imprimare/calibrare, aprobare modele 360, livrare sau plată reală. WebKit și Chromium sunt emulări; 3D Chromium a folosit SwiftShader.
- DNSSEC rămâne task viitor. Nu se modifică DNS, planuri sau pagini native de eroare Cloudflare.
