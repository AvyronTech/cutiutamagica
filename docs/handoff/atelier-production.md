# Atelierul de personalizare · audit de intrare și registru de verificare

Ramura dedicată pornește din referința cc44ccb și include prin fast-forward revizia publicată bccb4d1. Baseline 5 decembrie: 566 teste, D1 99. În Chrome desktop, cu cache rece, CPU 1× și rețea neîncetinită, pagina de așteptare a avut LCP 581 ms, TTFB 142 ms și CLS 0. Un singur traseu de laborator. Nu există INP de teren disponibil pentru această pagină.

| Domeniu | Implementare găsită | Extindere și dependență |
|---|---|---|
| Magazin | TanStack Start, Worker, R2 privat și media aprobată, D1, Queues, KV | Rută existentă /personalizeaza. Nicio infrastructură separată |
| Configurator | Pagină de așteptare, cereri legacy 0032/0041 și scenă decorativă PersonalizationSpaceStage | Separarea solicitărilor istorice cu preț fix de comenzile comerciale |
| Catalog | Produse, variante, melodii, price lists, dimensiuni text | Profil dimensionat pentru fiecare corp și confirmarea separată a compatibilității |
| Experiență | Audio public autorizat în API-ul experience, galerii și animații | Refolosirea URL-urilor media. Fără copierea înregistrărilor |
| Identificare | Registre SKU/GTIN, coduri interne, loturi, product_serials și personalization_identifiers | Token public independent, serie per exemplar și selecție publică explicită de câmpuri |
| Stoc | inventory_levels, reservations, movements, locații și politica de rezervare | O variantă consumată pentru corpul donator trebuie scăzută din stocul disponibil și pentru produsul original |
| Vânzare | Coș cu linii agregate după slug, prețuri și promoții recalculate în Worker, plăți, Oblio, SmartShip | Identitate distinctă de linie configurată, servicii în service_offerings/billing_prices, snapshot pe order_items |
| Cont și administrare | review_accounts, sesiuni private și roluri existente, atelier de achiziții și fișă tehnică | Configurații personale cu controlul proprietarului, operațiuni de atelier cu roluri |
| Producție | PDF fiscal, QRGenerator, pdf-lib, qrcode și fflate | Documente dimensionate după profil și registru pe exemplar. Niciun model GLB fizic validat găsit în arbore |
| Retur | /retur cu formular, /retragere redirecționat permanent către /retur#formular-retur, confirmare electronică și protecția conformității | Beneficiul voluntar de 14 zile inclusiv la personalizate necesită validarea textelor de administrator |
| SEO | Configurator comercial indexabil la `/personalizeaza`, cu adresă canonică proprie. Fișele de produs au URL-uri canonice individuale | Parametrii de configurare nu creează pagini canonice distincte. Tokenurile individuale trebuie excluse de la indexare |
| Date private | Prefixuri R2 private, limite și rate limiting pentru încărcări, retenție cu prefixul protejat private/personalizations/ | Politică dedicată de ștergere pentru fotografii. Un QR public nu poate expune fișierele private |
| Resurse | Three.js deja instalat, Analytics Engine și logare, fără R3F | Randare la cerere și import pe rută. Generarea locală de PDF evită un serviciu cu plată |

## Inventar public verificat

| Model | Melodie publică | Înregistrare |
|---|---|---|
| Pisicuță și Lună, kitten | La Vie en Rose | 15 s |
| Halloween | This Is Halloween | 15 s |
| You Are My Sunshine | You Are My Sunshine | 15 s |
| Winter Is Coming | Game of Thrones - Main Theme | 15 s, exclusă din alternative |
| Intro Harry Potter WB, hp-keeper | Hedwig's Theme | 15 s, exclusă din alternative |
| One Ring, Pirații din Caraibe | In Dreams, He's a Pirate | Fără înregistrare publică în răspunsul verificat, în curând |

Dimensiunile pentru Pisicuță și Lună sunt descrise în catalog ca aproximative, 6,4 × 3,6 × 5 cm. Produsul fotografiat are lemn deschis, îmbinări în dinți, capac cu pisică și lună, manivelă în dreapta și mecanism metalic vizibil. Dimensiunile utile ale celor două suprafețe, toleranțele, compatibilitatea adezivului și profilul Canon necesită măsurare fizică. Sistemul de operare a raportat zero imprimante configurate.

## Validări externe

