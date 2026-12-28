# Continuitatea proiectului Cutiuța Magică

28 decembrie 2026, **administrare, Atelier și sincronizări publicate**. [PR #234](https://github.com/AvyronTech/cutiutamagica/pull/234), commit `0d747a9`, D1 170. Detalii și verificări în [jurnalul de predare](AGENT_HANDOFF.md). Pentru versiunea curentă folosiți starea deploymentului Worker și SHA-ul din mesajul de publicare.

24 decembrie 2026, **subsoluri, melodii și Atelier publicate**. [PR #224](https://github.com/AvyronTech/cutiutamagica/pull/224), runtime `cddca19`, Worker `5d34ad33-7319-4004-81a6-382c5ee71701` la 100%, D1 163, Free. Opt commituri integrate, 1.133 teste CI și 28 probe browser live. Sunt confirmate subsolurile contextuale, refrenul separat, audițiile din Arhivă și cele trei mecanisme La Vie en Rose în Atelier. [Dovezi de publicare](qa/2026-12-24-storefront-melody-production-release.md).

24 decembrie 2026, **rafinări cumulative storefront publicate**: [PR #222](https://github.com/AvyronTech/cutiutamagica/pull/222), runtime `70e9ded`, Worker `dd08a8d7-7941-4881-acab-11d7740085c1` la 100%, D1 161, Free. Șase commituri integrate, CI 1.111/1.111, 42 snapshoturi preîncălzite și audit live 84 URL-uri fără probleme obligatorii. Toate cele cinci intrări locale din 24 decembrie de mai jos sunt integrate. [Dovezi de publicare](qa/2026-12-24-storefront-back-production-release.md).

24 decembrie 2026, [estimări de livrare Atelier](handoff/2026-12-24-atelier-shipping-estimates.md): ajustare locală RO/EN a rezumatului configurației, verificată în preview. Publicarea rămâne amânată.

24 decembrie 2026, [continuitate la capătul subsolului](handoff/2026-12-24-storefront-footer-edge.md): rafinare locală cumulativă, fundal întunecat și margine continuă verificate în preview. Publicarea rămâne amânată.

24 decembrie 2026, [fundal dinamic și capitolul 04](handoff/2026-12-24-landing-viewport-chapter04.md): rafinare locală cumulativă pe `codex/storefront-back-control-20261224`, validată în preview. Publicarea rămâne amânată.

24 decembrie 2026, [tranziție produs și subsol compact](handoff/2026-12-24-storefront-transition-footer.md): continuare locală pe `codex/storefront-back-control-20261224`. Pregătirea CSS-ului înainte de schimbarea rutei, footerul reorganizat și bannerul ANPC integral sunt validate în preview. Publicarea cumulativă rămâne amânată.

24 decembrie 2026, [navigare Înapoi integrată în upbar](handoff/2026-12-24-storefront-back-control.md): patch local pe `codex/storefront-back-control-20261224`, bază `9e298f4`. Publicarea cumulativă este amânată la solicitarea administratorului.

23 decembrie 2026, [curățare catalog și indexare](handoff/2026-12-23-catalog-cleanup-indexing.md): publicat prin [PR #220](https://github.com/AvyronTech/cutiutamagica/pull/220), runtime `ff1e1ab`, Worker `c1286473-a062-42b2-9a1c-742e869aa186` la 100%, D1 161. 1.111 teste și audit live 84 URL-uri fără probleme obligatorii; 11 solicitări de indexare acceptate din 12, ultima limitată de cota GSC. Istoricul comercial și arhitectura Cloudflare Free sunt păstrate.

22 decembrie 2026, **recuperare sitemap GSC publicată**: PR [#217](https://github.com/AvyronTech/cutiutamagica/pull/217), runtime `076269a`, Worker `c03a9419-db89-4cef-bfbf-063e61b9a35c` la 100%, D1 160, Free. Index XML static cu aceleași 84 URL-uri în trei componente. CI 1.103 teste, 42 snapshoturi pregătite, 20 probe HTTP 200. Index nou procesat în ambele GSC, URL exact cu preluare reușită în testul real Google, rând istoric în așteptarea actualizării. Bing 84 URL-uri, zero erori și avertismente. [Dovezi](qa/2026-12-22-gsc-sitemap-recovery.md).

22 decembrie 2026, **optimizare CPU Workers Free publicată**: PR [#215](https://github.com/AvyronTech/cutiutamagica/pull/215), runtime `c614960`, Worker `7f044220-8f50-4866-bdad-685fe2ca7fa3` la 100%, D1 160. 1.102 teste, 43 snapshoturi publice încălzite și 30 probe HTTP browser 200. Limita Free rămâne aplicabilă la randările reci și fluxurile private. [Raport tehnic](qa/2026-12-22-workers-free-cpu-optimization.md) și [verificare producție](qa/2026-12-22-workers-free-cpu-production-release.md).

22 decembrie 2026, **publicare cumulativă verificată**: PR [#213](https://github.com/AvyronTech/cutiutamagica/pull/213), runtime `abd8bf4`, Worker `2796093d-8ce0-43d0-9a5c-4e1410697fb9` la 100%, D1 159. Cele 1095 teste și auditul celor 84 URL-uri canonice au trecut. Stocul Extra Magie a fost confirmat și înregistrat ulterior: câte două componente din fiecare tip pentru șase modele. Ambele proprietăți GSC au preluat sitemapul versionat cu 84 URL-uri descoperite; Merchant are șase produse aprobate, Bing procesează sitemapul. Limita CPU Workers Free a produs răspunsuri 1102 la reverificări intensive; starea și limitele sunt consemnate în [raportul de publicare](qa/2026-12-22-product-account-production-release.md). Intrările locale de mai jos pentru loturile integrate sunt istorice.

22 decembrie 2026, lot local [Capitolul 04 și moneda afișată](qa/2026-12-22-currency-geolocation-and-chapter.md), peste `16e8207`. RON/EUR după preferință și țara Cloudflare, curs BCE; checkoutul și datele comerciale în RON. Fără migrare nouă sau publicare.

22 decembrie 2026, lot local [Rafinare Extra Magie](qa/2026-12-22-product-extra-magic-refinement.md), ramură `codex/product-extra-magic-refinement-20261222`, bază `f545805`, migrare aditivă 0158. Disponibilitatea fizică a componentelor separate așteaptă cantități confirmate. Fără publicare.

21 decembrie 2026, patch local [Catalog și SEO/GEO/AEO tehnic](handoff/2026-12-21-catalog-seo-integrity.md), `codex/catalog-seo-integrity-20261221`, bază `83aef78`. Migrare 0152 numai în staging; producția rămâne la ultima versiune documentată.

21 decembrie 2026, capitolele 04–05 publicate prin [PR #206](https://github.com/AvyronTech/cutiutamagica/pull/206), runtime `af8424b`, Worker `4c6347ff-adc2-4f3a-948d-109dc711a22f` la 100%, D1 151. Trei modele în fiecare carusel, Vot Magic cu statistici admin, imagini responsive și optimizări de animație. 1043 teste, audit SEO live 85 URL-uri fără probleme obligatorii; [raport PageSpeed înainte/după și capturi](qa/2026-12-21-landing-vote-performance-release.md).

21 decembrie 2026, Magic Digital Experiences publicat: [`codex/magic-digital-experiences-20261221`](handoff/2026-12-21-magic-digital-experiences.md), bază `f1f1eb0`, migrare 150, trei perechi de rute RO/EN cu asistent de cadouri, bibliotecă și generator unificat, configurator de felicitări și serviciu tipărit la 45 lei în coș și Comenzi. Publicat prin PR #204, runtime `1f1c6c8`, Worker `b5fd2231-b7be-4068-bd9b-e2abb30e3653` la 100%, schema D1 150. Audit live 85 URL-uri cu zero probleme.

21 decembrie 2026, Corporate publicat: [`codex/corporate-gifts-20261221`](handoff/2026-12-21-corporate-gifts.md), bază `b44859b`, migrare 149, cu ofertă B2B, configurator RO/EN și pipeline în Comenzi. Previzualizarea a folosit date sintetice; publicarea a fost confirmată în același runtime, PR #204.

16 decembrie 2026, lotul de storefront `codex/dec16-storefront-final-release` pornește din `a569d3e`. Reunește plata afișată în RON, accesul în cont, profilul privat și avatarele, configuratorul și reluarea personalizării din coș, scena și hero-ul Despre, caruselul, calendarul și subsolul. Include consimțământul pentru statisticile opționale. Completarea GDPR din `codex/footer-privacy-and-consent` a fost aprobată explicit pe 16 decembrie 2026. Publicarea folosește ruta existentă `/politica-de-confidentialitate`, cu secțiuni separate pentru GDPR, drepturile clienților și preferințele cookie. Confirmarea versiunii active rămâne în evidența PR-ului de publicare. Migrațiile 0133–0135 sunt aditive și au trecut pe copia de producție de la schema 132, cu aceleași comenzi, linii și conturi și fără încălcări de chei străine. Au fost actualizate versiunile tranzitive `semver` afectate de [GHSA-rfgr-cjwv-66j6](https://github.com/advisories/GHSA-rfgr-cjwv-66j6). Verificarea publicării notează separat versiunea Worker și rezultatele probelor publice.

16 decembrie 2026, producție: [PR #174](https://github.com/AvyronTech/cutiutamagica/pull/174) a publicat lotul administrativ din `c3ee549`. Workerul `eb125f83-d8eb-4a10-b21a-602a499be6bd` servește 100% din trafic, cu D1 la schema **132**. Au trecut 819 teste, CI, probele interfeței la 390 și 1440 px, 21 de redirecturi, 16 verificări de sitemap și auditul celor 53 de URL-uri canonice, fără probleme obligatorii. Starea conectorilor externi se verifică separat de versiunea site-ului.

Publicat și verificat: PR #165/#166, runtime `92d9f8f`, Worker `ef0cd5f2-46b5-4093-8b9b-b34a6a7707b3`, D1 121, backup privat și zero erori FK. Referral: 30 stele în locul voucherului recomandantului, snapshot imuabil și fără cumul; Gift/Vote și informarea aprobată publicate; tracking privat, PWA administrativă și SEO active. Audit live 53 pagini fără probleme obligatorii; inspecție GSC individuală 53/53: 42 pe Google, 11 EN în așteptare. [Receipt și limite](qa/gsc-referral-production-release.md). Documentația ulterioară nu schimbă runtime-ul.


Lot curent local, `codex/rewards-seo-release`: [Referral/urmărire/PWA/SEO](commerce/magic-referral-tracking-seo.md), migrări 119–121. Informarea Gift/Vote este aprobată; 30 de stele înlocuiesc voucherul recomandantului de 15 lei pentru comenzile noi. Reducerea prietenului rămâne neschimbată. Merge/deploy autorizate explicit. GSC arată sitemapurile componente Succes, indexul principal „nu a putut fi citit”; XML live HTTP 200 nu dovedește procesare Google. Receipt-ul final stabilește separat starea publicării.


14 decembrie 2026, local: [Magic Cart Recovery / Intelligence](commerce/2026-12-14-magic-cart-recovery.md), bază `d44c5b1`, schema 118 pregătită, acord și confidențialitate reformulate pentru validare, master oprit. Nicio înscriere istorică sau trimitere reală; publicarea și activarea se verifică separat.

5 decembrie 2026, comenzile pe platforme, retragerea online și e-mailurile pentru clienți au fost publicate în producție. D1 a aplicat migrările 0097–0099 și verificarea cheilor externe a trecut. Domeniul public a trecut probele de retur și acces la recenzii și cont la 390 și 1440 px. [Versiunea activă și rezultatele verificărilor sunt consemnate în PR #108](https://github.com/AvyronTech/cutiutamagica/pull/108).

11 noiembrie 2026, [pregătirea publicării fluxurilor comerciale](handoff/2026-11-11-commerce-release-preflight.md): schema 95 și checkout Stripe/ramburs verificate live. Revizia locală adaugă recuperarea confirmării Stripe și include migrarea 0096 pentru marketplace.

11 noiembrie 2026, local: [Fluxul fiscal Oblio, Trendyol și eMAG RO](handoff/2026-11-11-marketplace-fiscal-sync.md), cu schema **0096**, imprimare în fișa comenzii și transmitere configurabilă. eMAG 3P este condiționat de utilizatorul API și ieșirea IP autorizată; eMAG 2P rămâne în configurația proprie. Revizia nu este publicată.

11 noiembrie 2026, confidențialitate: politică reorganizată în 11 secțiuni, cuprins desktop/mobil, operator spre final și identitate publică minimă fără mențiune TVA. Conținut verificat față de funcțiile curente și surse legale oficiale; starea publicării și limitele sunt în [handofful reviziei](handoff/2026-11-11-privacy-policy.md) și receipt-ul PR-ului.

11 noiembrie 2026, galerie foto: corecția importului amânat la click, izolare pentru secțiuni opționale și modal accesibil cu restaurarea focusului/scrollului. [Raport și evidența publicării](audits/product-gallery-20261111.md); versiunea efectivă și validarea sunt în receipt-ul PR-ului de galerie.

10 noiembrie 2026, consolidare audio: toate cele cinci fragmente reale sunt active în Test Drive și dashboard, 15 s fiecare. Datele media sunt în R2/D1 și sunt păstrate la republicare. [Manifest, teste și reconcilierea worktrees](audits/audio-20261110/report.md); receipt-ul PR-ului de consolidare identifică versiunea efectiv republicată.

10 noiembrie 2026, audio Pisicuță și Lună: înregistrare reală 15 s publicată și redată în pagina produsului și dashboard. Runtime `06cabaf`, Worker `59a52a7f-3d56-4688-a159-f194be92500a`, schema 95; upload R2 corectat prin stream cu lungime cunoscută și player sincronizat cu durata reală. 535 teste și CI trecute, probe desktop/mobil și Range 206. [Handoff audio](handoff/2026-11-10-kitten-audio.md).

10 noiembrie 2026: integrarea Trendyol este pregătită pe `codex/trendyol-order-sync-20261110`, din `33898e9`, cu migrarea append-only **0095**. Starea livrării și verificarea live sunt consemnate în receipt-ul final din [PR #99](https://github.com/AvyronTech/cutiutamagica/pull/99). Identitatea contului și credențialele existente sunt salvate criptat; API-ul real de comenzi, stoc, documente și finanțe a fost citit. Importul/rezervarea și panoul nou au validare locală; activarea efectivă se verifică separat în receipt. [Handoff și limite](handoff/2026-11-10-trendyol-sync.md).

9 noiembrie 2026, stare consolidată: PR #94–#97 sunt integrate; `main` și ramura de referință au fost aliniate la `889ba3d`. Înaintea republicării, runtime-ul `d7134c9` / Worker `82c4007f-5926-4dd0-9f43-33800f4289e2` servește 100% traficului; D1 are schema **94**, fără migrații restante. Securitatea și storefrontul descrise ca locale în intrările istorice de mai jos sunt **publicate**. Codul aplicației din `889ba3d` corespunde runtime-ului; documentația are o revizie distinctă. [Dovezi și limite](handoff/2026-11-09-production-release.md); [reverificarea și republicarea curentă](handoff/2026-11-09-production-recheck.md). Acest rezumat are prioritate pentru starea livrării; păstrează excepțiile și limitările documentate.

9 noiembrie 2026: auditul e-commerce reunește local securitatea și storefrontul pe `codex/ecommerce-security-audit-20261109`; schema94,489teste,19probeHTTP,SEO38 și build/dry-run PASS. Access absent pentru magazin și alias workers.dev încă public în producția91. **Fără push/deploy/MFA sau schimbări comerciale live.** [Raport și limite](audits/CUTIUTA_MAGICA_SECURITY_AUDIT.md).

9 noiembrie 2026: audit public local în `codex/storefront-audit-20261108`, separat de PR #93. SEO live 38 URL-uri; 429 teste, 45 verificări responsive; consimțământ/tracking/formulare și landmark-uri corectate. Fără push/deploy sau modificări de conturi. [Raport și configurări/verificări rămase](audits/storefront-20261108/report.md).

8 noiembrie 2026, securitate: lot pregătit pe `codex/security-hardening-20261108`, schema 93 numai local. Cookie-uri/sesiuni, RBAC, JWT Access pregătit, identități runner și backup privat v2. **Fără activare MFA, Access/WAF, schimbare de conturi ori deploy în acest lot.** [Audit și limite](handoff/2026-11-08-security-hardening.md). Starea producției din intrările următoare rămâne separată.

8 noiembrie 2026, verificare finală GSC: **38/38 URL-uri canonice indexate**, fiecare inspectat individual; cele două ghiduri anterior în așteptare sunt acum confirmate în index. SEO live și rapoartele critice verificate fără probleme. Raportul agregat Pagini, încă din 23 octombrie, nu reflectă inventarul actual; exemplele sale sunt faviconul și varianta de căutare a catalogului. Livrare numai de documentație, runtime neschimbat. [Inventar și capturi](handoff/2026-11-08-complete-google-indexation.md).

8 noiembrie 2026: release consolidat **publicat și verificat live**, sursă runtime **2ade5f0**, Worker **8d51b7d8-d05a-4486-897f-aa691476c00e** la 100%, schema **91**, fără migrații rămase. PR #90/#1 integrează întregul lot local și corecția de livrare recuperată. 415 teste CI și audit SEO 38 URL-uri fără probleme; cele șase probe 1102 și loginul normal răspund corect în această verificare. Documentația ulterioară are același cod de aplicație; intrările locale de mai jos sunt istorice. [Probe și limite](handoff/2026-11-08-production-consolidation.md).

7–8 noiembrie, audit final: HTML public și catalog SSR mai ușoare, dispatcher separat, cache privat și sincronizare comună a produselor, plus etichete/contrast/titluri administrative. 413 teste, 76 verificări publice și 60 admin. GSC confirmă Halloween indexat; două ghiduri rămân în așteptare. Producția a răspuns cu 1102 pe unele cereri; codul este **local, nepublicat**, iar 0091 rămâne de aplicat înainte de deploy. [Auditul final](handoff/2026-11-07-final-store-dashboard-audit.md).

7 noiembrie, identificare: registru D1 cu cod permanent pe produs și referință comercială proprie pe variantă, separat de SKU/GTIN/ID-uri de platformă. Migrare **0091 necesară înainte de cod**, deocamdată numai locală. Tabele, scanare/căutare, exporturi și dashboard compact; cele 30 de destinații sunt verificate la 1440/320 px. [Handoff coduri](handoff/2026-11-07-product-code-registry.md).

7 noiembrie, cont client: organizare pe secțiuni, acces numai la date proprii, atelier nelansat blocat pe server, mai puține cereri și elemente decorative pe ruta Cont. **Pregătit local peste `e14759e`, fără release.** Cele 403 teste și matricea 320/390/1440 px trec; noul login de producție este în continuare afectat de 1102. [Handoff client](handoff/2026-11-07-customer-launch-ux.md).

7 noiembrie 2026: GSC confirmă individual toate cele șapte produse în index; trei ghiduri rămân în așteptare, iar cererea Halloween a fost acceptată. Sitemapurile au Succes și validările Merchant au reușit. Corecții de accesibilitate/conversie și audit extins sunt **locale, fără push/deploy până la o cerere nouă**. [Handoff și verificări actuale](handoff/2026-11-07-seo-compatibility.md).

Revizia fișelor de produs din 5 noiembrie compactează UI și adaugă migrarea 0090 pentru prima livrare gratuită, verificată pe server. Contul de test cerut explicit este provisionat fără credențiale în documente; compatibilitatea parolelor este corectată prin Node crypto. [Audit și probe](handoff/2026-11-05-product-page-compact.md). Versiunea efectiv servită și schema aplicată se verifică separat după release.

Acest fișier este punctul de intrare pentru Codex, Lovable, Claude și alți agenți. Regulile obligatorii sunt în [AGENTS.md](../AGENTS.md); aici sunt harta proiectului și rutina de predare. Informațiile datate sunt un instantaneu, nu dovada stării live.

Verificare 5 noiembrie: **35/38 URL-uri confirmate individual în index**, inclusiv toate produsele și paginile esențiale. Cele trei ghiduri rămase și cele zece solicitări acceptate sunt în [auditul curent](handoff/2026-11-05-seo-traffic.md). GSC raportează 1 clic/65 afișări în 28 zile; înregistrarea proprie a evenimentelor funcționează, iar importurile Google sunt neconectate (token lipsă, GA4 Property ID gol). PR #77 este integrat la `c2357a9` și publicat în Worker `273775de-4d00-480a-a388-122c28509dd7` distribuit 100%. Producția are health 200/schema 88, audit SEO fără probleme, raportare corectă a activității și servicii de livrare condiționate la 300 RON. GSC a pornit validarea shippingDetails, iar sitemapurile core și produse sunt retrimise cu Succes. IndexNow a primit opt pagini modificate cu 202 (verificarea cheii în curs). Paginile și raportul de trafic sunt verificate desktop/mobil. Trei ghiduri încă așteaptă Google.

Verificare GSC și release 3 noiembrie: inspecția individuală confirmă **8/8 pagini esențiale, 7/7 produse și 12/23 pagini Cadouri indexate**, adică 27/38 URL-uri canonice la 17:23. Unsprezece ghiduri mai așteaptă procesarea Google. Hubul `/cadouri` conține legături HTML către toate cele 22 de ghiduri. Sitemapurile copil și lista text sunt „Succes” pentru toate cele 38 de URL-uri. Indexul redundant `/sitemap.xml`, care afișa „Nu s-a putut prelua” fără diagnostic, a fost retras din raportul GSC; `robots.txt` declară direct numai sitemapurile acceptate. PR #75 este integrat la `b5631f4`, publicat ca Worker `9be91ceb-574a-4bab-8a30-361c009d342f` distribuit 100%. Domeniul public confirmă noile reguli `robots.txt`, cele cinci fișiere sitemap răspund 200, `/api/v1/health` răspunde 200 cu D1 schema 88, iar auditul SEO live găsește 38 URL-uri și zero probleme. Merchant raportează 6 elemente valide și zero invalide la 2 noiembrie; validările avertismentelor vechi `audience` și `hasMerchantReturnPolicy` sunt deschise. Vezi [handofful curent](handoff/2026-11-03-gsc-guides.md) și primul rezumat din [AGENT_HANDOFF.md](AGENT_HANDOFF.md).

## Surse de adevăr

Dropshipping, 5 noiembrie: modul privat nou în `codex/intelligent-dropshipping-20261105`, cu migrarea 0089, skill Codex instalat local, variante pe canal și aprobări/reconciliere. Orice categorie poate fi cercetată; schema websiteului acceptă încă numai catalogul specializat. Workers AI rămâne oprit până la confirmarea unui plan fără depășire facturată. Vezi [DROPSHIPPING.md](DROPSHIPPING.md) pentru arhitectură, probe și starea releaseului.

PR #79 este integrat la `db5a43b`, publicat ca Worker `26fd120c-442e-4ff3-8745-c986552231a5`. Schema D1 este 89, `foreign_key_check` curat, fără date sintetice în producție. UI live este confirmată în Opera, iar auditul SEO public nu detectează probleme. Cheia Brave și activarea Workers AI Free rămân neconfigurate.

PR #80 adaugă bugetul Brave comun și este publicat ca Worker `78d62115-6260-4796-a507-dee091c899c9`, fără migrare nouă. Revizia finală păstrează operația AI terminată (`completed`) și rezultatul ca ciornă (`reviewRequired=true`); aprobarea externă este separată. Confirmă versiunea curentă în Cloudflare la fiecare release, nu reutiliza un UUID istoric drept dovadă live.

| Întrebare                             | Sursa de verificat                                                                                                                  |
| ------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| Ce are voie să facă agentul?          | `AGENTS.md` și instrucțiunile utilizatorului din conversația curentă                                                                |
| Ce există în cod?                     | Ramura și commitul curent, `src/`, `cloudflare/`, `package.json`, teste                                                             |
| Ce s-a lucrat recent?                 | Primele intrări datate din `docs/AGENT_HANDOFF.md`; verifică apoi codul                                                             |
| Cum sunt separate sistemele?          | `docs/architecture/CLOUDFLARE_COMMERCE.md`                                                                                          |
| Ce înseamnă termenii din UI și API?   | `docs/PROJECT_GLOSSARY.md`                                                                                                          |
| Ce asset AVYRON poate fi folosit?     | `docs/brand/AVYRON_LOGO_USAGE.md`; masterul din album rămâne de identificat                                                         |
| Ce este publicat sau configurat live? | Dashboardul furnizorului și endpointurile publice verificate la momentul lucrului; un draft sau un test local nu confirmă producția |

## Hartă tehnică

- Statistici și trafic folosesc `/admin/statistics`, cu perioadă 7/30/90 zile comună și file în URL. `/admin/traffic` redirecționează; Financiar citește aceleași agregări și separă monedele. Definițiile indicatorilor, proprietățile Google și limitele sunt în [handofful raportării](handoff/2026-11-05-statistics-traffic.md).

- Administrarea folosește trei spații comune: identificare/etichete/QR (`/admin/products/identification`), conturi sociale/postări (`/admin/social`) și stoc/aprovizionare (`/admin/inventory`). Filele și contextul sunt în query string; rutele vechi redirecționează. Detalii în [handofful consolidării](handoff/2026-11-05-unified-admin-workspaces.md).

- TanStack Start/React livrează SSR, frontend și API într-un Worker Cloudflare dedicat magazinului. D1 păstrează date relaționale, R2 media, KV numai cache/date efemere, iar Queue operații asincrone.
- AVYRON OS este o integrare opțională prin API/webhook autentificat. Nu este baza de date, control plane sau condiție de funcționare a magazinului.
- Rutele publice și client sunt în `src/routes/`; UI comun în `src/components/site/`; API, servicii și repository în `src/server/`; migrațiile append-only în `cloudflare/d1/migrations/`.
- Prețurile, stocul, eligibilitatea livrării și starea plății sunt calculate/verificate pe server. Interfața poate explica rezultatul, dar nu devine sursă de adevăr.

## Înainte de o schimbare

1. Citește `AGENTS.md`, acest fișier și ultima intrare relevantă din `docs/AGENT_HANDOFF.md`.
2. Identifică repository-ul/worktree-ul, ramura, commitul de bază, `git status` și diferența față de `origin/codex/cutiuta-cloudflare-final`. Păstrează lucrul nepublicat al altor agenți; folosește ramură/worktree separat dacă există risc de conflict.
3. Verifică în cod, D1 local și, numai când e necesar, în sursa live. Nu deduce disponibilitatea unei integrări dintr-un buton, secret configurat sau ecran de admin.
4. Notează contractele afectate: API, DB, frontend, accesibilitate, SEO, performanță, audit și idempotentă. Migrațiile D1 noi sunt append-only.

## Înainte de predare

1. Rulează `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` când mediul permite.
2. Verifică desktop și mobil pentru fluxurile modificate. Pentru checkout folosește date sintetice și oprește-te înainte de plasarea comenzii sau efectuarea plății, cu excepția unei aprobări explicite pentru testul exact.
3. Adaugă în capul `docs/AGENT_HANDOFF.md`: scop, ramură/bază/commit, fișiere, migrații, verificări cu rezultat, capturi desktop/mobil, ce a fost verificat live, ce lipsește și orice aprobare/configurare externă rămasă.
4. Predă prin PR către `codex/cutiuta-cloudflare-final` numai după cererea explicită de push/PR. Merge, deploy, migrarea remote, DNS, activarea unui furnizor și plățile reale sunt decizii separate, cu aprobare explicită în conversația curentă.

## Stare de reluare

- Corecție publicată 31 octombrie: PR #64 (`7294662`) elimină sediul social din paginile și datele serializate publice; migrarea 0087 a curățat copia din setarea publică. Adresa internă din `legal_entities` se păstrează pentru admin și facturare. Fișierul migrației 0050 este redactat în versiunea curentă a repository-ului la cererea explicită a utilizatorului; istoricul Git nu a fost rescris. Workerul `c28c3494-2ebc-4d02-8448-a244ffab9b70` este distribuit 100%, schema D1 este 87, iar 40 de URL-uri live au fost scanate fără apariții. Vezi primul handoff.

- Corecție publicată 31 octombrie: PR #62 (`df956f4`) mută invitația cu „O melodie poate spune atât de mult” imediat după descrierea de sub sigla Cutiuța Magică. Contactele și cele trei coloane de navigare urmează după acest grup pe mobil. Workerul rulează versiunea `33a29c78-b191-4e1a-b6e3-a934e2c3a970` la 100%; pagina principală și health au fost verificate live. Vezi primul handoff.

- Corecție publicată 31 octombrie: PR #60 (`ea84e36`) mută identitatea Cutiuța Magică la începutul subsolului și păstrează „Alege cutiuța”, „Comanda ta” și „Informații” pe un singur rând inclusiv la 320 px. Înlocuiește aranjarea subsolului din PR #56, unde sigla era la final. Workerul rulează versiunea `5c6b02d9-d16d-471b-8dd9-ba26fcaa8a19` la 100%; pagina principală și health au fost verificate live. Vezi primul handoff.

- Release 31 octombrie: PR #58, integrat la `e87df05`, mută cardul „Despre noi” între social și contact, pune Magic Drop imediat sub calendar și reduce calendarul la un mesaj, canalele opționale, un exemplu și CTA. Workerul rulează versiunea `8ff7cf32-3f4d-473d-bb11-9c87c2436f5f` la 100%; pagina principală și health au fost verificate live. Detalii în primul handoff.

- Release 31 octombrie: PR #56, integrat la `13a15c9`, reordonează subsolul comun, grupează contactul și comenzile, mută invitația spre catalog mai jos, termină cu identitatea magazinului și elimină Messenger din „Contactează-ne”. Workerul rulează versiunea `f88feb30-e9ec-4be4-a8a4-81eceee1eb68` la 100%; pagina principală și health au fost verificate live. Detalii în primul handoff.

- Release 31 octombrie: PR #54, integrat la `3dbf6f5`, compactează fișele tuturor celor zece produse, limitează distribuirea la cinci canale plus distribuirea nativă, schimbă CTA-ul din fișa produsului în „Comandă acum”, separă „Dincolo de capac” de FAQ și înlocuiește eticheta generică de vârstă cu formulări tematice. Workerul rulează versiunea `c9fcbacb-5a8c-499b-aefb-47ff7a5b7621` la 100%. Pagina „Winter Is Coming” și health au fost verificate live; detaliile și limitele sunt în primul handoff. Indexarea Google nu este atestată de această verificare.

- Corecție production 31 octombrie, după release: la cererea administratorului, migrarea 0086 a reactivat exact cele două conturi `owner` suspendate de 0085. D1 este la schema 86, ambele conturi sunt `active`, parolele/rolurile/MFA nu au fost modificate, iar health răspunde 200 cu schema 86. Nu reintroduce suspendarea și nu planifica MFA pentru acest magazin fără o cerere nouă și explicită. Detaliile sunt în primul handoff.

- Release production 31 octombrie: PR #50 (`80a0b75`) și PR #51 (`314f2ea`) sunt integrate în `codex/cutiuta-cloudflare-final`. Migrațiile 0084–0085 sunt aplicate în D1 production, schema este 85, iar Workerul `cutiuta-magica-store` rulează versiunea `54c424a2-5b89-42c6-9853-7f3480fa8515`, distribuită 100%. Resend este transportul principal, cinci șabloane e-mail sunt active, doi `owner` cu parolă schimbată rămân activi, iar două conturi inițiale sunt suspendate. `foreign_key_check` este curat. Toate cele 38 de URL-uri din sitemapurile copil răspund 200 și `/api/v1/health` confirmă mediul `production`/schema 85. Auditul mobil final al unui produs are 56 verificări trecute, zero eșuate. Detaliile și limitele sunt în handofful releaseului din `docs/AGENT_HANDOFF.md`.
- Blocaje rămase: GSC trebuie să proceseze din nou sitemapul și să confirme indexarea; nu există dovadă nouă de livrare a e-mailului în inbox. Cheia Brave Search a fost amânată de utilizator, iar runnerul AI local necesită secretul HMAC și modelele locale. Constatările P1/P2 de securitate sunt în `docs/SECURITY_AUDIT_2026-10-31.md`. Intrările „Actualizare locală” de mai jos descriu starea anterioară releaseului.

- Actualizare locală 31 octombrie: release-ul include migrarea 0085 pentru suspendarea controlată a conturilor admin cu credențiale inițiale și actualizări ale dependențelor Zod/Seroval/Undici. Auditul de producție al pachetelor este zero după actualizare; constatările P1/P2 din auditul de securitate rămân deschise. Starea publicată se verifică separat de această pregătire.

- Actualizare locală 31 octombrie: fluxurile e-mail au fost extinse pentru notificarea staff la comandă/retur și client la expediere; migrarea 0084 pregătește Resend ca transport principal când sunt prezente cheia verificată și refuzul Cloudflare. Sunt doar schimbări locale. Verificările de cod trec, dar livrarea finală în inbox și release-ul nu sunt confirmate. Vezi `docs/EMAIL_DELIVERY_2026-10-31.md` și primul handoff.

- Actualizare locală 31 octombrie: `codex/admin-dashboard-ux-20261031` include schimbările SEO locale anterioare și reorganizează fișa produsului, auditul SEO, cercetarea furnizorilor și administrarea personalizării. Cheia Brave Search rămâne neconfigurată la cererea utilizatorului; interfața arată blocajul și nu pornește căutarea. Ecranele administrative nu au fost încă inspectate vizual prin sesiune autentificată. Vezi intrarea „administrare produs, SEO și personalizare” din `docs/AGENT_HANDOFF.md`.

- Actualizare locală 31 octombrie: auditul AI a confirmat că asistentul public Workers AI a trimis istoric șapte răspunsuri, iar studioul local Ollama/ComfyUI este încă `setup_required`, fără heartbeat, lucrări ori secretul HMAC. Runnerul local are diagnostic `--check` și consum D1 redus; nu există integrare automată cu sesiunea Codex. Detalii și pași de configurare: `docs/AI_CLOUDFLARE_RESOURCE_AUDIT_2026-10-31.md`.

- Actualizare locală 31 octombrie: ramura `codex/seo-indexing-20261031` pregătește un index `sitemap.xml` static, sitemapuri copil pentru pagini esențiale, produse din D1 și ghiduri, plus sitemap text de rezervă. GSC încă raportează eroare generică pentru vechiul XML, în timp ce textul și ghidurile sunt citite cu succes. Produsul „Winter Is Coming” este confirmat în index prin inspecție individuală; pentru „You Are My Sunshine” și `/cadouri/pentru-mama` Google a confirmat doar solicitările de indexare. Schimbarea de cod nu este publicată. Vezi [handofful auditului](handoff/2026-10-31-seo-indexing-audit.md).

- La 29 octombrie, PR #48 pentru reconcilierea programărilor sociale a fost integrat la `c08fac5`, migrațiile 0082–0083 au fost aplicate în D1 production, iar Workerul a fost publicat la versiunea `0c6e0af0-ab0c-4a11-a5fa-4f1de059db52`. Remote, schema era 83, snapshotul Metricool păstra 6/20 și zero programări viitoare, exact cinci rânduri necesitau reaprobare în `review`, iar `foreign_key_check` era curat. Un conector Metricool configurat sau o sesiune Opera nu devin automat conector backend verificat; remedierea nu publică social și nu validează drepturile media.

- PR #43 a integrat intro-ul cinematic, SEO/indexarea, contul și Portofelul în `codex/cutiuta-cloudflare-final` la `e55c7dc`; PR #45 a adăugat cache pentru sitemapul catalogului la `3aa0bea`, PR #46 a adăugat sitemapul text la `c2de006`, iar PR #48 a adăugat reconcilierea programărilor sociale la `c08fac5`. Workerul `cutiuta-magica-store` a fost la versiunea `0c6e0af0-ab0c-4a11-a5fa-4f1de059db52` pe 29 octombrie. Probele sunt în handoffurile dedicate și în cel mai nou handoff din `docs/AGENT_HANDOFF.md`. Verifică din nou versiunea live înainte de o nouă lansare.
- În Search Console, `/sitemap.txt` are `Succes` și 38 pagini descoperite, iar `/sitemap-guides.xml` are `Succes` și 23, pe 26 octombrie. `/sitemap.xml` a fost retrimis după noul deploy; testul live Google a confirmat preluarea reușită, dar raportul încă afișa „Nu s-a putut prelua”, tip `Necunoscut`, 0 pagini. XML-ul și textul au aceeași listă de 38 URL-uri, confirmată live. Urmărește procesarea XML și raportul de indexare; descoperirea nu înseamnă indexare.
- Raportul de indexare actualizat la 23 octombrie arăta 7 URL-uri indexate, inclusiv un vechi URL HTTP al paginii de start care acum redirecționează permanent la HTTPS. Rapoartele pentru acțiuni manuale și probleme de securitate nu indicau probleme la 26 octombrie.
- Inspecția live din 26 octombrie a confirmat că pagina publică `/produs-cutiuta-muzicala-winter-is-coming` poate fi indexată și are elemente valide pentru produs, înregistrare comercială și breadcrumb. Indexul încă o marca necunoscută; solicitarea de indexare a fost confirmată și pusă în coada Google. Aceasta nu înseamnă că pagina este deja indexată.
- Eroarea exactă de salvare a parolei după Google rămâne de identificat între aplicație și managerul de parole al browserului. Testul local Google → parolă → conectare trece, dar nu reproduce dispozitivul utilizatorului.
- Plata cu cardul și salvarea cardului au fluxuri de cod și teste; o tranzacție live completă, cu întoarcere, webhook și reconciliere, nu a fost executată în acest release.

## Cum se păstrează sincronizarea

Documentația din repo merge cu codul prin Git/PR și este vizibilă pentru agenții care citesc repository-ul. Nota din memoria Codex disponibilă în acest mediu este un rezumat și un indicator către repo, nu o copie autoritară a codului sau un canal automat către ChatGPT, Lovable ori Claude. La fiecare schimbare semnificativă, actualizează handofful și glosarul/fișa de brand dacă termenii sau regulile se schimbă; după merge, verifică revizia publicată separat. Nu promite sincronizare între conturi sau agenți fără o integrare verificată.

- 11 decembrie 2026: lot local `codex/product-dossiers-360-20261211` peste `367ddc0`. Cele cinci produse au dosare specifice și modele GLB de aprobat. 25 de fișiere sunt înregistrate LIVE exclusiv privat; drepturile nu sunt validate și nimic nu a fost transmis brandurilor. Viewerul/aprobarea și completările 0113 sunt locale pentru release comun; schema live rămâne 112. Raport autoritativ: `docs/qa/2026-12-11-five-product-dossiers-360.md`.

## Magic Gift Mode / Vote

Lot dedicat `codex/magic-gift-vote`, bază `08df887`. Migrare aditivă 119 locală; coșul și checkoutul existente, facturare cumpărător, destinatar distinct și dedicație privată cu QR, 05 Decide Magia după 04, trei sloturi universale în pregătire și administrare în Produse. [Handoff tehnic și administrativ](commerce/magic-gift-vote.md). Nu presupuneți că schema este aplicată în producție.

## Lot de rafinare editorială și comercială · 21 decembrie 2026

Ramura locală `codex/lovable-refinement-20261220` integrează Jurnalul Cutiuței, Cadou de departe, Arhiva colecțiilor, Can’t Help Falling in Love și scena universală. Registrul public de rute, sitemapurile, `llms.txt`, SEO Health Monitor și secțiunea administrativă Pagini și experiențe citesc aceleași date verificate. Migrațiile 144–147 sunt incrementale. [Raportul și pașii de publicare](qa/2026-12-21-cumulative-release-readiness.md).

## Lot cumulativ storefront · 22 decembrie 2026

Rafinările din ramura `codex/storefront-editorial-corporate-polish-20261222` reunesc Jurnalul, Melodii, Corporate, Atelier, Message Studio, Termeni, Despre noi, Cont și autentificarea. Măsurarea și indicatorii de conversie reutilizează registrul public RO/EN, GA4 cu consimțământ și agregarea internă (migrarea 0157). [Raport și handoff](qa/2026-12-22-cumulative-storefront-release.md).

## Contul clientului · 22 decembrie 2026

Lot local cumulativ `codex/product-extra-magic-refinement-20261222`, migrare aditivă 0159. [Cont, Magic Stars, calendar și Portofel și livrare](qa/2026-12-22-customer-rewards-delivery.md). Colecțiile se verifică prin admin, creditul este de 15 stele la aprobare, iar adresa și locker-ele sunt private. Configurația comercială FANbox pentru checkout nu a fost activată.