Administratorul verifică identitatea operatorului, informațiile de trasabilitate, instrucțiunile și avertismentele aplicabile înainte de comercializare. Pentru documentele publice se pregătește formularea beneficiului voluntar separat de drepturile legale. [Directiva 2011/83/UE, art. 11a și 16](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A02011L0083-20260927) · [Regulamentul (UE) 2023/988, art. 9 și 19](https://eur-lex.europa.eu/eli/reg/2023/988/oj)


Pentru România, revizuirea administrativă trebuie să distingă excepția legală pentru bunuri clar personalizate, beneficiul comercial oferit de magazin și remediile pentru neconformitate. Fluxul existent de retragere permite transmiterea cererii și confirmarea primirii. [OUG 34/2014 privind drepturile consumatorilor](https://legislatie.just.ro/Public/DetaliiDocument/158913) · [OUG 140/2021 privind vânzarea de bunuri](https://legislatie.just.ro/Public/DetaliiDocument/250044)

## Cum este construit atelierul

Pagina comercială folosește ruta existentă `/personalizeaza`. O fișă compatibilă poate transmite `?model=slug`. Modelul implicit este Pisicuță și Lună. Contul clientului, coșul, checkoutul, facturarea, rezervările, evenimentele de plată și dosarul comenzii aparțin aplicației existente. Se poate explora și decupa înainte de autentificare. Salvarea fișierelor private și confirmarea configurației necesită cont.

| Componentă | Implementare și convenții de extindere |
|---|---|
| Scenă și materiale | Three.js, OrbitControls, geometrie parametrică în mm, iluminare de studio cu RoomEnvironment și PMREM, lemn texturat procedural, muchii și îmbinări, balamale, șuruburi, cilindru, pieptene, manivelă și două plane imprimabile. Texturile fețelor ocupă dreptunghiul UV 0–1 pentru decupajul confirmat. Referința foto Pisicuță și Lună are o încadrare proprie. Fotografiile de produs rămân disponibile separat de randare. |
| Interacțiuni | Șase poziții de cameră, orbită, zoom, capac articulat și buton de resetare. Audiția pornește la cerere și folosește un singur element audio. Motorul se importă pe ruta atelierului, invalidează cadrul la schimbări, observă viewportul, respectă mișcarea redusă și eliberează texturile și geometria la demontare. La intrare afișează randarea inițială a modelului Pisicuță și Lună sau fotografia produsului preselectat. Explorarea ori personalizarea pornește motorul interactiv. Un dispozitiv fără WebGL păstrează editorul fotografic. Controalele comerciale rămân disponibile în ambele moduri. |
| Profiluri | Profil versionat pe produsul donor. Parametrii fizici și cei de randare sunt separați de nume, SKU, GTIN și coduri de facturare. În dashboard se poate porni de la un model de referință, apoi se introduc dimensiunile măsurate, suprafețele, finisajul și instrucțiunile. Verificarea fizică este o acțiune explicită. |
| Bibliotecă | Cele opt colecții au ilustrații vectoriale proprii și derivate PNG pentru tipar. Designurile externe se selectează din media magazinului cu drepturi confirmate, se clasifică și se asociază corpurilor eligibile. Fotografiile originale de catalog folosite ca referință vizuală și imaginile autorizate pentru reproducere comercială au roluri distincte. |
| Fotografii | Intrare JPEG/PNG, decodare cu orientare, verificarea dimensiunilor înainte de decodare, decupare proporțională, deplasare, zoom, rotire și indicator PPI. Fișierul trimis este un PNG normalizat. Workerul verifică semnătura, CRC, structura și volumul datelor decomprimate. Pragul de respingere la server este 80 PPI, ținta de pregătire este 300 PPI. Pentru restaurare se păstrează originalul normalizat și rezultatul procesat, separat de decupajele aprobate. |
| Servicii | Parfum 15 lei, restaurare 15 lei, exterior 25 lei, ambalaj 15 lei. Se administrează din catalogul de servicii și prețuri, se validează la server și se salvează ca linii comerciale distincte. Activarea parfumului impune verificarea de siguranță și instrucțiuni de aplicare pe suport separat. Certificatul este condiționat de ediție. |
| Stoc | Un corp cu mecanism original consumă unitatea donatoare din stocul comercial. Dacă mecanismul vine din altă cutiuță, se rezervă și al doilea donor, în aceeași tranzacție. Această regulă conservatoare evită dublarea disponibilului. Consumabilele au rețete, stoc și rezervări proprii. Componentele recuperate la demontare sau retur se reconciliază după inspecția fizică. |
| Comandă și plată | Configurația are identificator propriu în coș. API-ul validează proprietarul, versiunile, prețurile, stocul, eligibilitatea și cele două fețe. Snapshotul comenzii include specificațiile, extraopțiunile, versiunea ghidului și profilurile de tipar. O înregistrare nouă sau editarea ciornei nu poate modifica o comandă istorică. |
| Producție și Magic ID | Acceptarea comercială produce câte un exemplar pentru fiecare unitate. Unicitatea pe linie și număr de exemplar protejează de evenimente repetate. Seria internă și tokenul public aleatoriu de 128 biți sunt distincte. Dosarul reunește etapa, sursele, fișierele procesate și arhiva. Pagina publică are noindex și publică o listă explicită de câmpuri, inclusiv numărul ediției eligibile. |
| Ediții | Corp, design, interval comercial, plafon și poveste în registrul ediției. Alocarea are constrângeri în D1. Numerele atribuite rămân în istoric inclusiv la anulare. O configurație standard nu primește certificat prin bifarea unui serviciu. |
| Documente | pdf-lib produce PDF A4 în puncte tipografice. Codurile QR sunt vectoriale, cu contrast negru pe alb și patru module de margine. fflate arhivează imaginile și fișa împreună cu PDF-urile. Hârtia foto, autoadezivul, hârtia de ghid și cartonul au profiluri distincte. Gruparea între exemplare respectă suportul și versiunea calibrării. Textul românesc al ghidului utilizează glife DejaVu Serif cu licența inclusă. |
| Procesare | Un eveniment de producție pregătește documentele pe Worker. Coada folosește revendicare temporară, reluare limitată și scriere condițională în R2. Un rezultat de restaurare produce o nouă revizie grafică. Fișa exemplarului permite accesul la PDF-urile arhivate în perioada de retenție. |
| Retenție și resurse | Implicit 14 zile pentru ciorne și 60 zile pentru imagini/fișiere de producție după închiderea comercială. Valorile sunt configurabile între 1–90, respectiv 7–365 zile. Procesarea periodică este limitată per lot. Fișiere private de maximum 8 MiB per cerere, plafon cumulativ de 48 MB pe cont în 24 de ore. Original de restaurare de maximum 6 MP. Identitatea individuală continuă să funcționeze după ștergerea fotografiilor. |

### API și migrații

| Consumator | Rute și control |
|---|---|
| Catalog și politici | GET /api/v1/workshop și /api/v1/workshop/return-benefit. audio prin /api/v1/catalog/products/{slug}/experience. |
| Client autentificat | GET/POST /api/v1/workshop/draft și /api/v1/workshop/configurations. POST /api/v1/workshop/images, GET /api/v1/workshop/images/{id}. Verificarea unei configurații salvate se face înaintea readăugării în coș. |
| Registru public | GET /api/v1/magic-id/{token}. Seria comercială, comenzile și fotografiile private nu sunt chei de acces public. |
| Atelier administrativ | /api/v1/admin/workshop pentru profiluri, /settings pentru servicii, compatibilități, materiale, designuri, ediții și politica de retur, /production pentru căutare și etape. Subrute pentru imaginile interne, înlocuirea materialului grafic și /documents/{serial}/{revision}/{material} pentru arhiva protejată. |
| Comerț | Se folosește checkoutul magazinului. Rezervarea, fiscalizarea și evenimentele de comandă trec prin componentele existente. API-ul magazinului continuă să accepte comenzile istorice fără configurație. |

| Migrare D1 | Domeniu |
|---|---|
| 0100 | Profiluri tehnice versionate, matrice de compatibilitate și servicii în registrul comercial existent. |
| 0101 | Imagini private, configurații, snapshoturi, rezervarea donorilor și identificarea exemplarelor în registrul de serii existent. |
| 0102 | Conținut versionat pentru documente, retenție și audit administrativ. |
| 0103 | Bibliotecă, ediții limitate și numerotarea exemplarelor. |
| 0104 | Ciornă per cont și versiune pentru salvări concurente. |
| 0105 | Consumabile, rețete, rezervări și calibrări separate pe suport. |
| 0106 | Arhivă digitală și sarcini reluabile de generare. |
| 0107 | Estimări din catalog pentru corpurile speciale, inițializarea corpurilor noi și proiect de beneficiu voluntar la retur. |
| 0108 | Colecția de imagini originale autorizate, fără atribuirea automată a drepturilor de reproducere asupra fotografiilor de catalog. |
| 0109 | Serii și snapshoturi pentru cutiuțele standard nou comandate, emise după acceptarea comercială. |

### Instrucțiuni pentru atelier

1. Deschide **Personalizări** din dashboard. În profilul tehnic completează în mm dimensiunile exterioare, grosimile, suprafețele imprimabile și aria etichetei. Verifică balamaua, deschiderea, poziția manivelei, adezivul și materialul. Salvează o versiune măsurată numai după comparația cu piesa reală.
2. Pentru un corp nou, creează sau selectează produsul și varianta reale în catalog, verifică stocul sursă, apoi adaugă profilul. Pentru o melodie nouă asociază mecanismul fizic și audiția autorizată în pagina de experiență a produsului. Verifică montajul înainte de aprobarea perechii corp–mecanism. În această etapă coloanele sonore Harry Potter și Winter Is Coming sunt rezervate originalelor.
3. În bibliotecă adaugă sau redenumește colecția folosind un cod stabil. Folosește „Imagini originale autorizate” pentru reproducerile designurilor de serie. Înregistrează documentul de drepturi, colecția, categoria și modelele eligibile înainte de activare. Pentru ediție limitată selectează designul eligibil, corpul, perioada, plafonul și povestea. Publică numai stocul verificat.
4. Configurează serviciul și prețul în bani. Înregistrează consumabilele și rețeta pe corp sau serviciu. Descrierea ambalajului și instrucțiunile parfumului sunt afișate diferit cumpărătorului și personalului. Verifică materialul parfumat înainte de activarea serviciului.
5. În conținutul ghidului completează povestea, utilizarea, întreținerea și siguranța pe model. Verifică previzualizarea, lizibilitatea și dimensiunea documentului. Variabilele sunt interpolate ca text dintr-o listă permisă. Salvează o versiune nouă înainte de comenzile cărora li se aplică.
6. La o comandă acceptată, caută numărul comenzii, seria sau URL-ul QR în coada de producție. Pentru restaurare și design pe bază de descriere pregătește intern materialul conform specificațiilor acceptate. Încarcă rezultatul aferent feței corecte. Folosește istoricul și marca de versiune când lucrează doi operatori.
7. Tipărește coala de calibrare la **100% / Actual Size** pe Canon PIXMA TS705a, măsoară riglele pe ambele axe, verifică cercul, marginile și decupajul. Repetă pentru fiecare suport, apoi salvează scala și orientarea verificate. Scanează fizic ambele QR-uri la dimensiunea finală. Imprimarea se face din dialogul local. Starea documentului arhivat descrie disponibilitatea fișierului.
8. Descarcă ZIP-ul exemplarului ori selectează mai multe unități pentru un lot. Verifică imaginile și etichetele înainte de asamblare. După imprimare și inspecție marchează manual etapa corectă. Un retur presupune inspecție înainte de repunerea materialelor în stoc.
9. Proprietarul verifică proiectul beneficiului de retur în **Personalizări**, inclusiv efectul asupra documentelor precontractuale, apoi aprobă explicit versiunea dorită. Politica publică rămâne cea activă până la aprobare. Drepturile de conformitate și formularul existent rămân accesibile.

### Comanda demonstrată și probele

În baza locală izolată, comanda `CM-20261205-516D13C6` a pornit din Pisicuță și Lună, cu un corp alternativ Harry Potter, mecanismul You Are My Sunshine, fotografie de test pe interior și exterior și cele patru servicii. Baza este 189 lei, serviciile sunt 70 lei, configurația este 259 lei. Au fost folosite imagini de produs pentru probă, fără fotografii de client. Configurația și checkoutul au răspuns HTTP 201. Exemplarul atribuit este `CM-2026-000001`. O a doua comandă eligibilă din aceeași bază a primit `CM-2026-000002`, certificatul nr. 1/2 și patru documente pe suporturi distincte. Există separat un test de integrare cu două exemplare, 518 lei.

- [Dosarul ZIP al exemplarului](atelier-evidence/comanda-test.zip), [fotografii dimensionate](atelier-evidence/photo.pdf), [etichete](atelier-evidence/label.pdf) și [Magic Guide](atelier-evidence/paper.pdf).
- [Certificat din ediția locală](atelier-evidence/certificat-editie-test.pdf) și [coală de calibrare Canon A4](atelier-evidence/calibrare-A4.pdf).
- [Interiorul configurației reluate din cont](atelier-evidence/configuratie-interior.png) și [capacul exterior](atelier-evidence/configuratie-exterior.png).
- [Coșul](atelier-evidence/cos-local.png), [dosarul în dashboard](atelier-evidence/productie-desktop.png), [identitatea publică](atelier-evidence/magic-id.png) și [ediția de probă](atelier-evidence/editie-limitata.png).
- [Desktop](atelier-evidence/chromium.png), [mobil WebKit](atelier-evidence/webkit-iphone.png) și [tabletă WebKit](atelier-evidence/webkit-ipad.png).

QR-urile din PDF-ul rasterizat se decodează către homepage și către ruta /magic-id/ cu tokenul exemplarului. Domeniul codificat este cel final. Înregistrarea demonstrativă există exclusiv în baza locală. Nu s-au executat o plată, o factură fiscală ori o livrare reală în acest test.

### Exploatare, limite și revenire

Înainte de lansare verifică dimensionarea pe fiecare corp și pe fiecare suport, compatibilitățile și stocul fizic, autorizarea imaginilor pentru reproducere, documentația parfumului, textele obligatorii și beneficiul de retur. Folosește un tenant de test pentru o comandă completă de plată și facturare înaintea activării publice. Instanța locală nu deține secretele furnizorilor. Nu s-au activat resurse cu plată.

Proba de bază arhivată are circa 2,7 MB în ZIP. Consumul viitor depinde de rezoluția fotografiilor, numărul de revizii, volumele de comenzi și retenție. Pentru bugetarea R2 se folosește suma octeților obiectelor active și a exporturilor. pentru Worker și D1 se consultă timpii CPU și operațiunile din telemetria infrastructurii existente. Nu există un cost lunar măsurat pe trafic real pentru această ramură.

Modelul este parametric și folosește referințele reale disponibile. Fidelitatea fizică, calibrările cromatice și adezivii necesită probe de atelier. Nu a fost furnizat un GLB măsurat ori un set complet de texturi scanate pentru fiecare corp. Biblioteca livrează ilustrații proprii și administrarea materialelor autorizate. Ciorna cu fotografie poate continua de la decupajul salvat. refacerea de la cadrul fotografic complet poate necesita reîncărcarea originalului. Interfața de căutare acceptă și o adresă citită de un scaner QR extern. Imprimanta nu apărea în lista de imprimante configurate pe calculatorul de test.

În cazul unei reveniri, oprește disponibilitatea comercială a configurațiilor prin opțiunile de catalog, păstrează exportul D1 și obiectele private necesare comenzilor în lucru. Revino la versiunea Worker anterioară numai după reconcilierea unităților, rezervărilor și exporturilor în așteptare. Păstrează migrațiile aplicate și istoricul. rectificarea schemei se face printr-o migrare ulterioară. Păstrează cheile istorice de fișier potrivit retenției.

### Acoperirea celor 45 de scenarii

Numerele trimit la criteriile din mandat. Probele „browser” au rulat pe instanța locală cu catalog de test, iar „integrare” înseamnă executarea API-ului ori a tranzacției D1 cu aserțiuni. O verificare fizică sau cu furnizor real este identificată separat.

| Nr. | Scenarii și dovezi |
|---|---|
| 1–2 | Browserul verifică modelul implicit kitten și preselectarea hp-keeper prin adresa de configurare. Fișele de produs folosesc aceeași rută. |
| 3–4 | Glisarea camerei schimbă pixelii canvasului. Browserul verifică perspectivele, resetarea și ambele poziții ale capacului. Un tur complet al tuturor unghiurilor pe hardware fizic rămâne o verificare vizuală. |
| 5–6 | Schimbarea corpului selectează profilul, materialul, finisajul și geometria parametrică. Comanda demonstrată folosește lemn închis. Nu există o măsurătoare fizică de fidelitate pentru fiecare variantă. |
| 7–8 | Încărcare din browser, două fețe independente în configurația demonstrată, două PNG și o coală foto în ZIP. |
| 9–10 | Teste unitare pentru încadrare și rotație, limite pe formate, dimensiuni, rezoluție și respingerea unei fotografii neutilizabile. |
| 11–12 | Audiție reală în Chromium. La schimbarea melodiei playerul unic oprește sursa precedentă. Intensitatea și calitatea acustică nu s-au măsurat pe dispozitiv fizic. |
| 13–16 | Audio original inventariat pentru produsele speciale. Mecanismele speciale sunt excluse din alternativele API. Corpul Harry Potter a fost folosit în comanda de probă cu Sunshine. |
| 17–22 | Serviciile se validează individual în catalog și în sumar. Comanda demonstrată include 15 + 15 + 25 + 15 lei. Cazul eligibil al ediției are certificat inclus. |
| 23–25 | Integrarea respinge suma clientului, verifică ambii donatori și rezervările de materiale. Constrângerile tranzacționale și testele de concurență ale checkoutului protejează stocul. O probă de volum în producție rămâne deschisă. |
| 26–29 | Integrarea folosește două exemplare, verifică snapshotul imuabil, repetarea evenimentului și unicitatea seriilor. Comanda din browser produce un exemplar separat. |
| 30–32 | Ambele QR-uri au fost decodate din PDF la 300 PPI. Ruta publică a furnizat exclusiv câmpurile alese. Au fost verificate tokenul, separarea surselor private și accesul administrativ. |
| 33 | Integrarea refuză depășirea plafonului și ștergerea numerelor alocate. A doua comandă demonstrată a emis certificatul 1/2. |
| 34–35 | Testele PDF verifică formatul A4 și separarea suporturilor. PDF-urile exportate au fost deschise și măsurate digital la 595,276 × 841,89 puncte. Dimensiunile după imprimarea pe suport rămân de măsurat. |
| 36–38 | Ghidul local se generează din povestea exemplarului. Snapshoturile, versiunile de profil și arhiva R2 păstrează documentele istorice. Restaurarea a produs o revizie distinctă. |
| 39 | Test în context fără WebGL, cu pagina și selecția produsului funcționale. Editorul fotografic a fost folosit pe cele trei motoare de browser. |
| 40–41 | Suita de regresie acoperă checkoutul standard, plățile simulate la interfața furnizorului, facturarea, sesiunile și comenzile istorice. A fost corectată compatibilitatea inserării comenzilor standard în schemele vechi de test. Nicio tranzacție reală la procesator sau emitere fiscală de probă. |
| 42–43 | Configurația este confirmată înaintea checkoutului. Etapele administrative de restaurare și design folosesc briefurile confirmate. Pentru retragere și retur se păstrează rutele și fluxul anterior. Versiunea voluntară necesită aprobare. |
| 44–45 | API-urile verifică proprietarul, rolul și permisiunea. Ciornele, fotografiile și arhivele au acces privat. Dry-run Cloudflare, bază locală și servicii existente. Nu s-au activat resurse cu plată. |

În profilul mobil Lighthouse, LCP de 5,5 s depășește obiectivul de 2,5 s. Timpul total de blocare a scăzut de la 12.480 ms la 310 ms prin încărcarea scenei la interacțiune. Optimizarea livrării inițiale a paginii mobile rămâne deschisă.

### Reproducerea verificărilor

Din acest checkout rulează `npm ci`, `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` și `npm run cf:deploy:dry`. Ultima comandă construiește configurația de producție și simulează publicarea. Se pot instala local motoarele Playwright cu `npx playwright install`. Cu o instanță locală care conține datele de atelier, `WORKSHOP_PREVIEW=http://127.0.0.1:8098 npm run test:workshop:browser` verifică navigarea și fallbackul fără WebGL. Variabilele facultative `PLAYWRIGHT_CHROMIUM_EXECUTABLE` și `WORKSHOP_SCREENSHOTS` permit un browser local compatibil și salvarea capturilor.

Pentru refacerea luminii de studio rulează `node scripts/bake-workshop-light.mjs` cu un Chromium compatibil. Sursa este RoomEnvironment din Three.js. Fișierul rezultat conține mediul prefiltrat cu PMREM și comprimat, separat de bundle-ul magazinului. Se încarcă exclusiv odată cu scena.

### Controale dovedite în mediul de predare

Pe baza D1 locală la versiunea 109, `PRAGMA integrity_check` a returnat `ok`, iar `PRAGMA foreign_key_check` a returnat zero rânduri. Pentru evenimentul de acceptare al unui produs standard, planul SQLite caută comanda după cheia primară și liniile prin `order_items_order_idx`. Numerotarea ține cont și de seriile CM introduse anterior manual.

Cu sesiuni separate de client, operator și vizitator au fost descărcate toate cele șapte documente din cele două dosare demonstrative. Operatorul autentificat a primit PDF-urile. Cererile anonime către arhivă și fotografia personală au fost refuzate. Contul clientului a primit fotografia proprie și nu a putut intra în coada de producție. Un token public inexistent a primit 404. Beneficiul comercial pentru produsele personalizate figurează ca proiect în D1 și nu apare în răspunsul public.

În Chromium, la 390 și 1440 px, paginile de autentificare, catalog, coș, retur și dashboard au răspuns HTTP 200 fără depășirea lățimii viewportului. La coș este verificată separat și configurația efectiv adăugată în comanda demonstrativă. Protecțiile de acces rămân active în previzualizarea de pe 127.0.0.1.

### Rezultate de performanță și verificare a versiunii

Versiunea aplicației verificată este `2d6002f`. TypeScript și ESLint au trecut. Vitest a trecut 573 de teste în 92 de fișiere. Buildul local și buildul pentru producție au reușit. Wrangler a verificat bindings și a încheiat simularea cu un Worker de 2031,10 KiB gzip. Fotografiile și motorul 3D sunt livrate la cerere. Fișierul de iluminare preprocesat are 113.164 octeți.

**Măsurare de laborator cu PerformanceObserver, pe instanța locală**

| Mediu | LCP | TTFB | CLS raportat | Interacțiune 3D |
|---|---:|---:|---:|---|
| chromium | 1276 ms | 82 ms | 0.0029 | verificată după activare |
| chromium-mobile | 672 ms | 25 ms | 0.0000 | verificată după activare |
| webkit-iphone | 1220 ms | 26 ms | indisponibil | verificată după activare |
| webkit-ipad | 1084 ms | 28 ms | indisponibil | verificată după activare |
| firefox | 1155 ms | 27 ms | indisponibil | verificată după activare |

Toate cele cinci profiluri au afișat configurația. Pe Chromium fără WebGL s-a verificat separat fallbackul. WebKit și Firefox nu au oferit intrări Layout Shift în acest mediu. Cifrele locale nu se extrapolează la traficul real. Prima implementare a avut CLS 0,311 în Chromium desktop. După rezervarea spațiului la încărcare, rezultatul a coborât sub ținta de 0,1. Baseline-ul public al vechii pagini de așteptare este la începutul raportului.

**Lighthouse pe Chrome, audit local separat**

| Profil | Performanță | Accesibilitate | Bune practici | SEO | LCP | CLS | Total Blocking Time |
|---|---:|---:|---:|---:|---:|---:|---:|
| desktop | 97 | 100 | 100 | 69 | 1.2 s | 0.003 | 90 ms |
| mobile | 72 | 100 | 100 | 69 | 5.5 s | 0 | 310 ms |

La verificarea intermediară cu inițializare automată WebGL, scorurile de performanță erau 62 pe desktop și 39 pe mobil. Captura inițială actuală are 24.062 octeți și provine din motorul atelierului. Activarea 3D sau personalizarea produsului încarcă motorul interactiv. Scorurile din tabel corespund încărcării inițiale. Testul de browser a verificat separat randarea, rotirea și editarea după activare. Scorul SEO include regula noindex moștenită a atelierului în pregătire. La validarea lansării comerciale se decide explicit indexarea rutei canonice. Paginile Magic ID își păstrează noindex. INP necesită măsurare pe interacțiuni reprezentative de utilizatori.

### Limite ale livrării

- Randarea folosește un corp parametric articulat. Importul și maparea administrativă a unor fișiere CAD/GLB arbitrare, seturile de materiale scanate și compararea fotometrică a fiecărui model rămân dezvoltări ulterioare. Pentru imaginile originale este necesară o sursă de reproducere autorizată pentru fiecare model.
- Editorul de documente acoperă ghidul pe corp, conținutul edițiilor, dimensiunile, poziționarea QR și etichetele dreptunghiulare cu logo-ul oficial. Un editor liber pentru forme de tăiere, bleed, fonturi sau sigle încărcate de operator, precum și un set complet de șabloane multilingve nu sunt livrate.
- Ediția publică prezintă certificatul în format web. Exporturile PDF de producție sunt accesibile personalului autorizat. Certificatul exemplificat include logo-ul, seria, QR-ul, data, melodia și povestea. Compoziția liberă cu fotografia colecției rămâne de extins.
- Fiecare cutiuță standard dintr-o linie nouă primește și ea serie, QR și snapshot propriu la acceptarea comercială. Dosarul o identifică drept standard și păstrează melodia originală. Un profil nemăsurat blochează tipărirea documentelor de producție. Inventarierea individuală retroactivă a produselor deja expediate necesită asocierea lor reală cu stocul existent.
- Nu s-au efectuat calibrare fizică, scanare a autocolantului, verificare pe un iPhone fizic ori măsurare INP pe trafic de clienți. Safari 26.3 de pe acest calculator are automatizarea WebDriver dezactivată. Capturile iPhone și iPad provin din WebKit cu profiluri de dispozitiv.

### Inventar pentru revizuirea codului

Fișierele aplicației și migrațiile schimbate față de revizia publică de referință sunt enumerate mai jos. Capturile și exemplele exportate sunt grupate în directorul atelier-evidence.


**Migrații și infrastructură**

- `cloudflare/d1/migrations/0100_studio_profiles.sql`
- `cloudflare/d1/migrations/0101_workshop_configurations.sql`
- `cloudflare/d1/migrations/0102_workshop_document_versions.sql`
- `cloudflare/d1/migrations/0103_workshop_designs_editions.sql`
- `cloudflare/d1/migrations/0104_workshop_drafts.sql`
- `cloudflare/d1/migrations/0105_workshop_materials.sql`
- `cloudflare/d1/migrations/0106_workshop_document_archive.sql`
- `cloudflare/d1/migrations/0107_workshop_catalog_dimensions.sql`
- `cloudflare/d1/migrations/0108_workshop_original_collection.sql`
- `cloudflare/d1/migrations/0109_workshop_standard_identities.sql`
- `src/worker-configuration.d.ts`
- `wrangler.jsonc`

**Rute și interfață**

- `src/admin/pages/PersonalizationProcurement.tsx`
- `src/admin/pages/WorkshopCollections.tsx`
- `src/admin/pages/WorkshopMaterials.tsx`
- `src/admin/pages/WorkshopProduction.tsx`
- `src/admin/pages/WorkshopProfiles.tsx`
- `src/admin/pages/WorkshopSettings.tsx`
- `src/admin/workshop-request.ts`
- `src/components/workshop/DesignPicker.tsx`
- `src/components/workshop/PhotoEditor.tsx`
- `src/components/workshop/Preview.tsx`
- `src/components/workshop/ReturnBenefit.tsx`
- `src/components/workshop/SavedWorkshop.tsx`
- `src/components/workshop/model.ts`
- `src/components/workshop/workshop.css`
- `src/routeTree.gen.ts`
- `src/routes/__root.tsx`
- `src/routes/comanda.tsx`
- `src/routes/cont.tsx`
- `src/routes/magic-id.$token.tsx`
- `src/routes/personalizeaza.tsx`
- `src/routes/produs-cutiuta-muzicala-{$slug}.tsx`
- `src/routes/retragere.tsx`
- `src/routes/retur.tsx`
- `src/routes/termeni-de-utilizare.tsx`
- `src/store/shop.tsx`

**Logică, API și integrare**

- `src/lib/admin.functions.ts`
- `src/lib/customer-session.ts`
- `src/lib/workshop-copy.ts`
- `src/lib/workshop-dossier.ts`
- `src/lib/workshop-image.ts`
- `src/lib/workshop-print.ts`
- `src/lib/workshop-type/LICENSE.txt`
- `src/lib/workshop-type/serif.json`
- `src/lib/workshop.test.ts`
- `src/lib/workshop.ts`
- `src/server.ts`
- `src/server/api/router.ts`
- `src/server/api/workshop-configurations.ts`
- `src/server/api/workshop-production.ts`
- `src/server/api/workshop.ts`
- `src/server/checkout.test.ts`
- `src/server/db/admin.repository.ts`
- `src/server/db/order.repository.ts`
- `src/server/integrations/resend.ts`
- `src/server/queue/commerce-consumer.ts`
- `src/server/services/customer-order-email.ts`
- `src/server/services/workshop-png.ts`
- `src/server/services/workshop-print-tasks.ts`
- `src/server/services/workshop-retention.ts`

**Materiale publice**

- `public/atelier/designs/fantasy.png`
- `public/atelier/designs/fantasy.svg`
- `public/atelier/designs/love.png`
- `public/atelier/designs/love.svg`
- `public/atelier/designs/memories.png`
- `public/atelier/designs/memories.svg`
- `public/atelier/designs/music.png`
- `public/atelier/designs/music.svg`
- `public/atelier/designs/pets.png`
- `public/atelier/designs/pets.svg`
- `public/atelier/designs/seasons.png`
- `public/atelier/designs/seasons.svg`
- `public/atelier/designs/signature.png`
- `public/atelier/designs/signature.svg`
- `public/atelier/designs/universe.png`
- `public/atelier/designs/universe.svg`
- `public/atelier/kitten-studio.webp`
- `public/atelier/studio-light.bin.gz`
- `public/sw.js`

**Build, verificări și predare**

- `docs/handoff/atelier-production.md`
- `package-lock.json`
- `package.json`
- `scripts/bake-workshop-light.mjs`
- `scripts/test-workshop-browser.mjs`
