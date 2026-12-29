## 29 decembrie 2026 · Magic Recovery Cart

Lot local după `f7de483` pe `codex/finance-social-connections-20261229`. Migrarea D1 `0172_cart_visit_summary.sql` adaugă un rezumat opțional pe coș. La lansarea cumulativă aprobată separat se aplică după 0171, înaintea Workerului. Fără recalcularea vizitelor istorice, configurări externe, trimiteri, push, PR sau deploy.

- `CartRecoveryCenter.tsx`, `RecoveryCarts.tsx`, API-ul `cart-recovery.ts` și serviciul `cart-insights.ts` includ filtre și fișe, valori la abandon și la consultare, progres, istoric, motivele opririi secvenței, configurările și previzualizările RO/EN. Rata folosește abandonurile distincte din același interval. Pragurile din Checkout rămân editabile la sursă.
- Contactul introdus în formular se citește numai la cerere, fără cache, cu `integrations.read` și `customers.read`, verificarea reviziei și audit `cart_recovery.contact.viewed`. Se ascunde la schimbarea filei sau după maximum 60 s. Arhiva nu expune contactul. Datele de contact nu autorizează trimiterea.
- `__root`, `cart-visit`, `growth-events`, `cookie-consent`, `CookieConsent`, `politica-de-confidentialitate`, `cart-session-client`, `cart-session-contracts` și API-ul `cart-session` folosesc opțiunea pentru statistici. Numără intrări inclusiv reveniri, timp vizibil estimat pe pagini eligibile, adăugări și porniri audio în ultima vizită măsurată în filă. Salvarea este oportunistă, inclusiv la ascunderea filei, fără istoric URL sau prelungirea coșului. Nu măsoară atenția sau timpul pe toate dispozitivele.
- Opera, Worker local și D1 izolată cu schema 172, capturi inspectate în sesiune la 1573 și 390 px. Autentificare, dashboard, catalog, coș, contact și configurări. Două coșuri fictive, unul măsurat și unul creat cu „Doar necesare”, o vizualizare de contact auditată, zero comenzi și zero mesaje de recuperare. Previzualizare autonomă `Magic-Recovery-Cart.html` în afara repository-ului, cu exemple fictive.
- Teste în `checkout.test.ts`, `cart-visit.test.ts`, `cookie-consent.test.ts` și `cart-session-client.test.ts`. Rulare completă 1.221/1.221 în 159 fișiere. După ultimele ajustări au trecut 16/16 teste țintite, inclusiv două teste noi de retragere, unul în timpul primei salvări. Nu s-a repetat întreaga suită după aceste ajustări.
- Typecheck, Prettier, build, verificarea versiunii de producție și simularea Cloudflare au trecut. Lint fără erori, cu avertismentul existent din CarrierMark.

## 29 decembrie 2026 · Promoții configurabile și preferințe newsletter

Lot local după `240cee4` pe `codex/finance-social-connections-20261229`. Fără migrare nouă, push, PR sau deploy. Migrarea 0171 aparține lotului precedent și rămâne pentru lansarea cumulativă.

- `Promotions`, `BundleOffers`, `promotions.functions` și serviciul `bundle-offers` salvează în `operational_settings` la cheia `commerce.same_model_offers` cu control de versiune și audit. În lipsa unei configurații se păstrează Magic Duo la 10% pentru exact două bucăți și Magic Trio la 15% pentru minimum trei. Ofertele noi pornesc în pauză. Perioadele includ ambele date, după ora Bucureștiului.
- `store-pricing.functions`, `shop`, `magic-cart`, `product-price`, `gift-abroad/model`, coșurile, pagina de finalizare și `order.repository` folosesc același calcul în bani pe model standard. Câștigă prețul eligibil cel mai mic. Atelierul este exclus. Serverul recalculează la plasare.
- `Newsletter` necesită `marketing.read`. `NewsletterPreference`, `auth`, `__root`, `cont`, `review-accounts` și serviciul `newsletter` folosesc adresa contului autentificat. Acceptarea explicită și retragerea au evenimente distincte. Amânarea de 30 zile și refuzul rămân în metadatele clientului. La întoarcere directă în coș sau checkout se amână invitația. Fără înscrieri retroactive, expediere de campanii sau sincronizare cu liste externe.
- Opera, Worker local și D1 de test cu 171 migrări la 1573 și 390 px. Autentificare, panouri, produs și coș verificate. Duo de probă 12% a dus două bucăți de 119 lei la 209,44 lei. Un acord urmat de o retragere a lăsat o singură adresă dezabonată și două evenimente. Zero comenzi și campanii în baza de test. Capturi inspectate în sesiune. Previzualizare autonomă cu date fictive în `Promotii-newsletter.html`, în afara repository-ului.
- Typecheck, lint (avertismentul existent din CarrierMark), Prettier, build, simularea Cloudflare și git diff --check au trecut. Rularea completă inițială a trecut 1214 din 1217 teste. Cele trei teste de factură omiteau PUBLIC_SITE_URL în configurația fictivă. După completarea ei și verificarea mesajului au trecut 46/46 în growth.test.ts. Reluări țintite reușite pentru oferte, consimțământ, prețuri și sesiuni, inclusiv testul nou pentru refuz și cereri în așteptare. Fără reluarea integrală a tuturor fișierelor după ultimele ajustări.

## 29 decembrie 2026 · Mesaje tranzacționale

Lot local după `9050ddb` pe `codex/finance-social-connections-20261229`. Migrarea nouă `0171_customer_service_email.sql` păstrează evenimentele în outbox la înregistrare, cerere corporate, comandă corporate prin transfer și începerea personalizării. Formularul separat vechi rămâne închis. Nu există import istoric sau trimitere retroactivă la aplicarea migrării. Nu s-au schimbat criteriile fiscale, stările comenzilor, publicarea ori checkoutul.

- `review-accounts`, API-urile de corporate și atelier, `queue/order-email`, `commerce-consumer` și `customer-service-email` folosesc coada existentă, ID-uri și starea actuală. Un singur mesaj de începere a lucrului pe comandă personalizată la grafică, imprimare sau asamblare. Validarea, ciornele, seriile standard și notele operatorilor rămân interne.
- `customer-message`, `customer-order-email`, `resend`, `order-invoice-workflow` și `gift-invoice` folosesc HTML și text, rezumat, pași următori și document electronic după primirea confirmată de curier. La cadouri, factura este pentru cumpărător. Pentru transferul corporate se aplică oferta acceptată. Engleza este folosită la fluxurile cu alegere explicită pentru cadoul de departe și corporate. Denumirile articolelor și beneficiul de retur rămân cele salvate la cumpărare.
- `EmailHub` și `email-monitoring` separă acceptarea, livrarea confirmată, așteptarea și incidentele. Ecranul Resend dedicat a afișat 33 de mesaje livrate în ultimele 30 de zile, inclusiv mesaje interne. Magazinul a înregistrat 6 confirmări, 3 notificări de preluare și 2 invitații la recenzie acceptate. Cu aprobarea administratorului, webhookul Resend a fost activat pentru email.delivered, email.bounced și email.complained la `https://cutiutamagica.eu/api/v1/webhooks/resend`. Cloudflare a activat versiunea de configurare `1b66709f` pentru `cutiuta-magica-store`, cu un singur secret criptat nou, fără alte diferențe de bindings. Dashboardul recunoaște configurarea. POST fără semnătură a trecut de la 503 la 401, iar magazinul răspunde 200. La verificare nu existau încă evenimente reale pe noua conexiune. De verificat prima confirmare semnată. Niciun mesaj de test extern.
- `checkout.test.ts` acoperă inclusiv primirea evenimentelor semnate, duplicate, adrese blocate, comenzi mixte, transfer corporate și controlul general al trimiterilor. În Opera s-au inspectat capturi locale la 600, 390 și 360 px cu date fictive, plus textul EN. Previzualizare separată cu nouă exemple și linkuri inactive. Nu s-a testat randarea în fiecare aplicație de e-mail.
- Typecheck, lint (avertismentul existent din CarrierMark), Prettier, build, simularea Cloudflare și git diff --check au trecut. Rularea completă, începută în timpul modificărilor, a trecut 157 din 158 fișiere. Testul EN al cadoului a văzut varianta RO. După finalizarea modificărilor, reluarea integrală checkout a trecut toate cele 149 de teste, inclusiv scenariul EN. Test separat de integritate și rollback, fără evenimente retroactive la migrarea 0171. Niciun push, PR, merge, deploy al codului local sau migrare remote. Lansarea lotului rămâne pentru final, la cererea administratorului.

## 29 decembrie 2026 · Financiar și facturare, acces social

Ramura locală `codex/finance-social-connections-20261229` pornește din `a521854`. Fără migrare, push sau deploy. Fișierele exacte sunt în diferența ramurii față de această bază.

- `Layout`, rutele `financiar` și `billing`, `FinanceWorkspace` și `finance-workspace.ts` păstrează permisiunile inițiale, o singură intrare, contorizarea separată a facturilor și accesul prin linkurile cu ancoră. Sinteza și Încasările folosesc aceeași perioadă standard și monedă. Intervalul ales manual rămâne local la Încasări. Facturile, avizele, arhiva, Oblio și SPV rămân împreună. Configurarea plăților are filă separată. Panourile vizitate păstrează formularele și suspendă interogările principale la ascundere.
- `NativeSocialPanel`, `SocialNetworks`, `social-connection.ts`, `native-social.functions.ts` și serviciul `native-social.ts` disting acreditările lipsă, expirarea, verificarea și importul. Sincronizarea manuală a conturilor verificate este secvențială, cu rezultat separat pe canal. O citire eșuată păstrează data importului anterior. Importul direct citește cel mult 25 de postări recente pe canal din ultimele 30 de zile și 25 de programări Facebook. Aprobările pentru publicare rămân obligatorii.
- În producție s-au salvat și recitit în Opera rapoartele Metricool pentru 29.11–28.12.2026 ale brandului 7230540. Facebook are 238 de urmăritori și 79 de vizualizări, Instagram 712 și 28, iar TikTok 94 de urmăritori. Câmpurile fără valoare raportată rămân goale. Import punctual, fără publicare. Crearea aplicației Cutiuța Magică Studio a ajuns la reconfirmarea parolei Meta. Threads a oferit alt profil, iar autorizarea a fost anulată. De verificat identitatea, accesul și primul import după autorizare. Nu s-au modificat programări sau abonamente.
- Verificări locale în Opera la 1573 și 390 px cu date de test. Capturi inspectate în sesiune pentru sinteză, facturi și configurarea socială. Navigare din tastatură, EUR și 90 zile, alias facturi, selectarea acreditării, autentificare, dashboard, catalog și coș. Baza izolată a folosit toate cele 170 de migrări, ultimele 26 aplicate cu SQLite după o eroare internă Wrangler local. Telemetria externă a fost indisponibilă în mediul de test. Typecheck, lint (avertismentul existent din CarrierMark), build, simularea Cloudflare, Prettier și verificarea diferențelor au trecut. 1.208 din 1.209 teste la prima rulare, un timeout la clasificarea FANbox. Toate cele nouă teste din fișier au trecut separat fără schimbarea limitei. Cele 13 teste țintite de finanțe și social au trecut.

## 28 decembrie 2026 · Lansare cumulativă și verificări după publicare

[PR #234](https://github.com/AvyronTech/cutiutamagica/pull/234) a integrat cele 10 commituri din lotul de administrare în `0d747a9`. Workerul `cutiuta-magica-store` a primit versiunea `d2dcc9b3-f7ef-4bd8-9454-cc19d39f930a` la 100%, cu aceleași 18 legături ca înainte. Au trecut verificările GitHub pe PR și după integrare. Testele locale au trecut în 156 fișiere. Verificarea de securitate a raportat zero constatări și auditul npm zero vulnerabilități.

- D1 a trecut de la 166 la 170 prin consola Cloudflare, după verificarea bazei și obținerea marcajului de recuperare. Nu s-au extins drepturile Wrangler. Migrațiile 0167–0170 au fiecare o intrare în registru, fără încălcări FK. Sunt confirmate o recepție de 20 de mecanisme, politica activă atelier-3-v2 și înscrierea în audit, registrul de furnizori, indexul playlistului și închiderea ofertei vechi.
- Verificările live au acoperit 24 redirecționări, 24 probe sitemap, 10 probe de recuperare, 83 URL-uri, 6 produse și 125 imagini. În Opera s-au verificat paginile publice, graficele și ecranele de administrare, inclusiv 12 secțiuni la 390 px. Capturi inspectate în sesiune, fără export de date de clienți.
- Importurile eMAG prin colector și Trendyol aveau rulări recente. Testul direct eMAG din Worker, autorizarea Google pentru rapoarte, serviciile locale AI și înregistrarea autorizată a celei de-a doua melodii rămân separate de publicare. Nu au fost create comenzi, facturi sau expedieri de test în producție.
- Verificarea în Opera a găsit 403 pentru vechea cale a furnizorilor, înainte de redirecționare. Remedierea din `src/lib/admin-access-policy.ts` și `src/lib/admin-workspaces.test.ts` folosește permisiunile destinației pentru aliasurile exacte furnizori, postări și QR. Nicio migrare nouă. Nouă probe țintite trecute, inclusiv paginarea facturilor.

## 28 decembrie 2026 · Conturi, preferințe și securitate, lot local cumulativ

Ramura `codex/overview-order-insights-20261228`, după `49e2e04`. Fără migrații, fără publicare și fără schimbări de chei, IP-uri, tarife, politici de livrare sau abonamente.

- `account-inventory.ts`, `operations.functions.ts`, `admin-marketing-agent.ts`, `AccountVault`, `MarketingOrdersAgentControl` și `GrowthSettings` folosesc datele existente despre acces și rulări. Trendyol și eMAG sunt primele. OLX și Okazii vin la finalul grupului. Inventarul este calculat la citire. Starea salvată a referinței nu este rescrisă. O verificare eșuată din Worker rămâne vizibilă și când colectorul eMAG funcționează. Pragul de atenție pentru colector este o oră, echivalentul a patru intervale programate. `traffic-integrations.ts` identifică refuzul IP numai la un răspuns explicit.
- `GeneralSettings`, `Settings`, `Shipping`, `admin-preferences.ts`, `Layout`, `Dashboard`, `DashboardOrderTrend`, `DashboardSales`, `BillingActivity`, `DeliveryMiniDashboard`, `CourierActivity` și `TransportCostList` reutilizează setările existente și păstrează exclusiv preferințe de afișare și notificare în browser. `SecurityCenter` conține fila Antivirus, marcată neinstalată. Nu rulează scanări sau transferuri de fișiere.
- Verificări live pe versiunea publicată anterior, în Opera la 28 decembrie (ora României). Trendyol a confirmat accesul API la 16:03:37. Verificarea directă eMAG din Worker a eșuat, fără o cauză confirmată. Colectorul dedicat a confirmat accesul la 16:07:45. O nouă rulare la 16:23:25 a încheiat cu succes, fără comenzi noi sau erori. Nu s-au forțat importuri. Wrangler a confirmat legătura AI din Worker. Nicio inferență sau modificare de plan. Identificarea browserului Opera nu conferă acces automat la conturile externe. Endpointurile locale Ollama și ComfyUI nu au răspuns. Starea lor depinde de semnalul semnat existent, cu prag de opt minute. Nu s-au autorizat alte conturi OAuth.
- Previzualizare autonomă cu date fictive în `Conturi-setari-securitate.html`, în afara repository-ului. Capturi inspectate în Opera pe desktop și la 390 px, filtre, revenire la perioada aleasă și fila Antivirus. Formularele live, drepturile de scriere și navigarea către alte module nu sunt simulate în preview. După publicarea aprobată, reverificați inventarul în sesiunea de producție și data ultimei sincronizări Trendyol.
- Teste de regresie în `admin.repository.test.ts` și `admin-preferences.test.ts`. Ultima rulare completă a trecut 1.198 teste în 156 fișiere. Au trecut typecheck, lint (avertismentul existent din CarrierMark), build, cf:deploy:dry, Prettier pe fișierele sursă și git diff --check.

## 28 decembrie 2026 · SmartShip, SAMEDAY și costurile de transport, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` include `d6edaaf` după `ca149ad`. Nu sunt necesare migrații. Nu s-au modificat tarifele din checkout, contractele, cheile, datele financiare existente sau configurația live. Nu s-au emis AWB-uri și nu s-a cumpărat niciun abonament.

- În Opera, înainte de publicare, Integrări arăta SmartShip pregătit pentru test, deși în Livrare apăreau 72 de oferte SmartShip și 4 selectate în 30 de zile, plus 3 AWB-uri în raportul de tracking. API-ul public confirma cotațiile live și easybox active, cu destinații în RO. Aceste observații nu reprezintă un nou test al cheii.
- `Integrations`, `GrowthSettings`, `Shipping`, `admin.functions`, `commerce-operations.repository` și `shipping-diagnostics` corelează politica publică și utilizarea reală din D1. Configurarea, verificarea API și ultima activitate sunt distincte. Un eșec sau o dezactivare rămân vizibile. SAMEDAY la adresă depinde de ofertele SmartShip. Ridicarea personală este indisponibilă temporar. Curieratul internațional apare inactiv pentru politica exclusiv RO.
- `SamedayOrderFulfillment` și `sameday-eawb-fulfillment` păstrează destinația easybox și înregistrează predarea în audit. Schimbarea între locker și curier cere reconfirmare. La adresă se păstrează fluxul de curier existent. `ShippingCostLedger`, `TransportCostList` și ambele module `shipping-costs` permit alocarea manuală a maximum cinci expedieri de 1.199 bani pe cod de pachet. Un cod unic se reutilizează pentru toate pozițiile pachetului. Sunt necesare AWB eligibil, confirmare și referință justificativă. Rutele mixte și serviciile suplimentare se contabilizează separat, conform documentului. Registrul numără alocările interne, fără a pretinde că arată soldul din portal. Nu se deduce achiziția unui pachet din prețul clientului.
- `shipping-costs.test.ts` verifică stări, eligibilitate, corecții, duplicate, plafon, costuri mixte și separarea transportului facturat clientului. Verificări reușite cu typecheck, lint (avertisment anterior CarrierMark), build, simularea Wrangler și 1.196 de teste din 155 de fișiere la reluarea integrală după corecția pentru destinațiile internaționale.
- Capturi în sesiunea Opera, desktop și 390/320 px pentru fluxurile modificate. Previzualizare autonomă `SmartShip-SAMEDAY.html`, date fictive, salvare dezactivată. Verificarea paginilor publice Catalog, Coș și Cont în Opera a fost numai de afișare pe desktop și mobil, fără autentificare nouă sau comandă.

## 28 decembrie 2026 · Clienți și trafic Google, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` continuă după `dcdd5da`. Nu se modifică schema D1. Nu s-au publicat cod sau setări.

- `Customers.tsx`, `customer-admin.functions.ts` și `customer-admin.repository.ts` folosesc un singur registru. Totalul cuprinde trei categorii exclusive după contul asociat și existența comenzilor plasate. Legătura explicită are prioritate, apoi se verifică identificatorul istoric. Numele, adresa și telefonul nu sunt chei pentru unirea persoanelor. Anulările rămân în istoric și sunt excluse din comenzile valide. Filtrarea, sortarea și numărătorile preced paginarea.
- `Statistics.tsx`, `TrafficSources.tsx`, `TrafficSync.tsx`, `report-sync.ts`, funcțiile `analytics` și `growth` afișează acoperirea zilnică, totalurile, ultima zi și momentul importului. CTR se calculează din totaluri comparabile. Sincronizarea la cerere actualizează rapoartele de 7/30/90 de zile și starea integrărilor relevante. Un utilizator care poate doar citi rapoarte nu poate porni importul.
- `traffic-integrations.ts`, `analytics-overview.ts`, `owner-reports.ts`, `commerce-operations.repository.ts`, `growth-settings.ts`, `provider-runtime.ts`, `admin-marketing-agent.ts` și `marketing-agent-monitor.ts` separă autorizarea, proprietatea și existența datelor. Importul pornește de la prima zi din fereastra de 90 de zile până ieri. GSC solicită date finale. GA4 solicită sesiuni și afișări. Rescriere atomică pe sursă, proprietate, zi și indicator, fără eliminarea istoricului la răspuns gol. Nu se însumează date din proprietăți diferite. Nicio automatizare recurentă nouă.
- Verificare în Opera pe desktop și la 390 px, cu capturi în sesiune. Previzualizare autonomă `Clienti-si-trafic.html` cu date fictive, fără acces la magazin. Categorii, filtru pentru comenzi repetate, fișă, resetare, intervale de 7/30/90 de zile și ambele importuri simulate. Nu a fost un test al autentificării, coșului sau catalogului public.
- Teste în `admin.repository.test.ts`, `growth.test.ts`, `report-sync.test.ts` și `marketing-agent-monitor.test.ts`. Verificări locale prin typecheck, lint (avertisment anterior în CarrierMark), build și simularea Wrangler. După expirări la prima rulare pe sistemul încărcat, toate cele 1.194 teste din 155 fișiere au trecut cu --maxWorkers=3 --testTimeout=90000 --hookTimeout=90000.
- Pas extern rămas după aprobare separată conform AGENTS.md. În Opera există date în ambele produse Google. În configurarea magazinului, GSC are domeniul corect, GA4 nu are identificatorul numeric și accesul Google pentru rapoarte apare neconfigurat. Confirmați proprietatea dedicată, salvați identificatorul în Surse de trafic și folosiți acces de citire. Opțional, pentru reînnoire, Worker-ul acceptă trio-ul de secrete separate `GOOGLE_TRAFFIC_CLIENT_ID`, `GOOGLE_TRAFFIC_CLIENT_SECRET`, `GOOGLE_TRAFFIC_REFRESH_TOKEN`. În lipsa trio-ului se păstrează mecanismul de acces existent. Fără reutilizarea sesiunilor de browser, a autentificării clienților sau a cheilor altui proiect. Verificați fiecare import cu aceleași zile, proprietăți și fusuri orare în rapoartele oficiale. Nu echivalați sesiuni GA4, clicuri GSC și comenzi.

## 28 decembrie 2026 · Playlist de fundal și promoții, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` continuă după `875c16f`. Lansarea comună rămâne amânată. Biblioteca live a fost citită în Opera și conținea doar „Ceas de poveste”. Nu au fost încărcate fișiere în magazin.

- `LandingMusic` și `AudioClipUpload` permit alegerea directă a fișierului, titlu automat, decupare, previzualizare opțională și salvare privată. Confirmarea difuzării este individuală. „Carol of the Bells” reprezintă un preset de 20–165 s. Pentru difuzare lipsește înregistrarea autorizată. Nicio probă QA nu face parte din pachetul de producție.
- `public-landing-music`, API-ul `landing-music`, `routes/index`, `Header`, `useLandingMusic` și `landing-playlist` folosesc aceeași ordine. Prima este piesa inclusă dacă rămâne activă, apoi piesele active cu titlu care conține „Carol of the Bells”, apoi celelalte în ordinea încărcării. Pornire la gestul vizitatorului, reluare ciclică, statistici pe piesă cu consimțământ. Oprire la întrerupere sau la ascunderea paginii.
- `Promotions`, `promotions.functions` și `inventory-workspace` filtrează prețurile din magazinul propriu, exclud arhivatele și cele trei modele hp-always, starwars-dad, fairy la listare și verificarea editării. Magic Duo și Trio folosesc `magicBundlePrice` din coș. Fără modificarea prețurilor de bază sau a comenzilor.
- `0170_landing_playlist_and_promotions.sql` se aplică după 0169 la lansarea aprobată. Elimină unicitatea piesei active și închide campania de volum istorică dacă mai este deschisă. Probe SQLite pentru cele trei stări inițiale (piesă inclusă, fundal oprit, înregistrare activă), campanie activă și concordanța selecției la citire și scriere. La lansare trebuie verificate starea inițială, răspunsurile audio R2 și reîmprospătarea paginilor RO/EN.
- Teste în `landing-playlist.test` și `storefront-experience.test` cu autentificare și stocare simulate. Capturi în sesiunea Opera, desktop și 390/320 px. Previzualizare autonomă `Melodii-si-promotii.html` cu date demonstrative și stocare în memorie. Fișiere WAV silențioase pentru proba de decupare, poziția a doua, adăugarea unei a treia piese și bucla 19 s → 16 s → 19 s. Nu s-au efectuat comenzi reale.

Au trecut 1.191 de teste din 155 de fișiere (`npm test -- --testTimeout=20000`), 58 de teste focalizate reluate după ajustarea interfeței, verificarea TypeScript, lint cu avertismentul existent din CarrierMark, build și simularea de deploy Cloudflare.

## 28 decembrie 2026 · Furnizori, import și meniu, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` continuă după `7fe0f2d`. Publicarea comună și aplicarea migrărilor în producție rămân amânate.

- `src/admin/Layout.tsx` respectă apăsarea săgeții și când pagina activă se află în grupul restrâns. Verificat în Opera cu Agent Codex activ.
- `admin.functions`, `inventory-workspace` și `Inventory` limitează excluderea modelelor hp-always, starwars-dad și fairy la spațiul de stocuri și aprovizionare. Lista, locațiile și numărătorile sunt coerente. Disponibilul pozitiv are prioritate, urmat de stocul zero și variantele neconfigurate. Catalogul, rezervările, soldurile și istoricul rămân intacte.
- `UnifiedWorkspaces`, `SupplyPanel`, `SupplyDirectory` și `SupplyPartnerForm` afișează fișe independente de catalog, cercetarea opțională existentă și apoi partenerii de transport pentru import din China. Pentru fiecare partener se pot înregistra contacte, oferte, rute, tarife și condiții. Prețurile goale rămân neconfirmate, iar zero este o valoare explicită. Alibaba este o sursă editabilă. Nu există sincronizare comercială, mesaje sau achiziții automate.
- `0169_supply_partners.sql` adaugă tabelul intern D1. Aplicați migrarea numai la lansarea aprobată. `supply-partners`, `supply-partners.functions` și `supply-partners.repository` verifică datele și versiunile, cu acces prin inventory.read și inventory.write. Salvările sunt auditate fără copierea datelor de contact în jurnal. Conflictele păstrează formularul, iar o reîncercare identică nu dublează fișa. Nu au fost introduse firme în producție.
- Teste în `admin.repository.test` și `supply-partners.test`. Previzualizare autonomă `Aprovizionare.html`, cu salvare simulată în memorie. Capturi în sesiunea Opera pe desktop și la 390 și 320 px. Verificate meniul, filtrarea, previzualizarea, formularul de editare și adăugarea unei firme și a unui transportator.

Au trecut 1.187 de teste din 154 de fișiere (`npm test -- --testTimeout=20000`), verificarea TypeScript, lint cu avertismentul existent din CarrierMark, build-ul și simularea de deploy Cloudflare.

## 28 decembrie 2026 · Atelier, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` continuă după `da5c884`. Publicarea comună rămâne amânată. Nu au fost scrise date în D1 sau R2 din producție.

- `PersonalizationProcurement`, `WorkshopOrders`, `WorkshopSettings`, `WorkshopStock` și ruta admin `personalizations` separă dosarele de preluat, proiectele, producția și setările. `workshop-admin.repository`, contractul `workshop-admin` și API-ul `workshop-production` calculează totalurile înainte de paginare. Dosarele includ ciornele asistate. Preluarea continuă în fișa comenzii cu verificările existente.
- `workshop-png` generează pe loc o singură miniatură PNG de cel mult 96 px pe latură pentru fiecare proiect vizibil, fără obiect nou în R2. Sunt necesare `orders.read`, asocierea imaginii cu titularul, revizia curentă și perioada de păstrare validă. La conversia unei configurații în comandă, ruta de miniatură refuză accesul. Lista arată cel mult 50 de proiecte recente.
- `0167_atelier_falling_in_love.sql` înregistrează o singură recepție de 20 de mecanisme CM-MECH-CHFIL la locația principală, fără listare comercială. `workshop-stock.repository` limitează excluderea modelelor fairy, starwars-dad și hp-always la atelier. API-ul `workshop`, `melody-title`, `lib/workshop` și `personalizeaza` folosesc audiția aprobată și păstrează selecțiile anterioare. Se păstrează mecanismul deja montat pe modelul Pisicuță și Lună, iar pentru celălalt corp se preferă mecanismul separat.
- `0168_atelier_commercial_return.sql` activează versiunea aprobată atelier-3-v2 numai dacă politica sursă corespunde ciornei. La publicarea autorizată, verificați versiunea RO activă și înregistrarea din audit. Dacă sursa diferă, este necesară revizuirea diferențelor. Verificați și recepția unică 0167, soldul, disponibilul și compatibilitățile în D1 înainte de a confirma lansarea.
- `workshop-returns`, `commerce-operations.repository`, `commerce-operations-contracts`, `Returns`, `retur`, `en.json` și `customer-chat-ai` disting returul comercial de retragerea legală. Se acordă până la sfârșitul celei de-a treia zile calendaristice după primire în România. Pentru calculul automat se verifică politica salvată și fotografia personală. Cazurile mixte, istorice, fără dată de primire sau fără personalizare clară rămân la verificare manuală. Cererile pentru defecte se evaluează separat.

Previzualizare `Atelier.html` cu date fictive, capturi în sesiunea Opera desktop și la 390 și 320 px. Teste în `admin.repository`, `workshop-stock.repository`, `checkout`, `workshop-recovery`, `workshop-png` și `workshop-returns`. Probe locale suplimentare cu 60 de comenzi pe trei pagini, versiune sursă schimbată și acces controlat la miniaturi. Fără comenzi reale sau modificări în conturile clienților.

Au trecut 1.184 de teste din 153 de fișiere (`npm test -- --testTimeout=20000`), verificarea TypeScript, lint cu avertismentul existent din CarrierMark, build-ul și simularea de deploy Cloudflare.

## 28 decembrie 2026 · Reordonare Financiar, local

Pe ramura cumulativă `codex/overview-order-insights-20261228`, după `eb5cd33`, `src/admin/pages/Financiar.tsx` afișează graficul imediat după filtre, urmat de cardurile cu valoarea netă, încasările nete, reducerile și rambursările. Urmează marja pe canal și transportul. Estimarea agregată rămâne înaintea rezultatului pe produs. Coletele refuzate și neridicate apar imediat după rezultat, cu filtrul propriu. Componentele independente rămân accesibile și la eroarea raportului principal. Fără modificări de calcul, server, migrații sau configurare externă. Publicarea este amânată pentru întregul lot.

Previzualizare separată `Financiar.html` cu date fictive. Capturi în sesiunea Opera, verificarea ordinii pe desktop, la 390 și 320 px, intervalele de 7, 30 și 90 de zile și selecția EUR fără vânzări. Comparația structurală a confirmat că definițiile datelor, filtrele, graficul și tabelul de produse au fost păstrate. Au trecut cele 1.177 de teste, typecheck, lint (avertismentul deja existent în CarrierMark), build și simularea Wrangler.

## 28 decembrie 2026 · Facturare, lot local cumulativ

Ramura `codex/overview-order-insights-20261228` include și Prezentarea generală din `3e9eea6`. Publicarea rămâne amânată. Nu au fost emise facturi, înregistrate plăți sau activate integrări. Fără migrații.

`BillingActivity` și `OrderTimeline` permit alegerea zilei, a indicatorului, a monedei și a unui interval de 1–90 zile UTC. `billing-analysis`, `commerce-admin-insights.functions` și serviciul `commerce-admin-insights` grupează fiecare comandă validă o singură dată pe canal de plată. KYC pentru eMAG și Payoneer pentru Trendyol sunt asocieri de raportare cerute de administrator. Viramentele Trendyol folosesc exclusiv tranzacțiile PaymentOrder importate, după data tranzacției, cu credit și debit separate. Decontările eMAG nu au sursă confirmată în registrul intern. Pentru plăți online, procesatorul prevalează față de tipul livrării. NETOPIA rămâne în curând.

`InvoiceWorkflowStatus`, `delivery-invoice.functions` și `InvoiceArchive` folosesc momentul emiterii înregistrat pentru factură, afișat în Europe/Bucharest. Registrul Oblio și SPV folosește un cursor pe data emiterii și identificatorul comenzii, cu câte patru rezultate și un filtru pentru verificări. Testele noi sunt în `billing-analysis.test.ts` și `growth.test.ts`. Verificare în Opera cu date fictive, capturi în sesiune pe desktop și mobil, 4 → 8 → 11 înregistrări și un singur caz de verificat. Previzualizare autonomă Facturare.html în afara codului aplicației. Au trecut 1.177 de teste, typecheck, lint (avertismentul existent din CarrierMark), build și simularea Wrangler. Versiunea nouă nu a fost verificată pe conturi reale.

## 28 decembrie 2026 · Prezentare generală, local

Ramura `codex/overview-order-insights-20261228` pleacă din `d79dda1`. Păstrați lotul local până la aprobarea publicării comune. Fără migrații, configurări externe sau modificări în magazinul public.

`DashboardOrderTrend`, `OrderTimeline` și `order-insights` prezintă seriile zilnice și cumulate pe sursă și monedă. `analytics-overview` compară intervale UTC egale, până la aceeași oră în ultima zi. Stările de livrare sunt cele curente ale comenzilor grupate după plasare. `Dashboard`, `DashboardSales`, `access`, `admin-contracts` și `admin.repository` separă ponderile pe tot istoricul de sincronizare și deschid fiecare comandă cu orderId. Ora plasării este afișată în Europe/Bucharest. Eticheta „Comenzi Valide” se regăsește și în `Statistics`.

Verificări locale în Opera cu date fictive pe desktop și la 390 și 320 px. Verificarea vizuală a inclus filtre, tastatură, detalii pe zile, procente și orele celor șase comenzi. Previzualizare HTML separată de aplicație. Nu a fost verificat fluxul autentificat al versiunii noi în producție. Au trecut 1.173 de teste, typecheck, lint (avertismentul existent din CarrierMark), build și simularea Wrangler. Testele specifice sunt în `order-insights.test.ts`, `growth.test.ts` și `admin.repository.test.ts`.

## 24 decembrie 2026 · Audiții în caruselele de pe landing și textul livrării, local

Ramura `codex/storefront-carousel-audio-copy-20261224` pornește din `eba8531`, publicat prin PR #226. În cele trei carusele de produs de pe landing, `RotatingSpotlight` primește starea din playerul existent și suspendă derularea automată pe durata audiției. La pauză, final sau eroare, temporizatorul se poate relua cu același interval, cu respectarea regulilor de vizibilitate, focus și mișcare redusă. Săgețile și glisarea rămân disponibile.

`ProductDeliveryEstimate` afișează „Alege varianta potrivită pentru tine”, cu traducerea în `src/i18n/en.json`. Șablonul comun de produs elimină linkul „Aceeași melodie, alt model”. Gruparea rămâne disponibilă în Melodii prin `src/lib/melody-collection.ts`. Livrare locală fără migrare sau configurare externă.

Cele 1.154 de teste, typecheck, lint, build și simularea de deploy au trecut. `scripts/test-landing-carousel-audio-browser.mjs` verifică toate trei caruselele în Chromium desktop și WebKit mobil prin evenimente audio simulate. Sunt acoperite suspendarea, reluarea după pauză, final sau eroare, apoi avansul manual. Verificate separat 12 răspunsuri HTML de produs, câte șase în RO și EN. Capturi în `.local-artifacts/carousel-audio-qa/`.

## 24 decembrie 2026 · Galerie manuală și stocurile din Atelier, local

Galeria comună de produs păstrează imaginea selectată până la o glisare, o selecție de miniatură sau navigarea în zoom. Comutatorul de rotație automată din colțul imaginii a fost eliminat împreună cu temporizatorul. Test Drive rămâne în zona dedicată audiției, iar vederea 360° rămâne pe miniatura ei.

În Admin → Cutiuțe Personalizate → Stocuri și melodii, vederea separă cutiuțele și mecanismele dedicate pe SKU, cu titlul melodiei, starea audiției și compatibilitățile verificate. Cutiuța donatoare folosește un singur sold D1. Piesele Extra Magie și consumabilele își păstrează soldurile și rețetele din Atelier. Cantitățile fizice, rezervate, disponibile și consumul înregistrat au surse distincte. Un sold absent apare ca necunoscut, iar stocul de siguranță este afișat unde se aplică. Fișele de stoc și material deschid editoarele existente.

Vederea detaliată folosește permisiunea `inventory.read` în plus față de accesul la configurările Atelierului. Nu există migrare nouă, ajustare de stoc live, modificare a regulilor de checkout sau configurare externă. Lotul rămâne local pentru următoarea publicare.

Au trecut 1.153 de teste în 149 de fișiere, typecheck, lint (avertismentul preexistent din `CarrierMark.tsx`), build și Wrangler dry-run. În preview, 18 pagini de produs au doar controlul de zoom pe imagine. Șase probe de galerie acoperă selecția manuală, glisarea, mărirea și preferința de mișcare redusă. Adminul a fost verificat în WebKit 390 px și Chromium 1440 px, inclusiv soldurile independente, accesul după permisiuni și deschiderea fișei de material. Capturi și rezultate în `.local-artifacts/workshop-stock-gallery/`.

## 24 decembrie 2026 · Două audiții Can’t Help Falling in Love, local

Pisicuță și Lună are o înregistrare nouă de 15 secunde și un stoc fizic de 20 în migrarea `0166_product_falling_in_love_audio.sql`. Titlul este actualizat în catalog, fișa produsului, Melodii, Jurnal, enciclopedie și exemplele de pe paginile Despre cutiuță și Corporate, în RO/EN. Modelul omonim cu inimă primește propriul Test Drive și aceeași audiție din pagina Melodii. SKU-urile și linkurile păstrează valorile existente.

Înregistrarea anterioară a modelului Pisicuță și Lună își păstrează ID-ul media și obiectul original. Este accesibilă în Personalizează Cutiuța prin mecanismul separat `CM-MECH-SUN-REF`, cu un exemplar și cu compatibilitățile deja verificate pentru vechiul mecanism. Mecanismul nu este listat în catalog sau în feedurile comerciale. Configurațiile mai vechi confirmate pentru refren trebuie reverificate înainte de o nouă comandă; comenzile istorice își păstrează snapshoturile.

Verificări locale: fișierele durează 15,000 s, iar răspunsurile R2 și Range sunt corecte. Browser WebKit 390 px RO și Chromium 1440 px EN confirmă audițiile distincte, redarea exclusivă în Melodii, textul din Jurnal și opțiunea din Atelier. Într-o tranzacție reversată, checkoutul a respins aprobarea veche și a acceptat rezervarea unui singur mecanism de refren. Typecheck, lint (avertismentul preexistent din `CarrierMark.tsx`), build și Wrangler dry-run au trecut. Rularea integrală a avut 1.151 de teste trecute și o așteptare cu titlu vechi; după ajustare, toate cele 39 de teste ale pachetului de regresie au trecut. Capturi și măsurători în `.local-artifacts/falling-love-product-audio/`.

### Pregătire la publicarea aprobată

Fișierele AAC se încarcă direct în R2-ul magazinului `cutiutamagica` cu MIME `audio/mp4`, înainte de aplicarea migrării care le activează. Copiile de lansare sunt păstrate local în `.local-artifacts/falling-love-product-audio/`; repo-ul conține manifestul SQL cu amprentele fișierelor.

| Fișier | Cheie în R2 |
| --- | --- |
| `cant-help-falling-in-love-pisicuta-si-luna.m4a` | `products/product_kitten/audio/cant-help-falling-in-love-0166.m4a` |
| `cant-help-falling-in-love-cutiuta.m4a` | `products/product_falling_in_love/audio/cant-help-falling-in-love-0166.m4a` |

Verifică hashurile din migrare, identitatea înregistrării actuale pentru Pisicuță și Lună și rezervările variantei înainte de aplicare. După publicare verifică feedul, HTML-ul celor două produse, experiența audio și răspunsurile Range 206, apoi reîncălzește paginile catalogului folosind fluxul standard al release-ului. Nicio încărcare sau modificare de stoc în producție pentru acest lot local.

## 24 decembrie 2026 · Subsolul de pe pagina principală, local

Modelul complet de pe pagina principală este standard pentru magazin, inclusiv în Melodii, Arhivă, Jurnal, Ghiduri, Cadouri Corporate, experiențele digitale și paginile de informare. Subsolul compact rămâne pentru accesul direct la urmărirea unei comenzi, un cadou sau un Magic ID. În „Informații”, „Setări cookie-uri” vine imediat după „Magic Digital Experiences”. Jurnalul folosește designul comun cu selectorul de limbă, legătura spre arhivă și fără opțiunea valutară.

Modificările sunt în `Footer.tsx`, `compact-footer.css`, `storefront-footer.ts` și testele aferente. Nicio migrare. Verificate 90 de pagini în HTML-ul inițial și 110 randări în browser la 320, 390 și 1440 px, 44 de destinații interne, schimbarea limbii și deschiderea preferințelor cookie. Au trecut și cele șase verificări ale tranziției landing–produs, 1.151 de teste în 148 de fișiere, typecheck, lint (avertismentul preexistent din `CarrierMark.tsx`), build și Wrangler dry-run. Capturi și rezultate locale în `.local-artifacts/home-footer-standard-20261224/`. Pregătit pentru următoarea publicare a lotului.

## 24 decembrie 2026 · Meniu client, comentarii și carusel în Jurnal, local

Continuare pe `codex/customer-profile-birthday-20261224`, după `653a5ee`, peste `9845f9e`. În meniul clientului conectat, Personalizează-ți cutiuța stă imediat deasupra Jurnalului, iar Acces, Monedă și Limbă se văd la derulare. Apăsarea pe Preferințe duce la aceleași controale, inclusiv de la tastatură. Meniul vizitatorilor își păstrează ordinea. Implementarea folosește `Header.tsx`, `storefront-navigation.ts` și stilurile comune.

În articolele Jurnalului și în povestea de arhivă, comentariile apar deasupra partajării. Un client conectat trimite text simplu, iar redacția aprobă sau ascunde comentariile în Admin → Pagini și experiențe → Redacția Jurnalului → Moderare comentarii, folosind permisiunea existentă `marketing.write`. Comentariile aprobate sunt vizibile în ambele versiuni ale aceluiași articol. Limitele, verificarea sesiunii și a originii se aplică pe server. Răspunsurile comentariilor nu sunt stocate în cache. Articolele înrudite se afișează câte unul, cu glisare, săgeți, pauză și avans la 20 s cât timp caruselul este vizibil și activ. Preferința de mișcare redusă lasă navigarea manuală. URL-urile articolelor și datele editoriale existente rămân valabile.

Migrarea D1 `0165_journal_comments.sql` este aditivă, peste `0164`, și a fost verificată pe o bază izolată. Browser RO/EN pe WebKit 390 px și Chromium 1440 px, patru scenarii de regresie pentru meniul vizitatorului, aprobare din admin, vizualizare bilingvă și pauza caruselului după intervalul de 20 s verificate. Capturi și scripturi în `.local-artifacts/journal-comments-20261224/`. Au trecut 1.137 de teste în 148 de fișiere, typecheck, lint (avertismentul preexistent din `CarrierMark.tsx`), build și Wrangler dry-run. Pregătit pentru următoarea publicare a lotului.

## 24 decembrie 2026 · Datele tale și aniversarea din calendar, local

Ramură `codex/customer-profile-birthday-20261224`, bază `9845f9e`. Contul de client păstrează deconectarea obișnuită. Administrarea sesiunilor rămâne în centrul de securitate al administratorului. „Datele tale” include data opțională `dd/mm/yyyy` sub e-mail. Atât acest formular, cât și cardul Profil de cadouri scriu aceeași dată din cont. Calendarul afișează un singur eveniment anual derivat din profil, fără a duplica data sau a activa mementouri noi. Anul nu este expus în calendar. O aniversare existentă cu zi și lună rămâne utilizabilă fără completarea anului.

Migrarea D1 aditivă `0164_customer_profile_birthday.sql` păstrează anul dacă a fost completat și salvează separat adresa incompletă din profil. Checkoutul folosește adresa completă salvată. Salvarea profilului acceptă câmpuri necompletate și păstrează confirmarea vizibilă. Conținutul privind datele contului a fost actualizat în RO/EN.

Au trecut 1.135 teste, typecheck, lint cu avertismentul preexistent din `CarrierMark.tsx`, build și dry-run Cloudflare. Preview local cu date fictive verificat pe WebKit 390 px RO și Chromium 1440 px EN, inclusiv salvarea parțială, sincronizarea datei în ambele sensuri, actualizarea după reîncărcare și administrarea sesiunilor în admin. Capturi și script în `.local-artifacts/customer-profile-birthday-20261224/`. Migrarea a fost verificată pe schema locală 163. Producția așteaptă publicarea lotului.

## 24 decembrie 2026 · Subsoluri, melodii și Atelier, publicate

[PR #224](https://github.com/AvyronTech/cutiutamagica/pull/224), merge `cddca19`, Worker `5d34ad33-7319-4004-81a6-382c5ee71701` la 100%, D1 163, plan Free. Cele opt commituri din lot sunt integrate. Producția a trecut verificarea browser RO/EN pe desktop și mobil, iar auditul sitemap și SEO confirmă 84 URL-uri canonice și zero probleme obligatorii. [Dovezi de publicare](qa/2026-12-24-storefront-melody-production-release.md). Cele șapte intrări locale care urmează păstrează detaliile implementării dinaintea lansării.

## 24 decembrie 2026 · Subsoluri contextuale, local

Jurnalul are un selector vizibil Română–English, acces spre cutiuțe, melodii, arhivă și ghiduri, plus contact și informațiile legale. Articolele trimit la traducerea publicată; când lipsește o pereche, butonul indică explicit ediția Jurnalului în cealaltă limbă. URL-urile pereche păstrează query și fragmentul. Subsolul editorial nu afișează moneda ori cursul.

Modelul complet de pe landing, cu modificarea locală care păstrează Magic Digital Experiences la „Informații”, se folosește pe catalog, fișele produselor, Atelier, cont, coș, checkout și paginile principale de brand, livrare și servicii. În checkout, plata în RON face comutatorul valutar inutil. Arhiva, Melodiile, ghidurile, instrumentele digitale și paginile de informare folosesc un subsol compact cu legături potrivite destinației. Setările cookie, contactul și legăturile legale rămân accesibile. Regulile sunt în `src/lib/storefront-footer.ts`, randarea în `Footer.tsx`, iar stilurile compacte în `compact-footer.css`. 101 randări RO/EN la 320, 390 și 1440 px, 44 de destinații interne cu răspuns 200 și zero depășiri orizontale. Verificate schimbarea limbii cu query și fragment, setările cookie și comutarea monedei pe landing. Au trecut typecheck, lint, build, dry-run pe configurația de producție și toate cele 1.133 de teste. Capturi și verificări în `.local-artifacts/contextual-footer-20261224/`.

## 24 decembrie 2026 · Audiții din edițiile trecute, local

„Piese care au fost” este ultima secțiune de conținut din Melodii. Aceleași audiții sunt deasupra statutului de ediție în Arhiva colecțiilor, cu ancore către fiecare model. Arhiva refolosește playerul comun, fără preîncărcare audio. Harry Potter Turcoaz folosește înregistrarea aprobată a modelului Harry Potter WB, rezolvată prin configurația existentă. Pisicuță și Lună citește titlul din catalog, „You Are My Sunshine - Refren” în RO și „You Are My Sunshine - Chorus” în EN.

Cele trei fișiere din `public/audio/arhiva/` provin din materialele încărcate. Au câte 661.500 cadre audio la 44,1 kHz, cu reducere de zgomot, niveluri între −21,9 și −21,5 LUFS și tempo ajustat cu aproximativ +5%, +8% și +3% pentru La Casa de Papel, Star Wars și We Wish You a Merry Christmas. Fișierele AAC se servesc cu intervale de octeți prin ruta folosită și de audiția Atelier. Masterele WAV și probele locale se află în `.local-artifacts/archive-melodies-20261224/`. Au trecut verificările RO/EN pe mobil și desktop, redarea integrală, oprirea audiției anterioare, legăturile către ediții, răspunsurile 200/206/416, testele țintite, typecheck, lint, build și simularea de deploy în configurația de producție.

## 24 decembrie 2026 · Cardul Descoperă modelul, local

În fișa comună produselor, titlurile subsecțiunilor sunt centrate. „Livrare și costuri” și „Retur și garanție” apar ca linkuri stilizate ca butoane, imediat după „Dincolo de capac”, cu destinații RO/EN. Grupul se poate împărți pe două rânduri pe ecrane înguste. Layout în ruta produsului și `src/styles.css`, cu etichetă localizată și acoperire în testul browser al enciclopediei. Typecheck, lint, build, simularea de deploy și suita de 1.115 teste au trecut. Capturi în `.local-artifacts/product-story-layout-20261224/`.

## 24 decembrie 2026 · Mesaj de livrare în fișele produselor, local

În `src/components/site/ProductDeliveryEstimate.tsx` și `src/i18n/en.json`, secțiunea „Transport după predare” arată că prețul livrării este vizibil înainte de comandă, împreună cu data estimată când este disponibilă. Metodele afișate depind în continuare de politica publică. Modificare de text, fără migrare. Verificate HTML-ul inițial și afișarea RO/EN în patru probe pe mobil și desktop, 36 de teste țintite, typecheck, lint, build și simularea de deploy asupra configurației de producție. Capturi în `.local-artifacts/product-delivery-copy-20261224/`.

## 24 decembrie 2026 · La Vie en Rose în Atelier, local

Continuare pe `codex/footer-information-link-20261224`. Selectorul Atelier păstrează cele trei opțiuni existente, afișează „You Are My Sunshine - Refren” în RO și „You Are My Sunshine - Chorus” în EN, introduce „La Vie en Rose” și așază „Noapte de Halloween” la final. Migrarea aditivă `0163_atelier_la_vie_en_rose_mechanism.sql` înregistrează un singur lot confirmat de trei mecanisme `CM-MECH-LVER`, comun corpurilor bej și negru. Mecanismul nu este listat ca produs public. Disponibilitatea și configurațiile folosesc verificările Atelier existente.

Audiția de 15 secunde provine exclusiv din înregistrarea furnizată. Au fost eliminate pauzele de la capete și reduse zgomotele; tempo-ul a crescut cu aproximativ 23%, cu păstrarea înălțimii notelor. Se încarcă la cerere prin playerul existent. Ruta fișierului răspunde la cereri de interval pentru WebKit. [Limitarea Cloudflare Static Assets](https://developers.cloudflare.com/workers/static-assets/billing-and-limitations/)

Verificate în preview local cu date fictive ambele configurații salvate, redarea completă în WebKit mobil RO și Chrome desktop EN, absența din catalog și răspunsurile HTTP 200 / 206 / 416 pentru audiție. Pe copia D1, migrarea păstrează ofertele și stocurile existente; reluarea nu resetează cantitatea și nu dublează recepția. Testul integrat confirmă că epuizarea mecanismului oprește ambele combinații. Au trecut testele țintite, typecheck, lint, build și dry-run. Capturile și masterul WAV se află în `.local-artifacts/atelier-la-vie-en-rose-20261224/`. Pregătit pentru următoarea publicare cumulativă.

## 24 decembrie 2026 · Refren distinct pentru Pisicuță și Lună, local

Continuare cumulativă pe `codex/footer-information-link-20261224`, după `527788b`. Migrarea aditivă `0162_kitten_refrain_display.sql` corectează `product_audio_config` și textele produsului Pisicuță și Lună, cu invalidare prin reviziile SEO existente. În RO, „You Are My Sunshine - Refren”; în EN, „You Are My Sunshine - Chorus”. Modelul You Are My Sunshine are propria înregistrare și propriul grup pe Melodii. Rezolvarea exactă a titlurilor elimină „Aceeași melodie, alt model” de pe ambele fișe. Istoricul comenzilor, SKU-urile, URL-urile, stocul și referințele media din D1 sunt conservate.

Actualizate Melodii, Despre cutiuță, enciclopedia, jurnalul și data `lastmod` a perechii RO/EN, plus etichetele de audiție și selecție în fluxurile de cadouri. Atelierul, catalogul și fișele produselor citesc configurația comună. La conversia unei oferte Corporate, eticheta melodiei din comanda nouă vine de la mecanismul ales. Două referințe audio diferite verificate pe date sintetice, fără redare sau fișiere noi. Capturi în `.local-artifacts/kitten-refrain-20261224/`.

Migrare verificată pe o copie izolată a D1 161: schema 162, reluare fără dublarea textului sau auditului, revizii publice regenerate, zero încălcări FK. 24 probe browser RO/EN la 390 și 1440 px, 38 teste relevante, typecheck, lint (avertismentul preexistent `CarrierMark.tsx`), build de producție și dry-run. Suita integrală a trecut 1.111 din 1.112 teste; unica aserțiune neactualizată din Jurnal a fost adaptată să verifice și „Chorus”. Toate cele 23 de teste din fișierul Jurnalului au trecut la reluare; codul de rulare a rămas identic cu cel testat integral. Corecția și migrarea sunt pregătite local pentru publicarea cumulativă.

## 24 decembrie 2026 · Poziția linkului Magic Digital Experiences, local

Ramură `codex/footer-information-link-20261224`, bază `e93835d`. `Footer.tsx` readuce linkul la finalul coloanei „Informații”; grila și destinațiile localizate rămân cele existente. Testul browser pentru subsol a fost actualizat. Trecute 6 probe RO/EN la 320, 390 și 1440 px, cu 5–26 px mai puțin la înălțimea subsolului față de lotul anterior. Capturi în `.local-artifacts/footer-information-20261224/`. 35 teste relevante, typecheck, lint (un avertisment preexistent), build de producție și dry-run trecute. Corecția este locală, fără migrare.

## 24 decembrie 2026 · Rafinări cumulative storefront, publicate

[PR #222](https://github.com/AvyronTech/cutiutamagica/pull/222), merge `70e9ded`, Worker `dd08a8d7-7941-4881-acab-11d7740085c1` la 100%, D1 161, Free. Toate cele șase commituri integrate (Înapoi, tranziție produs, subsol, viewport, capitol 04 și estimările Atelier), CI 1.111/1.111, 134 teste locale relevante, probe desktop/mobil și audit live 84 URL-uri fără probleme obligatorii. [Dovezi](qa/2026-12-24-storefront-back-production-release.md). Intrările locale din 24 decembrie de mai jos sunt istorice și fac parte din această lansare.

## 24 decembrie 2026 · Estimări de livrare Atelier, local

[Handoff](handoff/2026-12-24-atelier-shipping-estimates.md). Curier 25 lei, SAMEDAY din politica publică, estimare FANbox 14,99 lei, fără mențiunea de indisponibilitate. RO/EN verificat pe desktop și mobil, 48 de teste relevante trecute. Publicarea cumulativă rămâne amânată.

## 24 decembrie 2026 · Continuitate la capătul subsolului, local

[Handoff](handoff/2026-12-24-storefront-footer-edge.md). Continuare pe `codex/storefront-back-control-20261224`: canvasul din spatele footerului este în aceeași nuanță închisă, iar suprafața de conținut crem este conservată. 27 combinații rută/device și 18 capturi verificate la ultimii pixeli fizici, 40 teste relevante. Publicarea cumulativă rămâne amânată.

## 24 decembrie 2026 · Fundal dinamic și capitolul 04, local

[Handoff](handoff/2026-12-24-landing-viewport-chapter04.md). Continuare pe `codex/storefront-back-control-20261224`. Fundalul sticky folosește viewportul dinamic, iar toate textele capitolului 04 sunt centrate. Șase scenarii RO/EN, 18 redimensionări și 42 teste relevante trecute. Bara Safari fizică rămâne de verificat după lansare; publicarea este amânată.

## 24 decembrie 2026 · Tranziție produs și subsol, local

[Handoff](handoff/2026-12-24-storefront-transition-footer.md). Continuare pe `codex/storefront-back-control-20261224`, fără publicare. CSS-ul destinației este pregătit înainte de commit, footerul mută Jurnalul, Magic Digital Experiences și preferințele sub Retur, ANPC folosește originalul integral. Șase scenarii RO/EN pe 320/390/1440 px, 555 cadre fără fundal transparent și înălțime redusă în toate cele șase măsurători.

## 24 decembrie 2026 · Navigare Înapoi în upbar, local

[Handoff](handoff/2026-12-24-storefront-back-control.md). Ramură locală `codex/storefront-back-control-20261224`, bază `9e298f4`. Control unic în upbar, fără banda separată și fără duplicatele din hero-uri; autentificarea și checkoutul mobil au bară proprie. Publicarea se face cumulativ după acordul administratorului.

## 23 decembrie 2026 · Curățare catalog și indexare

[Handoff](handoff/2026-12-23-catalog-cleanup-indexing.md). Ramură separată din `3c854a5`: eliminarea modulelor și resurselor vechi, migrare 0161 pentru retragerea media celor două modele arhivate, legături SEO contextuale RO/EN. Publicat prin [PR #220](https://github.com/AvyronTech/cutiutamagica/pull/220), merge `ff1e1ab`, Worker `c1286473-a062-42b2-9a1c-742e869aa186` la 100%, D1 161, Free. 1.111 teste, CI final și audit live 84 URL-uri fără probleme obligatorii; GSC a acceptat 11/12 solicitări (ultima blocată temporar de cota zilnică). Dovezi și stări în handoff.

## 22 decembrie 2026 · Reconciliere comenzi și nomenclator fiscal

Corecții pentru identitatea Oblio a Atelierului, livrările eMAG, recuperarea AWB-urilor SAMEDAY asociate târziu și evidențierea diferențelor de ramburs. [Handoff](handoff/2026-12-22-order-fiscal-reconciliation.md). Starea de publicare se consemnează după verificări.

## 22 decembrie 2026 · Recuperare sitemap GSC, publicată

[PR #217](https://github.com/AvyronTech/cutiutamagica/pull/217), merge `076269a`, Worker `c03a9419-db89-4cef-bfbf-063e61b9a35c` la 100%, D1 160 pe Free. 1.103 teste și CI PR/merge trecute, index XML static cu 84 URL-uri neschimbate în trei componente, 42 snapshoturi încălzite, 20 probe HTTP 200. Ambele GSC confirmă indexul versionat nou și componentele Succes; URL exact test Google live cu preluare reușită, vechiul rând GSC încă așteaptă recalcularea. Bing 84 URL-uri, zero erori/avertismente, Processing. [Diagnostic și dovada publicării](qa/2026-12-22-gsc-sitemap-recovery.md).

## 22 decembrie 2026 · Optimizare CPU Workers Free, publicată

[PR #215](https://github.com/AvyronTech/cutiutamagica/pull/215), runtime `c614960`, Worker `7f044220-8f50-4866-bdad-685fe2ca7fa3` la 100%, D1 160. Plan Free păstrat. 1.102 teste și CI final au trecut, 43 snapshoturi publice încălzite, 30 probe HTTP browser 200. Reîncărcările principalelor pagini au raportat 1–2 ms CPU; rutele reci/private rămân susceptibile la limita Free. [Raport tehnic](qa/2026-12-22-workers-free-cpu-optimization.md) și [verificarea producției](qa/2026-12-22-workers-free-cpu-production-release.md).

## 22 decembrie 2026 · Publicarea cumulativă storefront și cont

PR [#213](https://github.com/AvyronTech/cutiutamagica/pull/213), merge `abd8bf4`, Worker `2796093d-8ce0-43d0-9a5c-4e1410697fb9` 100%, schema D1 159. Loturile de produs, monedă și cont sunt integrate, inclusiv informarea de confidențialitate. Confirmarea explicită a administratorului a permis înregistrarea celor 24 de componente Extra Magie (două per tip și model), cu audit și păstrarea stocului produselor complete. CI final 1095/1095, audit live 84 URL-uri fără probleme obligatorii, sitemap versionat preluat în ambele proprietăți GSC. Testele, stările providerilor și răspunsurile 1102 ale planului Workers Free sunt documentate în [receipt](qa/2026-12-22-product-account-production-release.md). Această intrare actualizează starea publicării pentru loturile integrate menționate mai jos.

## 21 decembrie 2026 · Catalog și SEO/GEO/AEO tehnic (patch local)

Ramura `codex/catalog-seo-integrity-20261221` pornește din `83aef78`. Corectează oferta publică epuizată, sincronizarea Merchant, reviziile D1, pagina Melodii RO/EN, regulile canonice și FAQ-ul de livrare. Migrare 0152 pregătită doar în staging. [Handoff și dovezi](handoff/2026-12-21-catalog-seo-integrity.md). Publicarea este în așteptarea aprobării.

## 21 decembrie 2026 · Capitolele 04 și 05, publicate

PR [#206](https://github.com/AvyronTech/cutiutamagica/pull/206), runtime `af8424bb057a499bdda6a6aabf5fefca65bd41e0`, Worker `4c6347ff-adc2-4f3a-948d-109dc711a22f` la 100%, deployment la 17:09:10 UTC. D1 151, zero migrații restante și zero încălcări FK; comenzile, liniile și stocul păstrate. Capitolul 04 are Stăpânul Inelelor, Noapte înstelată și Balerina, iar 05 are Vot Magic cu Zodia Leu, Pirații Caraibilor și La mulți ani. Secțiunea admin dedicată și logica de vot/reset sunt verificate. Imagini responsive, optimizări de efecte, 1043/1043 teste și CI PR trecute. Audit live pe 85 URL-uri, zero probleme obligatorii. [Raportul tehnic, PageSpeed și capturile de producție](qa/2026-12-21-landing-vote-performance-release.md), [handoff Vot Magic](handoff/2026-12-21-magic-vote.md).

## 21 decembrie 2026 · Corporate și Magic Digital Experiences, publicate

PR [#204](https://github.com/AvyronTech/cutiutamagica/pull/204), runtime `1f1c6c81d583d702644c0c645689357456c9232b`, Worker `b5fd2231-b7be-4068-bd9b-e2abb30e3653` la 100%, deployment la 13:08:39 UTC. Schema D1 150, migrările 0149 și 0150 aplicate, zero migrări restante și zero încălcări FK. Backup privat înainte de migrare, repetiție pe copie cu 16 comenzi, 19 linii și 11 rânduri de stoc păstrate. Serviciul A6 este activ la 4500 bani.

CI pe PR și pe merge a trecut. 141 fișiere, 1041 teste; typecheck, lint, build/dry-run, zero constatări la security check și zero vulnerabilități npm. Audit SEO live pe 85 URL-uri, 121 imagini, 8 produse și 6 produse în feed, zero probleme obligatorii și zero pagini orfane. Toate cele opt URL-uri noi sunt canonice și HTTP 200. Cache-ul efemer al sitemapului a fost regenerat selectiv; IndexNow a acceptat cele opt URL-uri (200). Aceste probe confirmă eligibilitatea și notificarea, nu indexarea efectivă de către Google.

Chromium live confirmă navigarea din header/footer, Arhiva după Despre, felicitarea 45 lei și persistența în coș. WebKit mobil EN la 390 px confirmă cele patru pagini, fără overflow, erori ori solicitări script eșuate după încărcare completă. Generatorul EN verificat cu o căutare fără rezultat. Nu s-a plasat o comandă și nu s-a inițiat o plată reală în QA. Catalogul, sesiunile comerciale, autentificarea, pipeline-ul și fluxurile existente rămân pe Cloudflare.

## Handoff 2026-12-21 — Magic Digital Experiences (publicat)

Lotul local `codex/magic-digital-experiences-20261221` continuă Corporate, reunește biblioteca și generatorul de mesaje și integrează asistentul, felicitările A6 la 45 lei, coșul și fișa de comandă. Migrarea aditivă 0150. [Detalii și verificări](handoff/2026-12-21-magic-digital-experiences.md). Publicarea este confirmată prin PR #204 și dovezile de mai sus.

## Handoff 2026-12-21 — Cadouri Corporate (publicat)

Lotul local `codex/corporate-gifts-20261221` adaugă pagina Corporate RO/EN, configuratorul pentru echipe, oferta comercială la 149 lei, proiectele administrative și conversia în comenzile existente. Migrarea aditivă 0149. [Detalii și verificări](handoff/2026-12-21-corporate-gifts.md). Publicarea este confirmată prin PR #204 și dovezile de mai sus.

## Handoff 2026-12-21 — calendar API direct și redacția Jurnalului

Vezi [integrarea nativă și fluxul editorial](integrations/NATIVE_SOCIAL_EDITORIAL.md). Migrarea aditivă 0148. Calendar comun, publicații API după aprobarea exactă, stări verificabile și Jurnal RO/EN din admin. Contul developer Meta a fost verificat; crearea aplicației așteaptă reautentificarea în Opera. Catalogul oficial Meta are șase produse eligibile și feed orar.

# Handoff pentru agenții care lucrează la Cutiuța Magică

## 21 decembrie 2026 · Rafinarea cumulativă și previzualizările de distribuire

Lotul `codex/lovable-refinement-20261220` include Jurnalul bilingv și articolele, Cadou de departe, Arhiva colecțiilor, Can’t Help Falling in Love, asamblarea universală, navigarea contextuală, monitorizarea paginilor în admin și contul clientului. Migrări aditive 0144–0147. Vezi [raportul de pregătire și verificări](qa/2026-12-21-cumulative-release-readiness.md). Corporate și Magic Digital Experiences au fost publicate ulterior prin PR #204.

Previzualizările Open Graph ale produselor folosesc decupaje JPEG 1200×630 derivate din imaginile primare certificate, păstrând sursa actuală când administratorul înlocuiește fotografia. Configuratorul are imagine proprie, fără text încorporat, cu ambele modele 3D; Jurnalul are câte o imagine distinctă pentru fiecare articol și metadate autoreferențiale RO/EN. Auditul SEO verifică fișierul JPEG efectiv, dimensiunile, unicitatea și concordanța metadatelor. Pentru schimbări viitoare la fotografia primară, actualizează și decupajul social corespunzător.


## 21 decembrie 2026 · Starea celor trei drafturi Lovable (nesincronizate în GitHub)

- Drafturi: Magic Digital Experiences (`thr_gqe231irextm`, vârf `cbe4ae0`, bază `4b635e7`), Pagini editoriale premium (`thr_x0wn5ax6icfn`, vârf `9003c5f`, bază `c41640c`), Jurnalul Cutiuței (`thr_9lrdo6oeliyf`, vârf `a9699f6`, bază `d4be5dc`). Nimic nu este unit în `codex/cutiuta-cloudflare-final`.
- GitHub (`AvyronTech/cutiutamagica`, depozit public) nu conține codul lor: `thr_gqe231irextm` este la `b621e4e` (cu 5 commituri în urmă), `thr_9lrdo6oeliyf` indică `main` (`1c82e6e`), `thr_x0wn5ax6icfn` lipsește; nu există pull requesturi deschise. Proprietarul cere drafturi private, deci nu le publica în depozitul public fără aprobare.
- Predare: arhivă completă și patch `git format-patch` (aplicabil cu `git am` pe baza indicată) pentru fiecare draft, în Fișierele proiectului Lovable, colecția „Export drafturi pentru Codex — 21 decembrie”.
- Verificat din arhive, în modul de dezvoltare cu legături locale: toate cele 29 de adrese RO/EN răspund 200 și afișează titlul la 402×725 și 1280×1800, fără erori JavaScript. Instrumentele Magic sunt închise când `APP_ENV` nu este `local`, iar `/evaluare-pagini-editoriale` există doar în `vite serve`; într-o versiune compilată aceste adrese răspund 404 prin proiectare. Previzualizările găzduite Lovable nu au putut fi verificate (cer autentificare).

## 20 decembrie 2026 · SAMEDAY oficial și eticheta melodiei Pisicuță și Lună

`codex/order-status-kitten-melody` pornește din `3fed262` și păstrează schimbările Lovable ulterioare PR #197. Răspunsul SAMEDAY din 18 decembrie oferă API live și înlocuiește vechiul endpoint cu `/api/client/status-sync`. Adaptorul folosește acum cursorul comun, loturi limitate și evenimentele expedierilor existente, fără AWB-uri sau comenzi noi. Confirmarea livrării rămâne distinctă de ramburs. Migrarea 143 schimbă eticheta curentă a melodiei Pisicuță și Lună în You Are My Sunshine, fără schimbarea audio, titlului fără melodie ori comenzilor istorice. [Detalii și operare](qa/2026-12-20-sameday-status-kitten.md). Receipt-ul final stabilește exact publicarea și verificările; nu confunda proba API locală cu Workerul live.


## 19 decembrie 2026 · Adresa restaurată de previzualizare

Editorul indica `/index`, iar acea adresă răspundea cu 404; magazinul răspundea cu 200 la `/`. Intrarea izolată `src/preview/server.ts` redirecționează acum `/index` și `/index/` la `/`, păstrând parametrii. Schimbarea nu se aplică Workerului de producție și nu modifică D1, R2, KV, API-uri comerciale sau autentificarea. Lovable Cloud și AI rămân dezactivate.

Cele patru teste din `src/preview/server.test.ts` trec. Chromium la 1280×1800 și 402×725 confirmă redirecționarea, dispariția animației introductive și navigarea în catalog, fără erori JS. Capturi: `/tmp/browser/preview-restored/home-1280.png`, `home-402.png`, `catalog-1280.png`, `catalog-402.png`. Verificarea automată raportează build OK. Verificările complete au trecut: 942 teste în 130 fișiere, lint fără erori (avertismentul existent Fast Refresh), compilare de producție și simulare Cloudflare încheiată explicit cu `--dry-run: exiting now`. Instrumentul pentru tabul utilizatorului nu avea niciun viewer conectat; afișarea în acel tab nu poate fi confirmată, iar accesul extern anonim la hostul de preview răspunde cu 401. Nu s-a publicat nimic.

## 18 decembrie 2026 · Previzualizare locală izolată

Vite serve selectează `src/preview/server.ts` și adaptorul Node `runtime.ts`; toate importurile SSR `cloudflare:workers` folosesc aceleași bindings locale. Configurația `scripts/preview/wrangler.jsonc` nu are cont, domenii, AI, e-mail, cozi ori legături remote. Inițializarea aplică migrările existente numai în `/tmp/cutiuta-magica-editor-state` și încarcă cele cinci fișiere de catalog existente, fără comenzi, conturi reale sau secrete. Datele de aici nu sunt o replică a producției și pot fi reinițializate când sandboxul este recreat. Metricile sunt locale și nu trimit nimic.

`vite build` păstrează intrarea originală `src/server.ts` și configurația Cloudflare originală. Nicio migrare existentă nu este modificată, nicio migrare nouă nu este adăugată și nimic nu este publicat. Administrarea păstrează autentificarea existentă; conturile reale nu sunt copiate. Lovable Cloud și Lovable AI rămân dezactivate. Verificările finale și capturile sunt consemnate la încheierea rundei.

Verificări: build automat OK; 940 teste în 130 fișiere trecute; lint fără erori (avertismentul existent CarrierMark); `npm run cf:deploy:dry` trecut și bindings de producție validate. Pachetul server nu conține markerul sau calea adaptorului local. Chromium la 1280×1800 și 402×725 confirmă pagina principală, navigarea în catalog, adăugarea produsului în coș, ecranul de autentificare și redirecționarea administrării neautentificate. Fără erori JS și fără cereri Lovable Cloud/AI. Capturi: `/tmp/browser/editor-preview/home-1280.png`, `home-402.png`, `catalog-1280.png`, `catalog-402.png`, `cart-1280.png`, `cart-402.png`, `auth-1280.png`, `auth-402.png`. Nu sunt testate autentificări, plăți sau integrări reale; pentru dashboardul privat este necesar un cont local autorizat, nu un bypass. Codul nou este numai configurația Vite, `scripts/preview/wrangler.jsonc`, `src/preview/*` și documentația de predare. Nicio configurare externă este necesară pentru magazinul public local.

## 18 decembrie 2026 · Repararea verificărilor cu fișierele Lovable păstrate

Proprietarul a ales păstrarea fișierelor Lovable nefolosite de magazin și repararea verificărilor. `package-lock.json` este sincronizat prin npm cu `package.json`; `bun.lock` este actualizat prin Bun. Instrumentul nefolosit `drizzle-kit` este eliminat pentru a nu introduce dependența vulnerabilă esbuild; `drizzle.config.ts` rămâne un obiect de configurare inactiv, fără importul instrumentului eliminat. Nicio migrare nu este executată. D1, R2, KV, API-urile comerciale și sesiunile Cloudflare nu sunt modificate.

Doar regula de formatare Prettier este exceptată pentru fișierele generate `src/integrations/supabase/*` și `.lovable/vite.config.ts`; celelalte reguli de lint rămân active. Fișierele generate sunt păstrate fără rescriere manuală, inclusiv tipurile bazei. Nu se activează Lovable Cloud sau Lovable AI. Această rundă nu repară lipsa bindings Cloudflare din previzualizarea Lovable și nu publică magazinul.

Verificări confirmate: `npm ci --ignore-scripts` într-o copie curată izolată în `/tmp/cutiuta-clean-ci` (472 pachete), `npm ci --dry-run --ignore-scripts`, audit npm cu zero vulnerabilități, scanarea dependențelor de producție cu zero vulnerabilități, `security:check` cu zero constatări și lint cu zero erori (avertismentul existent CarrierMark rămâne). Verificarea automată raportează `build OK`. `npm test -- --maxWorkers=2` a trecut toate cele 938 de teste din 129 de fișiere. `npm run build` și `npm run cf:deploy:dry` au trecut; verificatorul confirmă bindings de producție D1/R2/KV și lipsa manifestului administrativ public. Avertismentul Vite privind dimensiunea unor chunkuri rămâne, fără blocarea compilării. Simularea se încheie explicit cu `--dry-run: exiting now`, fără publicare, migrare sau operații comerciale live. Nu este confirmată încă o rulare nouă pe GitHub. Nu au fost retestate conturi sau plăți reale, iar previzualizarea completă rămâne dependentă de bindings Cloudflare.

## 18 decembrie 2026 · Lovable Cloud oprit și conexiuni separate

Proprietarul a cerut explicit ca Lovable Cloud și Lovable AI să rămână dezactivate. Lovable Cloud a fost oprit prin controlul platformei, fără ștergerea datelor. Nu au fost efectuate apeluri Lovable AI, migrări, replicări sau modificări Cloudflare. Controlul preventiv „Never allow” pentru activările viitoare și AI Gateway trebuie ales de proprietar în interfața Lovable; oprirea bazei nu schimbă aceste preferințe.

Corecția elimină `attachSupabaseAuth` din `src/start.ts`, păstrând CSRF și tratarea erorilor. Niciun flux comercial găsit nu folosește `requireSupabaseAuth`; conturile magazinului rămân gestionate de Cloudflare. Fișierele generate ale platformei rămân intacte și neimportate de magazin. Verificarea de citire, făcută înainte de oprire, a confirmat existența unor tabele în Lovable Cloud, nu sincronizarea lor cu D1.

Previzualizarea Lovable invocă `src/server.ts` fără argumentul Worker `env`; răspunsul anterior expunea o eroare `TypeError`. Corecția răspunde cu 503, fără cache și fără indexare, folosind pagina de eroare existentă pentru navigări și JSON pentru API. Nu furnizează date sintetice, nu ocolește autentificarea și nu înlocuiește D1. Afișarea magazinului complet în editor rămâne dependentă de un mediu cu bindings Cloudflare disponibile.

Fișiere: `src/start.ts`, `src/start.test.ts`, `src/server.ts`, `src/server/dispatch.test.ts`, `AGENTS.md`, `roadmap.md`, această notă și excluderea cache-ului platformei din `eslint.config.js`. Fără migrare și fără publicare. Verificarea automată raportează `build OK`; 17 teste țintite trecute; revizie independentă fără constatări. Chromium la 1280×1800 și 402×725 confirmă 503 fără informații interne, fără apeluri Lovable Cloud/AI și fără depășire orizontală. Capturi: `/tmp/browser/cloudflare-boundary/preview-1280.png` și `preview-402.png`. Nu au fost testate conturi reale, checkouturi reale sau publicarea Cloudflare. Verificările generale sunt consemnate separat la finalul rundei.

## 18 decembrie 2026 · Sincronizare Lovable pe ramura de referință

Lovable lucrează direct pe `codex/cutiuta-cloudflare-final`, iar salvările lui ajung automat pe această ramură prin sincronizarea Git, fără PR. După PR #197 au intrat numai salvări tehnice, fără schimbări de runtime, migrații, cost sau publicare: fișierele generate de platformă pentru Lovable Cloud (`src/integrations/supabase/*`, `drizzle/`, `drizzle.config.ts`, `supabase/config.toml`, o linie în `src/start.ts`, dependențe în `package.json`) și `bun.lock`. Magazinul nu le folosește; sursa datelor rămâne D1. `package-lock.json` rămâne lockfile-ul de referință. Ceilalți agenți rulează `git pull` pe ramura de referință înainte de a porni o ramură scurtă. Publicarea rămâne numai prin fluxul Cloudflare; nu se publică din Lovable.

## 18 decembrie 2026 · Emitere automată numai după livrare confirmată

`codex/delivered-only-invoicing`, din `a65da64`, aliniază emiterea automată cu primirea confirmată de transportator. Captura cardului și importul marketplace nu mai sunt suficiente. `invoice-eligibility.ts` este reutilizat în selecție, coadă, operația fiscală și e-mailurile obișnuite/cadou. Incidentele, retururile active și anulările blochează automatizarea; dovezile tuturor coletelor sunt obligatorii. Emiterea manuală, seria CM, controalele financiare, idempotency, PDF și SPV se păstrează. Fără migrare, cost, DNS sau schimbare vizuală publică. Auditul D1 read-only: 15 comenzi, zero eligibile pentru emitere nouă și zero joburi fiscale. Publicarea este autorizată explicit. [Reguli, verificări și limite](qa/2026-12-18-delivered-only-invoicing.md); receipt-ul PR stabilește revizia live și rezultatul final.


## 18 decembrie 2026 · Costuri SmartShip confirmate și intervale financiare

PR #195 este integrat la `128d12a`; publicarea acestei runde include corecția din `codex/shipping-expense-period`. Cheltuielile confirmate se filtrează după data documentului/debitului, inclusiv pentru AWB-uri mai vechi; estimările rămân după data AWB. Testul verifică debitul și corecția unui retur recent pentru un AWB vechi, fără dublare. Desfășurătorul SmartShip a confirmat și registrul existent a salvat trei costuri: 25,92 RON dus, 20,74 RON retur, 23,98 RON livrare. Cu abonamentul SAMEDAY, costul confirmat este 150,59 RON în 30 zile și 124,67 RON în ultimele 7 zile la momentul verificării. Anularea nu a eliminat cheltuiala de 46,66 RON a coletului refuzat. Nu s-au modificat facturi, încasări, AWB-uri sau tarife comerciale. [Probe și limite](qa/2026-12-18-operations-shipping-reconciliation.md). Receipt-ul PR stabilește revizia publicată și rezultatul final CI.

## 18 decembrie 2026 · Reconcilierea canalelor și a transportului

[Audit, implementare și limite](qa/2026-12-18-operations-shipping-reconciliation.md). Au fost confirmate 15 comenzi, 13 neanulate în istoric și 11 în 30 zile. Dashboardul omitea Trendyol prin trunchiere alfabetică, iar sumarul vechi includea numai SmartShip. Ramura `codex/operations-shipping-reconciliation`, din `835d986`, unifică vizibilitatea canalelor și cohorta AWB, adaugă mini-sumare în Prezentare generală/Financiar și expune costul/sursa fiecărui transport. Anulările sunt excluse din vânzări, costurile lor se păstrează; sumele necunoscute nu devin zero. Registrul și schema 142 existente sunt reutilizate, fără migrare sau cost nou.

Un AWB eMAG existent a fost verificat în portal și asociat auditat la comanda corectă, fără AWB nou sau schimbare financiară. SAMEDAY nu are încă acces API oficial C2C confirmat; interfața arată limita. Publicarea este autorizată explicit în conversație; revizia și versiunea activă se confirmă în receipt-ul PR după verificări. QA local folosește numai date sintetice și capturi desktop/mobil în `/tmp/cm-ops-qa-screens`.

## 18 decembrie 2026 · Activarea colectorului eMAG pe Mac

Publicarea și programarea au fost aprobate explicit. PR #193 este integrat și publicat (commit `29f1814`, Worker `d7648b0d-cd5b-46f0-aec7-5e9dd62d3a96`), fără migrare. Colectorul folosește cheia dedicată din Keychain și LaunchAgent la 900 secunde, instalat persistent în Application Support. Prima execuție macOS a încheiat cu exit code 0, iar lotul real semnat a confirmat importul fără dubluri. Nu emite facturi, AWB-uri sau e-mailuri. Necesită Mac pornit, sesiune conectată, Internet și IP autorizat.

Preflightul a identificat contractul real grupat al anexelor eMAG și filtrul efectiv `order_mkt_id`, diferit de exemplul documentației publice. Ramura `codex/emag-attachment-contract` reutilizează un normalizator comun în Worker, colector și import asistat; documentele altor comenzi nu sunt asociate, iar formatele ambigue sunt respinse. 70 teste țintite trecute; publicarea finală a corecției și CI se confirmă în receipt-ul PR. [Operare, oprire, limite și probe](integrations/2026-12-17-emag-order-sync.md).

## 17 decembrie 2026 · API eMAG și reconcilierea voucherelor

[Conectare, import și colector](integrations/2026-12-17-emag-order-sync.md). IP-ul unic de diagnostic a fost autorizat explicit, iar API-ul oficial a confirmat accesul. Două comenzi sunt importate în D1 și vizibile în dashboard, la 86,48 RON (voucher vânzător de 9,61 RON) și 141,99 RON. Fiecare ID extern are o singură comandă; istoricul finalizat rămâne la reconciliere fără consum retroactiv de stoc sau emitere fiscală.

Ramura locală `codex/emag-sync-20261217` corectează campaniile goale, alocarea voucherelor, totalul fiscal și păstrarea lockerelor. Colectorul outbound-only pregătit folosește o cheie HMAC dedicată doar importului, controale de cont, expirare, deduplicare și registrul existent `sync_jobs`; fără migrare sau cost nou. Acesta nu emite facturi ori AWB-uri și nu înlocuiește verificarea fiscală live. Aceasta era starea pregătirii inițiale; activarea ulterioară este consemnată mai sus. Varianta gratuită locală necesită calculator pornit și Internet; IP-ul de diagnostic nu este declarat static. Contul Hostico verificat nu are un serviciu activ de găzduire. Publicarea și programarea locală au fost aprobate explicit la 18 decembrie. Starea finală, versiunea Worker și probele de activare se verifică în receipt-ul [PR #193](https://github.com/AvyronTech/cutiutamagica/pull/193).


## 17 decembrie 2026 · GSC și politicile comerciale

[Auditul GSC și Merchant Center](qa/2026-12-17-gsc-commerce-health.md) consemnează verificările directe în ambele proprietăți: 51 indexate, toate cele cinci intrări de sitemap la Succes, 14 elemente comerciale valide și 0 nevalide. Nu se retrimite sitemapul. `/en` și `/en/delivery` sunt încă în reevaluarea Google; testul live `/en` este indexabil, în engleză și cu canonical propriu. URL-urile private, căutările și adresele inexistente rămân excluse justificat.

Ofertele produselor trimit la serviciile globale existente prin `shippingDetails.hasShippingService.@id`, conform formei actuale documentate de Google. Se păstrează politica locker 11,99 RON, gratuitatea de la 300 RON și separarea tarifelor variabile de curier. Auditul live validează rezolvarea acestor referințe. Fără migrare, cost, DNS sau modificare de design public. Release-ul din `codex/gsc-commerce-health-20261217` include și cele două commituri pregătite anterior pentru sumele din fișa comenzii și Calculator Brut. Administratorul a autorizat push și deploy; publicarea este condiționată de verificările locale și CI. Starea finală a publicării se verifică în PR și în Worker, nu se deduce din această notă de pregătire.

Modelele viitoare fără ofertă comercială sunt descrise prin `WebPage`, nu printr-un `Product` incomplet. SEO Health Monitor și auditul live validează distincția și păstrează indexabilitatea, canonical și identificatorul modelului.


## 17 decembrie 2026 · Evidența costurilor de transport

Ramura `codex/shipping-cost-ledger-20261217` extinde secțiunea Livrare cu un registru bazat pe `financial_entries` și arhiva `business_documents`. Fiecare cost confirmat se asociază unui AWB sau se păstrează ca valoare comună (abonament/document nealocat). Suma introdusă este totalul în RON, inclusiv TVA, justificat prin referința furnizorului, poziția din document și, dacă există, fișierul arhivat. Originea, destinația, serviciul și furnizorul sunt editabile. Zero este un cost confirmat explicit; lipsa unei sume se afișează ca informație de completat. Tariful comercial al comenzii rămâne distinct de cheltuiala furnizorului.

Migrarea append-only `0142_shipping_cost_evidence.sql` adaugă indexul unic furnizor/document/poziție și indexul pe expediere. Salvarea este auditată, protejată prin permisiunile `orders.write` și `operations.read`, verificarea originii, versiune și cheie idempotentă. Corecțiile folosesc debit/credit și jurnalul existent. Costurile incidentelor de livrare sunt reutilizate; etapa existentă nu se reînregistrează în al doilea formular. Statisticile de curierat folosesc totalul confirmat din registru, cu suma comunicată la emitere ca alternativă atunci când nu există evidență financiară. Costurile comune apar în totalul registrului și se țin separat de sumele pe AWB. Afișarea listează ultimele 100 expedieri și 300 poziții; totalurile se calculează peste toate înregistrările.

În portalul SAMEDAY a fost observată factura din 15 decembrie de 79,95 RON, marcată achitată. PDF-ul oficial a fost descărcat și confirmă un abonament (66,07 RON plus TVA 13,88 RON). Se înregistrează ca sumă comună, cu documentul privat, până la o alocare justificată pe expedieri. Defalcarea pe expedieri și tratamentul Easy Start necesită anexa; valorile afișate în lista AWB nu sunt importate automat ca cheltuieli confirmate. Niciun cost de client și niciun document fiscal de vânzare nu este rescris prin acest registru.

Înainte de publicare se aplică migrarea 142, apoi Workerul. Rollbackul Workerului poate păstra indexurile aditive. Nu sunt necesare servicii externe noi. Administratorul a aprobat push, PR, merge și deploy după verificări. Testele folosesc exclusiv comenzi și documente sintetice locale. Probele locale au verificat în Chromium desktop și WebKit iPhone salvarea și corectarea costului, totalul actualizat, accesul administrativ și intrarea în catalog/coș/checkout. Capturile sunt în `/tmp/cm-shipping-cost-qa-screens`. TypeScript, lint, build și simularea de deploy au trecut; lint păstrează avertismentul existent din CarrierMark. Cele două teste dedicate verifică idempotenta, documentele duplicate, corecțiile, costul zero, costurile comune și sincronizarea totalurilor. Rularea completă este verificată suplimentar în CI înainte de merge.

## 17 decembrie 2026 · Sincronizare directă SAMEDAY Easyway

- Integrarea de citire folosește API-ul oficial SAMEDAY (SDK public: `SamedayGetAwbStatusHistoryRequest`) pentru AWB-uri deja asociate, cu secret Worker opțional `SAMEDAY_API_CREDENTIALS` (JSON `username` și `password`). În lipsa secretului, nu sunt programate cereri SAMEDAY; butonul din comandă indică lipsa accesului. Nu folosi credențialele portalului fără confirmarea furnizorului că sunt destinate API-ului. Nu extrage cookie-uri din eAWB.
- Statusurile confirmate sunt reconciliate prin același flux tranzacțional al expedierilor, cu jurnal separat pentru SAMEDAY, deduplicare, notificare de refuz/neridicare, verificarea rambursului declarat și inițierea facturării la livrare. Notificările de preluare și recenzie folosesc evenimentele confirmate și coada existentă. Tariful comercial Easybox este cel configurat în politica magazinului (11,99 RON, gratuit de la 300 RON); SmartShip furnizează separat directorul de lockere și cotațiile de curier. Costul efectiv pentru comerciant se reconciliază din documentele SAMEDAY, inclusiv Easy Start.
- `cashOnDelivery` din răspunsul documentat este valoarea declarată pe AWB. Plata serviciului de transport, livrarea și viramentul sunt evenimente distincte. Confirmarea încasării continuă prin acțiunea administrativă existentă, cu suma verificată; nu se deduce automat din status. Descoperirea automată a AWB-urilor create în aplicație și încasarea automată necesită accesul oficial la referințe și dovezi financiare. Tichetul de acces a fost înregistrat la SAMEDAY; nu există încă credențiale confirmate pentru contul C2C. Datele de clienți și tichetele individuale se consultă în fișele private ale comenzilor.
- Fără migrare D1. Testele folosesc răspunsuri API sintetice și comenzi locale; integrarea trebuie verificată cu un AWB real de îndată ce accesul de citire este acordat.

## 17 decembrie 2026 · Avize de însoțire și transmiterea facturilor la livrare

[Fluxul și limitele de operare](qa/2026-12-17-dispatch-notices.md). Schema 141 adaugă registrul unic CMAV. Emiterea folosește AWB-ul înregistrat, cu excluderea comenzilor facturate și a istoricului. Factura fiscală utilizează avizul existent, iar comunicarea către client este declanșată numai după confirmarea livrării.

## 17 decembrie 2026 · SEO tehnic avansat

Raportul, referința de performanță, implementarea și pașii de publicare sunt în [Audit SEO tehnic avansat](qa/2026-12-17-advanced-technical-seo.md). Ramură locală `codex/advanced-technical-seo-20261217`, pornită din `0551a73`. Migrarea aditivă 0139 introduce reviziile comerciale ale cache-ului și SEO Health Monitor în secțiunea `/admin/seo`. Verificările utilizează coada existentă, ținte din sitemap/catalog, maximum 8 pe lot, retenție brută de 30 zile. Starea indexării externe este disponibilă numai din rapoartele autorizate. Se păstrează URL-urile canonice și UI-ul public existent; aplicarea migrației și publicarea necesită cerere explicită.

## 17 decembrie 2026 · GA4 și conectarea instrumentelor Google

- Asocierea domeniului Search Console cu fluxul web GA4 și contul Merchant Center este confirmată. Merchant Center are proprietatea GA4 existentă ca sursă activă de conversii. Pentru 17 noiembrie–14 decembrie, raportul pe pagini GSC și raportul de trafic organic din GA4 coincid la 57 clicuri și 822 afișări. Merchant Center avea 69 de clicuri și zero achiziții atribuite în același interval. Validările GSC pentru `/en` și cele 12 URL-uri EN rămân în curs; ultima inspecție `/en` arăta crawlul vechi, cu homepage-ul RO ales de Google.
- Checkoutul livrează în răspunsul confirmat liniile comerciale publice pentru `purchase`, cu SKU-ul din feed, numele, cantitatea și prețul calculat de server după reduceri. Serviciile păstrează codurile existente. Fracțiunile de ban sunt alocate exact, iar transportul rămâne separat. La recuperarea unei plăți vechi se citesc liniile persistate ale comenzii autentificate prin mecanismul existent. Nu sunt necesare migrații. Datele despre client, fotografiile și ID-urile private ale personalizărilor sunt excluse din eveniment. Datele istorice trimise deja către GA4 nu sunt rescrise.
- Evenimentele `view_item`, `add_to_cart`, `view_cart` și `begin_checkout` folosesc aceiași identificatori de catalog pentru produsele comerciale. Valorile acestor evenimente de explorare reflectă produsele selectate; evenimentul final include și serviciile facturate. Ruta `/cos` este eligibilă pentru GA4 conform consimțământului existent. Testele folosesc comenzi locale sintetice; confirmarea conversiilor reale în Merchant Center necesită procesarea unor achiziții viitoare eligibile. Sitemapurile, canonical și indexarea tehnică nu sunt schimbate în acest lot.

## 17 decembrie 2026 · Recenzii și comandă directă din atelier

- Cardurile de colecție și de catalog afișează media și numărul recenziilor publicate, prin o singură interogare grupată per pagină. Stelele fracționare reflectă media reală. Mesajul despre aprobarea recenziilor a fost eliminat din caruselul de pe fișele produselor. Titlurile și descrierile cardurilor de colecție sunt centrate și traducerile EN sunt sincronizate.
- Configuratorul afișează subtotalul și tarifele de transport orientative separat. Acțiunile Livrare și Plată utilizează checkoutul existent într-un dialog accesibil, cu date păstrate la redeschidere pentru aceeași configurație. Prețurile, disponibilitatea, cotația de transport, idempotency key și redirecționarea către procesator sunt validate prin fluxul comercial existent. Confirmarea personalizării continuă să necesite contul proprietarului.
- Codul este la d38a95c, fără migrații. TypeScript, lint, build și simularea de deploy au trecut. Rularea generală Vitest a avut 862/865 teste trecute, trei expirări ale limitei de timp; toate cele trei au trecut la reluare izolată. Cele 153 de teste de recenzii și checkout au trecut separat. Probele locale în Chromium desktop, Chromium Android și WebKit iPhone au verificat cardurile, dialogul, păstrarea câmpurilor și redirecționarea către o destinație de plată simulată. Capturile cu date sintetice sunt în /tmp/cutiuta-storefront-review-checkout-qa/.
- Sitemapul public păstrează formatul actual și documentele de descoperire existente. Jurnalul Cloudflare din 16 decembrie confirmă HTTP 200 pentru Googlebot și Google-InspectionTool pe sitemap.xml. Indexul static testat în noiembrie avea aceeași eroare generică în GSC, deci nu se reintroduce fără o cauză verificată. Lista text și sitemapurile componente sunt acceptate de Google. Nu se retrimite sitemapul la cererea administratorului. Starea de procesare GSC se verifică separat de răspunsul HTTP și publicare.

## 16 decembrie 2026 · PageSpeed, Bing și Search Console

Raportul cu auditul public, acțiunile din Google și Bing, optimizările Workerului și probele locale este în [Performanță și indexare](qa/2026-12-16-performance-search.md). Ramura pornește din `b3c4681` și folosește previzualizarea locală `http://127.0.0.1:8171/`. Nu există migrare D1.

## 16 decembrie 2026 · Soldul Magic Stars și folosirea steluțelor în coș

`magic-rewards.ts` identifică o comandă livrată mai întâi prin contul de client asociat, cu e-mailul comenzii ca alternativă pentru comenzile fără proprietar de cont. Reconcilierea la deschiderea contului sau a coșului acordă o singură dată creditele eligibile care lipsesc. Atribuirea slotului pentru activități este atomică. Comenzile anulate, refuzate, rambursate ori cu retur activ sunt excluse de la creditare. Istoricul existent nu se rescrie.

În `/cos`, clientul autentificat vede soldul, pragul configurat și opțiunea de aplicare. Se folosește un beneficiu activ din cont sau se convertește un prag din sold, conform configurării existente. Actualizarea totalului, cotația de livrare și comanda folosesc validarea server-side pentru contul proprietar. Reducerea se aplică produselor. Scoaterea beneficiului din coș îl păstrează în cont pentru reutilizare. Sincronizarea cu checkoutul folosește sesiunea privată existentă.

Migrarea D1 aditivă `0136_magic_stars_checkout.sql` previne rezervarea simultană a aceluiași beneficiu și reactivează beneficiul când checkoutul eliberează codul. Aplică migrarea înaintea publicării Workerului. La rollbackul Workerului, lasă migrarea aditivă aplicată. Nu este necesară configurare externă. Capturile cu conturi sintetice sunt în `.local-artifacts/magic-stars-cart-balance/`.

Au trecut 832 de teste în rularea completă, urmate de 10 probe țintite pentru revizia finală. Suitele verifică livrările asociate contului cu alt e-mail de contact, activitățile concurente, conversia repetată, asocierea beneficiului cu contul și totalul comenzii. Probele de browser pe desktop în română și iPhone WebKit în engleză verifică aplicarea, restaurarea la checkout, eliminarea și refolosirea beneficiului. Testele folosesc D1 local și conturi sintetice. Typecheck, lint, buildul și simularea Cloudflare au trecut. Lintul raportează avertismentul existent din `src/admin/CarrierMark.tsx`.

## 16 decembrie 2026 · Navigarea Înapoi și revenirea la hero

Ramura `codex/storefront-back-and-hero` pornește din `4c9f9b6`. Rutele publice de conținut și comerț folosesc `PreviousPageLink` sub bara de sus. Contul și configuratorul folosesc același control, iar autentificarea clientului și checkoutul mobil îl integrează în navigarea proprie. Controlul revine la URL-ul anterior din magazin, inclusiv după navigarea printr-un link care încarcă documentul complet. La intrare directă, produsul, coșul și configuratorul trimit la catalog, checkoutul la coș, un ghid tematic la lista de idei, iar celelalte pagini la homepage.

`StorefrontHomeLink` folosește ruta canonică a homepage-ului pentru limba curentă și revine la hero inclusiv din josul aceleiași pagini. Stilurile sunt în `src/styles.css`, iar etichetele de navigare EN sunt în `src/i18n/en.json`. Schimbarea nu necesită migrare sau configurare externă. Previzualizare locală pe portul `8166`, cu capturi în `.local-artifacts/storefront-back-hero/`.

Verificări de browser în Chromium desktop și Android, WebKit iPhone și WebKit la 320 px. Probele acoperă 18 rute accesate direct, revenirea cu filtrele păstrate în catalog, navigarea prin meniul magazinului, intrarea dintr-un site extern, revenirea la hero pe RO și EN și revenirea din checkout cu produsul păstrat în coș. Au trecut 831 de teste, typecheck, lint, buildul de producție și simularea de deploy. Lintul raportează avertismentul existent din `src/admin/CarrierMark.tsx`.

## 16 decembrie 2026 · Butonul din cardul „Fă-o numai a ta”

În `PersonalizationSpotlight.tsx` și `src/styles.css`, butonul are acum o singură suprafață aurie. Umbra moale înlocuiește cantul care semăna cu un al doilea buton. Simbolul din stânga face parte din aceeași suprafață. Textul și ruta configuratorului sunt cele existente. Previzualizare locală pe portul `8167`, cu capturi în `.local-artifacts/personalization-single-surface/`. Schimbarea nu necesită migrare sau configurare externă.

Am verificat încadrarea, aspectul la hover, activarea cu tastatura și deschiderea configuratorului în română și engleză. Chromium desktop, Chromium Android și WebKit iPhone au trecut inclusiv la 320 px. Au trecut 831 de teste, typecheck, lint, buildul și simularea Cloudflare. Lintul raportează avertismentul existent din `src/admin/CarrierMark.tsx`.

## 16 decembrie 2026 · Caruselul din hero, meniul și Calendarul cadourilor

- Ramura `codex/home-swipe-calendar` pornește din `a569d3e`. `HeroProductRotator.tsx` acceptă swipe orizontal în ambele sensuri și blochează clicul pe produs care ar urma gestului. Derularea verticală și atingerea obișnuită sunt disponibile. `GiftCalendarSpotlight.tsx` păstrează rotația automată a exemplelor și preferința de mișcare redusă, elimină controlul Play/Pauză și eticheta „În cont”. În `styles.css`, beneficiile încap pe același rând la 390 px, iar deconectarea este aliniată la dreapta.
- Testele browser extinse din `scripts/test-landing-menu.mjs` și `scripts/test-menu-logout-browser.mjs` au trecut pentru desktop, mobil, EN, WebKit și modul de resurse reduse. Au verificat gesturile native de atingere, accesarea produsului, rotația exemplelor și deconectarea clientului sau administratorului. Capturi în `.local-artifacts/home-swipe-calendar/final` și `.local-artifacts/home-swipe-calendar/logout`.
- TypeScript, lint, buildul de producție și simularea publicării Cloudflare au trecut. Rularea completă a validat 817 teste. Cele două teste întrerupte la încărcare de lipsa temporară de spațiu au trecut la reluarea izolată. Previzualizare locală pe `http://127.0.0.1:8162/`. Schimbarea nu necesită migrare sau configurare externă.

## Cardul de personalizare de pe pagina principală — 16 decembrie 2026

Cardul „Fă-o numai a ta” are un text nou, cele trei opțiuni reformulate și butonul auriu cu relief „Creează-ți Cutiuța Magică Unică!”. Reflexul și apăsarea reutilizează stilurile butoanelor din magazin și respectă preferința pentru mișcare redusă. Traducerea în engleză folosește infrastructura din `src/i18n/en.json`.

Ramura locală `codex/personalization-card-cta` pornește din `a569d3e`. Modificările sunt în `src/components/site/PersonalizationSpotlight.tsx`, `src/styles.css` și `src/i18n/en.json`. Previzualizare locală `http://127.0.0.1:8163/#personalizeaza`, capturi în `.local-artifacts/personalization-card-cta/`. Fără migrare sau configurare externă.

Typecheck și verificarea pachetului de producție cu Wrangler dry run au trecut. Lintul are un avertisment preexistent în `src/admin/CarrierMark.tsx`. Cele 819 teste au trecut cumulat după reluarea celor 66 de suite întrerupte inițial de spațiul pe disc. Chromium la 1440 și 390 px și WebKit la 320 și 390 px au verificat încadrarea cardului, deschiderea configuratorului în RO și EN și preferința pentru mișcare redusă.
## Subsol, confidențialitate și consimțământ — 16 decembrie 2026

Subsolul folosește rutele existente pentru Atelierul, Coșul Meu, Livrare și Retur. Telefonul, e-mailul și WhatsApp deschid direct aplicația asociată. Sigla AVYRON are factorul vizual 1,1 și păstrează proporțiile. Textul cardului-cadou de lângă hero are traducere EN. Codul este în `Footer.tsx`, `HeroFeatures.tsx`, `src/i18n/en.json` și `src/styles.css`.

La `/politica-de-confidentialitate`, secțiunea GDPR explică temeiurile de zi cu zi, iar drepturile, exercitarea lor și preferințele cookie au ancore separate. Textul juridic se validează înainte de publicare. `CookieConsent.tsx` afișează acceptarea și refuzul la același nivel și permite configurarea statisticilor și retragerea din subsol. Alegerea și data sunt păstrate local în browser. În prezent există un singur scop opțional activ, statisticile. Modulul `cookie-consent.ts` elimină cookie-urile GA și identificatorii statistici de sesiune la retragere. Baza verificării este [art. 4 din Legea nr. 506/2004](https://legislatie.just.ro/Public/DetaliiDocument/56973).

Ramura locală `codex/footer-privacy-and-consent` pornește din `a569d3e`. Nu există migrare sau configurare externă. Capturile sunt în `.local-artifacts/footer-gdpr/`. Previzualizarea folosește portul `8164`.

Typecheck, lint, build și Wrangler dry run au trecut. Lintul semnalează un avertisment preexistent în `src/admin/CarrierMark.tsx`. Au trecut 820 de teste. Proba de browser a interceptat cererile GA4 și Metricool înainte de trimitere și a verificat refuzul, acceptarea, retragerea și eliminarea cookie-ului GA.

## Registrul clienților și grafice comerciale — 15 decembrie 2026

În `/admin/customers`, selectorul separă „Clienți cu comenzi” de „Clienți înregistrați”. Prima vedere cere existența unei comenzi comerciale. A doua pornește din registrul conturilor și include conturile fără comenzi și pe cele blocate. Un cont cu comenzi poate apărea în ambele liste. Fișa arată datele de contact, metoda de autentificare, data înregistrării, soldul Magic Stars, activitatea și istoricul comercial. Comenzile sunt legate prin `customer_id`, iar încasările sunt grupate pe monedă.

Migrarea aditivă `0130_admin_customer_account_access.sql` introduce `customers.write` pentru rolurile owner și manager. Citirea folosește `customers.read`. Editarea se limitează la numele afișat și starea accesului, cu verificarea valorilor citite înainte de salvare și audit. Blocarea expiră sesiunile existente. Reactivarea permite o autentificare nouă. E-mailul, parola și datele de plată nu intră în formular.

În `/admin/statistics`, alege perioada de 7, 30 sau 90 de zile. Graficele afișează valoarea comenzilor, încasările nete și rambursările în moneda aleasă, comenzile pe platforme, starea livrărilor și transportul alocat, produsele comandate, traficul măsurat și activitatea din coș. Abandonurile provin din observațiile Magic Recovery Cart. Datele GA4 și Search Console au serii separate, cu pauze pentru zilele fără import. Configurarea și importurile au ruta `/admin/traffic-sources`, accesibilă în Integrări. Destinațiile istorice de configurare redirecționează către această pagină. Animațiile respectă preferința pentru mișcare redusă.

Previzualizarea de pe portul `8151` folosește date sintetice, inclusiv conturi cu și fără comenzi, valori în RON și EUR, expedieri, trafic și abandonuri. Migrarea a păstrat comenzile existente și integritatea referențială în baza sintetică. Probele Chromium și iPhone WebKit au verificat conturile fără comenzi, istoricul asociat, setările de acces, filtrele, graficele și redirecționarea surselor. Capturile sunt în `.local-artifacts/customer-analytics/`.

## Canale comerciale, promoții și e-mail — 15 decembrie 2026

În „Canale de vânzare” (`/admin/platforms`), fiecare platformă are o singură intrare. Meta grupează Facebook, Instagram și Meta Commerce. eMAG grupează mediile de producție și test. Deschide un canal pentru comenzi, listări, erori, cont și chei, în funcție de integrație și permisiuni. Esteto, Pinterest și canalele comerciale dezactivate precum Vinted lipsesc din listă. Setările CRM și serviciile operaționale rămân în „Integrări”. Datele istorice ale canalelor sunt păstrate.

În Promoții, caută după produs sau SKU, filtrează reducerile și deschide numai produsul de modificat. Economia este calculată înainte de salvare. Lista tratează ca preț anterior public numai referința asociată unei dovezi, conform catalogului. Oferta de volum are configurare proprie, iar scrierile continuă prin aceleași funcții și aceleași permisiuni. Semnătura meniului lateral este „Automatizare Digitalizare Avyron”.

„E-mail și rapoarte” separă Activitate, Șabloane, Configurare, Rapoarte și Parteneri. Din Activitate poți filtra istoricul trimiterilor și verifica utilizarea Resend. „Magic Recovery Cart” este imediat sub E-mail și rapoarte, la `/admin/cart-recovery`. Secțiunile Raport, Configurare și Istoric reutilizează `/api/v1/admin/cart-recovery`. Setările folosesc versiunea de la începutul editării, iar salvarea și evenimentul de audit cu dată se scriu în aceeași tranzacție. Testarea șabloanelor afișează o previzualizare izolată. Automatizarea, consimțământul și regulile de trimitere existente rămân configurate separat de reorganizarea interfeței.

Revizia nu cere migrare suplimentară. Previzualizarea folosește portul `8150` și date sintetice. Capturile desktop și mobil sunt în `.local-artifacts/admin-communication/`.

## Melodii de fundal, stoc pe locații și arhivă editorială — 15 decembrie 2026

În administrare, „Melodii fundal” urmează după „Canale de vânzare”. Biblioteca include înregistrarea implicită „Ceas de poveste” și fragmentele încărcate. Redarea din dashboard rămâne privată pentru ciorne. Activarea unui fișier cere confirmarea dreptului de difuzare. Piesa inclusă în site se poate activa sau opri, iar încărcările se pot șterge cu confirmare. Statisticile se agregă în D1 pentru ultimele 7, 30 sau 90 de zile. O pornire se numără când începe redarea, iar durata măsurată exclude pauzele și așteptarea audio. Redarea din dashboard și traficul fără acord de analiză sunt excluse. Nu există date retroactive.

În „Stocuri și aprovizionare”, editorul se deschide sub produs. Actualizează separat cantitatea fizică și rezerva de siguranță pentru Depozit și Magazin online. „Stoc epuizat” cere confirmare, oprește vânzarea pe baza cantității disponibile și lasă unitățile deja rezervate alocate comenzilor. Magazinul citește stocul intern din D1, iar salvarea pune SKU-urile cu inventar Trendyol cunoscut în coada de reconciliere existentă, când sincronizarea este activă. Reducerile respectă verificările automate ale integrării. Creșterile trec prin confirmarea din dashboard. Conectorul eMAG era încă în configurare la verificarea din 15 decembrie. Nu se introduc cantități inițiale pentru noua locație și nu se transferă fizic stoc între locații.

Migrarea aditivă `0129_landing_music_and_inventory_locations.sql` se aplică înaintea publicării codului. În verificarea locală, migrarea 128 → 129 a păstrat toate cele 12 comenzi sintetice și integritatea referențială. Previzualizarea folosește portul `8149`. Capturile Chromium desktop și iPhone WebKit sunt în `.local-artifacts/audio-stock-social/`. Probele verifică redarea fișierului, diferențierea stocului pe locații inclusiv pentru produsele neconfigurate și păstrarea rezervărilor la epuizarea disponibilului.

În producție, șapte ciorne Halloween create în octombrie, fără dovadă de publicare sau operație externă, au fost scoase din coada activă. Materialele și legăturile media rămân păstrate. Operațiunea are șapte evenimente `social.archive.workspace` pentru lotul `seasonal-close-2026-12-15`. Noul dashboard le prezintă în „Arhiva editorială”. `campaign_json.workspaceArchive` păstrează starea și data de planificare anterioare pentru audit. Pentru reluare, pornește din materialul arhivat cu o revizie și o programare nouă. Codul și migrarea au fost verificate local.

## Comenzi și proiecte în atelier — 15 decembrie 2026

În „Personalizează cutiuța”, lista superioară pornește din comenzile și liniile comerciale din D1, inclusiv din personalizările asistate. Dosarul rămâne vizibil înainte de crearea exemplarelor și se conectează în ambele sensuri cu fișa din Comenzi. Filtrul „Personalizate” din Comenzi folosește aceeași identificare server-side și se aplică și exportului CSV. Dosarul afișează configurația memorată, imaginile asociate comenzii, materialele rezervate pe liniile acelei comenzi și exemplarele cu fișierele lor de producție. Tiparul în lot pentru mai multe comenzi rămâne disponibil într-o secțiune extensibilă.

„Ciorne și configurații fără comandă” se încarcă la deschidere și afișează proiectele păstrate conform perioadei configurate. Rezumatul ciornelor arată selecțiile, starea atașamentelor și încadrarea, fără a transmite identificatorii fotografiilor private. Configuratorul salvează automat, după 2,2 secunde de pauză, modificările clienților autentificați în ciorna activă existentă a contului. Scrierea validează proprietarul imaginilor și revizia, iar o ciornă activă din altă sesiune trebuie reluată din cont înainte de continuare. Configurațiile confirmate rămân independente și imuabile. Curățarea protejează fotografiile folosite de configurațiile fără comandă care se află încă în perioada de păstrare.

Configurările urmează după dosare. „Imaginile Atelierului” folosește un rând cu derulare, swipe și controale săgeată, cu sursa originală sau fișierul de tipar acolo unde există. Setările tehnice și editarea conținutului rămân în secțiuni extensibile. Schimbările reutilizează tabelele existente și nu necesită o migrare nouă.

Previzualizarea de verificare folosește date sintetice pe portul `8147`, cu capturi în `.local-artifacts/workshop-organized/`. Au trecut 811 teste, typecheck, verificarea surselor de securitate, buildul și simularea de deploy. Probele Chromium și iPhone WebKit au verificat legăturile dintre comenzi și atelier, materialele pe comandă, ciornele, caruselul, catalogul, coșul și checkoutul. Probele suplimentare au salvat și redeschis o fotografie cu încadrarea ei și au verificat protejarea reviziilor concurente și a fișierului din ciornă.

## Retururi, filtre de comenzi și revizia modelelor 360° — 15 decembrie 2026

Retururi este sub Chat clienți. Interfața citește cererile și retururile din livrare prin `getAdminReturns`, cu permisiunile `orders.read` și `operations.read`. În registrul de livrare apare o intrare pe comandă cu retur confirmat sau cel puțin un colet returnat. Se folosește ultimul AWB returnat și se afișează distinct refuzul la primire. Statusul comercial și statusul cererii rămân cele înregistrate. Verificarea de citire din producție a numărat o comandă și o expediție marcate returnat, un refuz și zero cereri din formular.

Comenzi afișează „Toate comenzile” separat și deschide canalele într-un singur rând orizontal. Esteto și Vinted sunt scoase din navigația pe platforme și din opțiunile de introducere manuală. Comenzile istorice rămân disponibile în lista generală. Platforma, statusul, produsul și termenul de căutare se combină în aceeași interogare D1 și pentru CSV. Nu există migrare pentru acest lot.

Revizia `2026-12-15-r2` pregătește Pisicuța și Luna, You Are My Sunshine, Halloween, Harry Potter WB și Winter Is Coming. Texturile laterale provin din fotografii redresate și retușate local pentru a îndepărta manivela fotografiată din zona în care apare manivela 3D. Reconstrucția fețelor fără referințe este identificată în manifestul și metadatele GLB. Modelele păstrează o textură de lemn pe aceste fețe. Seturile tematice sunt geometrie 3D și lumină locală în viewer, separate de modelul care se rotește. Pentru inspecția bazei, decorul se retrage din câmpul vizual. Rendererul pornește la cerere și își eliberează resursele când se închide previzualizarea.

Pentru regenerare, execută `python3 scripts/product-models/rectify.py` într-un mediu cu Pillow și NumPy, apoi `node scripts/product-models/export.mjs` cu Chromium Playwright sau Chrome indicat prin `CM_CHROMIUM_PATH`. GLB-urile și manifestul sunt în `.local-artifacts/product-models/`. În previzualizarea locală, fișa produsului → 360° listează ciornele reviziei R2. Pentru publicare, folosește fișa produsului și fluxul de aprobare existent după confirmarea vizuală și verificarea drepturilor. Un model public eligibil apare ca ultimul element al galeriei. Aprobarea vizuală a unei alte versiuni păstrează configurația publică existentă.

Previzualizarea sintetică folosește portul `8145`. Capturile și planșa sunt în `.local-artifacts/returns-orders-360/`. Probele Chromium și iPhone WebKit au verificat navigația, retururile și legătura către comandă, filtrele, rotația, capacul și baza în toate cele cinci fișe, precum și accesul privat la fișiere. Catalogul, coșul și pagina de checkout au răspuns în probele fără autentificare.

## Calculator Brut în Financiar — 15 decembrie 2026

„Calculator Brut” deschide din Financiar un plan de achiziție, import și livrare. Introdu toate sumele în moneda planului și completează manual TVA-ul la import și taxele vamale estimate. Calculatorul repartizează costul întregului lot pe numărul de comenzi estimat. Costurile adăugate manual pot fi aplicate pe lot, pe bucată, pe lună sau pe comandă. Pentru fiecare opțiune de livrare introdu separat costul curierului și suma încasată de la client. Selectarea unei opțiuni actualizează costul total, costul pe comandă, rezultatul, marja și prețul de prag. Slider-ele de volum și câmpurile numerice folosesc aceleași valori.

Planurile denumite se salvează în D1 prin funcțiile server din `src/lib/order-cost-plan.functions.ts`. Accesul cere `reports.read`, iar listarea, redeschiderea și actualizarea sunt limitate la titularul planului. Numele sunt unice în cont, iar versiunea previne suprascrierea unei editări mai recente. Calculele folosesc subunități monetare. Migrarea `0128_admin_order_cost_plans.sql` adaugă tabelul și indexul și a fost verificată doar pe baza locală sintetică. Aplic-o prin fluxul D1 obișnuit înainte de publicare. Calculatorul lucrează cu estimări și planuri, separat de comenzile, facturile și prețurile reale.

Previzualizarea locală folosește portul `8142`, cu capturi desktop și mobil în `.local-artifacts/calculator-brut/`. Au trecut 807 teste, typecheck, verificarea surselor de securitate, buildul și simularea de deploy. Lint a raportat doar avertismentul existent din `CarrierMark.tsx`. Probele desktop Chromium, iPhone WebKit, tabletă Android și Firefox la 320 px au verificat calculul pentru trei opțiuni de livrare, ajustarea volumului, salvarea și redeschiderea planului, separarea conturilor și accesul fără sesiune.

## Facturare și livrare — 15 decembrie 2026

Facturare începe cu activitatea separată pe magazin, eMAG, Trendyol și alte canale care au comenzi în perioada selectată. Filtrele folosesc 7, 30 sau 90 de zile. Comenzile, valoarea netă și încasările înregistrate sunt indicatori separați. Monedele nu se însumează. Cât timp arhiva este restrânsă se citesc numai cele trei intrări afișate și încă una pentru detectarea istoricului. Restul se încarcă la cerere, în pagini de 20, după data și identificatorul ultimei intrări.

Cardul de curierat agregă AWB-urile locale și AWB-urile importate din eMAG și Trendyol. Un AWB identic din aceeași comandă se numără o singură dată. Costul comunicat de SmartShip la emitere se păstrează în metadatele auditului existent pentru AWB-urile noi. Cotațiile istorice auditate rămân estimări. Tariful clientului și costul AWB-ului sunt distincte. Facturile de transport și deconturile recente din contul SmartShip se citesc la cerere, cu permisiunile integrării existente. Un AWB istoric sau emis într-un portal fără cost înregistrat în magazin nu primește o valoare presupusă.

În Livrare apar întâi indicatorii de curierat și trackingul SmartShip, apoi configurările extensibile. Emblemele sunt afișate în interfața internă și provin de la [FAN Courier](https://www.fancourier.ro/), [Cargus](https://www.cargus.ro/en/entrepreneurs/digital-logistics-kit-for-clients/), [DPD România](https://www.dpd.com/ro/ro/) și [SmartShip](https://smartship.ro/), inclusiv pictogramele SAMEDAY și Easybox din lista sa de curieri. Nu există migrare, integrare sau publicare nouă.

Previzualizarea locală la portul `8141` folosește exclusiv date sintetice. Capturile sunt în `.local-artifacts/billing-shipping-insights/`. Probele Chromium, WebKit și Firefox la 320–1440 px au verificat graficul cu tastatură și atingere, accesul fără sesiune, diferența dintre sumă și cotație, configurările extensibile și istoricul de 27 de facturi.



## Prezentare generală și antet administrativ — 15 decembrie 2026

Ramura `codex/admin-overview-refinement` pornește din `ff9d130`. Antetul arată sigla fără chenar, „Control Manager Admin” și numele contului obținut din sesiunea existentă. Pe telefon și tabletă în orientare portret, meniul lateral se deschide la cerere. Cardurile cu indicatori urmează imediat după grafic. „Livrări și AWB-uri” este ultima secțiune.

Cardul Venituri afișează valoarea comenzilor după rambursări și numărul comenzilor din moneda afișată. Selectorul oferă 7 zile, 30 de zile și 3 luni (90 de zile), independent de filtrele graficului. Monedele se afișează separat. Graficul folosește agregatele zilnice existente, trece la grupe de până la șapte zile pentru intervalul de 90 de zile și adaugă numărul retururilor și valoarea medie netă a unei comenzi. Punctele se pot selecta prin atingere, săgeți sau tastatură. Animația respectă preferința pentru mișcare redusă.

Contoarele publicate și în livrare folosesc starea reală din D1. Nu există migrare, integrare sau configurare externă nouă. Modificările sunt locale. Capturile cu date sintetice sunt în `.local-artifacts/admin-overview-refinement/`.

Au trecut 801 de teste, buildul, typecheck, lint și simularea de deploy. Probele de browser pe profiluri desktop, iPhone, iPad, Android telefon/tabletă și Firefox compact au verificat filtrele independente, monedele, tastatura, atingerea și vizibilitatea cardurilor fără derulare orizontală la 320–1440 px. Accesul fără sesiune a redirecționat la autentificare.


## Fotografii și comenzi personalizate introduse manual — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `3393176`. Editorul trimite același PNG fără pierderi care este folosit pentru textura 3D. Așteaptă rasterizarea ultimei modificări înainte de salvare și păstrează rotația, zoomul, poziția și dimensiunea sursei în ciornă și în snapshot. Dimensiunea exportată păstrează pixeli din fotografia sursă, până la limitele de afișare și procesare. Serverul verifică geometria, rezoluția, apartenența fișierului și existența obiectului privat în R2. Ciornele istorice cu fișier randat se încarcă în continuare. Originalul integral continuă să fie cerut separat pentru restaurare.

În Admin → Comenzi, o comandă marcată `studio_manual` afișează „Personalizare manuală”. Operatorul cu drept de editare încarcă fotografia din fișier, o încadrează după profilul fizic salvat și confirmă atașarea în ciornă. PNG-ul validat și parametrii de încadrare sunt salvați cu acces privat și audit. După atașare, fotografia poate fi deschisă în fișă și este disponibilă dosarului când comanda devine eligibilă pentru producție. Retenția folosește regulile atelierului pentru ciorne și fotografii. Compensația imprimantei și verificarea fizică a profilului rămân condiții pentru exportul final.

Comenzile manuale păstrează liniile comerciale din momentul înregistrării. Pentru o expediere manuală în locker, emiterea locală a facturii cere o adresă separată de facturare. Eticheta `studio_payment_unconfirmed` identifică o comandă manuală fără metodă confirmată, chiar dacă versiunea veche a schemei are o valoare implicită. Fișa SAMEDAY și înregistrarea AWB-ului țin cont de acest marcaj. Fără migrare sau integrare nouă. Modificările de cod sunt locale.

Previzualizare la `http://127.0.0.1:8121`, cu date și fotografii de test. Capturi în `.local-artifacts/workshop-photo-flow/`. Probe în Chromium și WebKit iPhone pentru ultima rotație și valoare de zoom, imaginea privată și reluarea ciornei. Atașarea din dashboard a fost verificată cu autentificare, descărcare autorizată și respingerea unei a doua atașări.

## Fișa comenzii în dashboard — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `05fcbb8`. Fișa din Comenzi afișează numele, telefonul, adresa de e-mail și adresa de livrare în secțiunea Client. Acțiunile de contact apar pentru date utilizabile. Comenzile gestionate de eMAG și Trendyol își păstrează comunicarea din platformă.

În `src/admin/pages/Orders.tsx` și `src/admin/pages/OrderDetailSummary.tsx`, sumarul folosește curierul sau lockerul efectiv salvat, metoda de plată, procesatorul cunoscut și confirmarea înregistrată. `findAdminOrder` adaugă aceste date doar la deschiderea fișei. Sursele de plată sunt încercările și evenimentele comerciale din D1, respectiv starea sincronizată pentru eMAG. Statusul expediției are culori distincte. Acțiunile de copiere, urmărire și actualizare SmartShip ocupă un singur rând.

În `src/admin/pages/MarketplaceFiscal.tsx`, cardurile Factură și Livrare sunt alăturate. Descărcarea folosește rutele autorizate existente pentru SmartShip, eMAG și Trendyol. Pentru o expediere înregistrată direct în SAMEDAY eAWB, cardul deschide portalul de unde este disponibilă eticheta. Fără migrare, integrare sau publicare nouă.

Previzualizare locală pe `http://127.0.0.1:8119/admin/orders`. Capturi cu date fictive în `.local-artifacts/order-detail-sheet/`. Chromium desktop și WebKit iPhone au verificat comanda SmartShip achitată, Easybox SAMEDAY cu ramburs, FAN Courier prin eMAG și o plată online încă neconfirmată. Proba la 320 px a verificat rândul de tracking și cele două carduri. Au trecut 800 de teste, typecheck, lint, build, verificarea de securitate și simularea de deploy.

## Expediere Easybox prin SAMEDAY eAWB — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `dad01fc`. Checkoutul standard și cel din atelier folosesc tariful Easybox configurat în magazin. Ofertele validează împreună metoda de plată, lockerul SAMEDAY și coșul; transportul acasă păstrează traseul SmartShip. Comenzile istorice își păstrează AWB-ul existent, iar ofertele Easybox SmartShip neutilizate trebuie recalculate. Comenzile marketplace rămân pe fluxurile platformelor.

În Admin → Comenzi, operatorul vede destinatarul, lockerul de destinație și rambursul exact. AWB-ul se emite în SAMEDAY eAWB după confirmarea plății online sau pentru card la locker, apoi se înregistrează o singură dată în comandă, cu lockerul de predare, audit și link de urmărire. Înregistrarea etichetei are status `label_created`. Urmărirea stării fizice se face în portal; actualizarea automată și e-mailurile dependente de statusul SAMEDAY cer confirmări autentice de la furnizor. Verificarea read-only în Opera a găsit portalul eAWB dedicat magazinului, iar la deschiderea listei de expedieri sesiunea a solicitat din nou autentificare. Disponibilitatea serviciului Locker2Locker pe contract rămâne de verificat.

Fără migrare sau credențiale noi. Previzualizare locală la `http://127.0.0.1:8118/admin/orders`. Probele Chromium desktop și WebKit iPhone au păstrat același locker la schimbarea plății și au înregistrat AWB-uri sintetice din dashboard. Capturi în `.local-artifacts/sameday-eawb/`. Detalii și matricea plată–transport în `docs/integrations/COMMERCE_PROVIDERS.md`.

## Corespondența comenzilor și monitorizarea Resend — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `7c11a53`. Migrarea `0127_order_email_lifecycle.sql` păstrează șabloanele editate de administratori și actualizează subiectul și introducerea celor trei șabloane implicite. Adaugă confirmarea în outbox odată cu admiterea comenzii cu ramburs sau cu plata integrală confirmată pentru card. Reluarea cozii recuperează trimiterile întrerupte, împreună cu cheia de idempotență existentă. Automatizarea nouă pornește cu comenzi acceptate după migrare.

Preluarea se trimite după confirmarea de la SmartShip, cu dată de preluare. Expedierea are drept sursă confirmarea curierului. Invitația este eligibilă la 48 de ore după confirmarea livrării ultimului colet, iar cronul existent o preia în următoarea rulare orară. Se păstrează preferința pentru recenzii și excluderile pentru comenzi anulate, refuzate, returnate și cereri de retur active. Comenzile eMAG și Trendyol își păstrează notificările interne. E-mailurile cumpărătorilor și invitarea la recenzie rămân în canalele platformelor. Trendyol interzice contactul extern, iar pentru eMAG nu este documentată o autorizare de trimitere directă din această integrare.

Confirmarea conține produsele, cantitățile, costurile, modul de plată și livrare și estimarea curierului, dacă este disponibilă. Modelele standard eligibile folosesc calendarul Magic Express pentru o estimare de magazin. Preluarea include linkurile disponibile pentru urmărire. Invitația trimite către paginile produselor și către contul clientului sau înregistrare. Subsolul afișează site-ul, adresa contact@cutiutamagica.eu și telefonul public. Previzualizările HTML și text, toate cu date fictive, sunt în `.local-artifacts/order-email-lifecycle/`.

În Admin → E-mail și rapoarte → Centru e-mail apar coada, acceptările, confirmările de livrare și problemele pe etapă. Consumul întregului cont vine din `GET https://api.resend.com/usage` când cheia existentă permite citirea. În rest, panoul afișează clar estimarea din jurnalul magazinului și plafonul Free. Jurnalul acceptării este separat de statusul livrării. Webhookul Resend existent verifică semnătura și actualizează doar mesajul identificat exact. Pentru feedback de livrare live este necesar `RESEND_WEBHOOK_SECRET` și abonarea endpointului la `email.delivered`, `email.bounced`, `email.complained`. Verificarea read-only a producției a arătat schema 125, Resend activ, șabloanele implicite activate și 17 mesaje acceptate în ultimele 30 de zile, fără secretul webhook.

Aplică migrarea locală 127 doar peste o copie 126. Pentru publicare, aliniază întâi și 126, păstrează copiile de siguranță și aplică 127 înainte de Worker. Revino la o versiune compatibilă a Workerului; migrarea este append-only și nu se rescrie. Această rundă este locală. Testele au folosit adrese fictive și transporturi de e-mail simulate.

## Despre Cutiuță și livrare din Magic Cart — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `fff5eb7`, scena din `/despre-cutiuta` are lumină mai domoală și îmbinări geometrice alternante la colțurile din față și din spate. Toate cele cinci profiluri păstrează proporțiile, materialele și detaliile distincte din catalog. Spatele fără fotografie de referință păstrează finisajul simplu de lemn. Scena, fundalurile și textele suplimentare se folosesc și în traseul în engleză. În etapa finală, lângă „fără baterii” și „sunet mecanic”, apar „capac ilustrat” și „cântă și cu capacul închis”.

În `/cos` și `/en/cart`, „Livrare” se află sub Magic Rewards. După completarea datelor și confirmarea tarifului, sumarul și bara mobilă includ costul livrării. Panoul folosește politica magazinului și selectorul de oferte din checkout. Când magazinul folosește tarife în timp real, o schimbare a adresei, produselor sau beneficiului invalidează oferta precedentă. Datele introduse și preferința de curier se păstrează în sesiunea de checkout existentă. La checkout se verifică din nou disponibilitatea și tariful. Opțiunea de cadou este disponibilă în checkout. Fără migrare, furnizor nou sau schimbare de producție. Previzualizare locală pe portul `8115`, cu date sintetice. Capturi în `.local-artifacts/cart-delivery-and-assembly/`. Verificări locale în Chromium și WebKit iPhone pentru tarif fix, sector, transferul adresei și lipsa opțiunii de cadou din coș. Ofertele de curier și Easybox au fost verificate cu răspunsuri simulate, fără comenzi plasate. Scena a fost verificată în WebGL pentru toate modelele și în modul cu mișcare redusă pe mobil.

## Comandă directă din configurator — 15 decembrie 2026

Pe `codex/workshop-order-studio`, după `1c3807c`, utilizatorul conectat alege configurația și apasă „Livrare” sau „Plată”. Cele două panouri partajează formularul din `src/components/checkout/CheckoutPage.tsx` cu ruta `/comanda`. „Livrare” afișează datele cumpărătorului și opțiunile de expediere, iar „Plată” afișează metodele active și condițiile. Sumarul calculează totalul după confirmarea transportului. Plata online redirecționează către pagina securizată a procesatorului activ. Rambursul afișează confirmarea în configurator.

Comanda directă trimite un singur snapshot confirmat, cu `purchaseSource: "workshop_direct"`. Backendul verifică proprietarul configurației, prețul, stocul și livrarea cu același flux de comenzi. Nu convertește sesiunea coșului obișnuit. La revenirea după plată, recuperarea păstrează articolele din acel coș. Fără migrare nouă, configurare externă sau publicare în producție. Previzualizare locală `http://127.0.0.1:8114/personalizeaza`, cu date de test. Capturi în `.local-artifacts/workshop-inline-checkout/`. Chromium desktop a verificat trimiterea comenzii și redirecționarea Stripe simulată. WebKit la dimensiune iPhone a verificat rambursul, totalul și păstrarea coșului. Formularul redeschide panoul cu date obligatorii. Pe ambele dimensiuni au fost verificate alinierea și lipsa suprapunerilor. Plățile reale au rămas în afara probelor locale.

## Imaginile originale, geometria cutiuței și sumarul de comandă — 15 decembrie 2026

Lot local pe `codex/workshop-order-studio`, după `88fa87d`. Migrarea `0126` adaugă Pisicuță și Lună și You Are My Sunshine ca primele imagini din atelier. Refolosește imaginile existente ale capacelor. Lebedele (`atelier-love`) și piatra albastră (`atelier-signature`) sunt arhivate, cu păstrarea înregistrărilor istorice. Selecția folosește aceeași rută în catalog, validarea configuratorului, snapshotul comenzii și motorul de tipar. Reluarea unei ciorne elimină selecțiile care au fost arhivate între timp.

Modelul 3D refolosește motivul plat la scară pe fața frontală și latura fotografiată, în locul fotografiei laterale deformate de perspectivă. Îmbinările de colț sunt la nivelul fețelor, cu degete alternante. Capacul are urechi rotunjite, axe și un punct de trecere vizibil al manivelei. Încadrarea laterală lasă mai mult loc capacului deschis, iar imaginea se încadrează prin decupare proporțională. Lemnul de pe spate și de pe latura fără fotografii de referință rămâne simplu. Profilurile fizice și calibrarea tiparului rămân cele documentate anterior.

„Configurația ta” afișează pe scurt imaginea, prețul, serviciile alese, transportul estimat și totalul. Transportul folosește tariful de referință verificat pentru curier în România și pragul comercial existent, aplicat la produse. Checkoutul calculează oferta finală. Endpointul public raporta 32 lei ca tarif de referință în această rundă.

Termenul comercial de 3 zile calendaristice de la primire pentru cutiuțele clar personalizate este o ciornă juridică nouă. Proprietarul o poate activa în Personalizări → Configurări → Retur comercial. Înainte de aplicarea în producție, se validează politica și se publică Workerul împreună cu migrarea `0126`. Versiunea aprobată apare la finalul configuratorului și este preluată de politica publică și checkout. Comenzile istorice își păstrează versiunea salvată. În testul local, activarea a fost verificată prin endpointul administrativ, iar comanda cu ramburs a păstrat imaginea originală și versiunea aplicată. Capturi desktop și mobil în `.local-artifacts/workshop-lid-and-shipping/`. Previzualizare la `http://127.0.0.1:8113/personalizeaza`. Au trecut 795 de teste, typecheck, lint, build, verificarea de securitate și simularea de deploy.

## Redeschiderea comenzilor personalizate și masa fixă — 15 decembrie 2026

Ramura `codex/workshop-order-studio` pornește din `56aafaf`. Elimină pauza comercială din atelier, coș și checkout. Configuratorul prezintă combinațiile verificate din catalog și folosește stocul disponibil al corpului și al mecanismului. Confirmarea rămâne legată de contul clientului, iar checkoutul validează din nou datele și rezervă stocul. O adresă de corespondență diferită este salvată pe comandă fără să schimbe adresa contului. Copy-ul RO/EN de pe landing, din atelier și din ghiduri, metadatele și `llms.txt` nu mai anunță o lansare viitoare. Fără migrare, preț nou sau activare de servicii.

La verificarea D1 read-only, Bej (`kitten`) și Negru (`sunshine`) aveau câte trei melodii compatibile în stoc. Dimensiunile din catalog susțin alegerea produsului și acceptarea comenzii conform migrării 112. Versiunile de profil Bej 2 și Negru 3, precum și profilele de imprimare, sunt încă nevalidate fizic. Pentru aceste comenzi, operatorul folosește imaginea sau specificațiile confirmate din Atelier → Producție și dimensionează manual pe exemplarul fizic. PDF-ul automat rămâne blocat de verificările existente. Nu se marchează profilurile drept măsurate folosind doar dimensiunile publice.

În WebGL glisarea orizontală rotește grupul cutiuței, cu camera, masa și decorul la același azimut. Perspectivele, zoomul și înclinarea rămân disponibile. Sticla are o muchie nouă și reflexii mai precise, iar decorul are lumină și separare cromatică suplimentare, fără descărcări noi. Butonul flotant pentru muzica de pe landing are fundal translucid, iar sigla AVYRON are 106,26 px, cu 15% peste cei 92,4 px anteriori și limită la lățimea coloanei pe mobil. Capturi locale în `.local-artifacts/workshop-order-studio/`. Previzualizare la `http://127.0.0.1:8111/personalizeaza`. Fluxul de configurare, coș și checkout a fost verificat în Chromium desktop și WebKit iPhone. Comanda locală cu ramburs a folosit prețul de server al configurației și o adresă de corespondență diferită de cea a contului.

## Publicare storefront și emitere Oblio din Comenzi — 15 decembrie 2026

Ramura `codex/dec15-storefront-billing-release` reunește cele cinci loturi locale documentate mai jos, de la caruselele de pe landing la retur și Magic Stars. În detaliile unei comenzi din magazin, administratorii autorizați pot emite factura Oblio cu serviciul fiscal existent. Comenzile anulate, returnate și cele care așteaptă plata cu cardul păstrează traseul către Facturare. Pentru o factură existentă se afișează seria, numărul și linkul PDF. Numărul de telefon al clientului apare sub „Sună”, exclusiv în interfața internă.

Schema de producție rămâne la `125`, fără migrare. Versiunea Worker verificată înainte de publicare a fost `0da5f6ed-8098-4bc6-af3f-b6531ceaedf8`, disponibilă pentru rollback. Emiterea sau pregătirea unei comenzi se verifică separat de versiunea Worker.

## Retur și cardurile Magic Stars — 15 decembrie 2026

Ramura `codex/return-rewards-compact` pornește din `31dee68`. Paginile `/retur` și `/en/returns` au trei paragrafe vizibile înaintea condițiilor extensibile. Ele descriu identificarea comenzii, pașii de predare și confirmarea descărcabilă. Formularul în trei pași rămâne ultimul bloc, la ancora `#formular-retur`. Fluxul și condițiile de retur rămân cele existente.

În Magic Stars, pictograma, titlul și numărul dinamic de stele sunt pe același rând al cardului. Descrierea și termenul rămân vizibile. Grila are patru coloane pe desktop la 1440 px, două la 768 px și una la 320/390 px. În probele Chromium, înălțimea grilei a scăzut de la 642 la 291 px pe desktop și de la 2183 la 1140 px pe mobil. CSS-ul păstrează tema și animația orbitală, cu mai puțin spațiu în introducere. Fără migrare, schimbări comerciale sau configurare externă.

Previzualizare la `http://127.0.0.1:8107/retur` și `http://127.0.0.1:8107/magic-rewards`. Capturi înainte și după în `.local-artifacts/return-rewards-compact/`.

Verificate aspectul și ancorele la 320, 390, 768 și 1440 px, inclusiv în WebKit pe profil iPhone. Formularul RO/EN a fost parcurs până la confirmare, inclusiv opțiunea de ridicare prin curier. Nicio cerere reală nu a fost trimisă. Verificate coșul, checkoutul, pagina de autentificare și protecția rutelor private. Typecheck, lint, build, simularea de deploy și 797 de teste au trecut.

## Scena din Personalizează cutiuța — 15 decembrie 2026

Ramura `codex/workshop-scene-recovery` pornește din `31dee68`. Capturile de producție arătau un decor întunecat și o încadrare prea strânsă, mai ales pe mobil. Configuratorul refolosește acum [decorul anterior cu fereastra arcuită](design/2026-12-12-workshop-story-studio.md), la rezoluția nativă de 1672 × 941 px. Introducerea și scena folosesc aceeași resursă pentru fiecare lățime, 960 px pe mobil și 1672 px pe desktop, cu WebP de rezervă. Camera adaptează câmpul vizual la raportul scenei. Masa rotundă rămâne transparentă, cu suporturi din alamă și umbre pe sticlă și pardoseală.

În `src/components/workshop/model.ts`, capacul se așază între prinderile laterale, iar fețele fotografiate folosesc texturile de catalog pentru Bej și Negru. Geometria prinderilor este o reconstrucție vizuală. Dimensiunile comerciale, opțiunile, starea „În curând”, încărcarea 3D la cerere și alternativa foto folosesc infrastructura existentă. Fără migrare sau configurare externă. Previzualizare la `http://127.0.0.1:8105/personalizeaza`. Capturi din producție și din previzualizare în `.local-artifacts/workshop-scene-recovery/`.

Verificări locale în Chromium desktop și mobil la 320/390 px, WebKit iPhone și iPad și Firefox. Au trecut rotirea, perspectivele, capacul, schimbarea finisajului, fotografia încărcată, audiția în Chromium, varianta fără WebGL și ruta EN. La 320 px scena revine în repaus după interacțiune și comanda păstrează starea „În curând”. Fluxul local produs–coș–checkout, pagina de autentificare și protecția rutelor private au fost verificate pe desktop și iPhone. Typecheck, lint, build, simularea de deploy și 797 de teste au trecut.

## Încadrarea atelierului din Despre cutiuță — 15 decembrie 2026

Ramura `codex/about-atelier-refinement` pornește din `31dee68`. Decorul este văzut de lângă banc, cu fereastră, lampă și scule de precizie. Masa desenată separat în WebGL a fost înlocuită cu blatul continuu din decor. Modelul Three.js, perspectiva de montaj și umbra de contact sunt integrate peste blat. Punctele de pivot ale capacelor rămân cele ale reconstrucțiilor bazate pe catalog. [Active, brief și verificări](qa/2026-12-15-about-atelier-refinement.md). Fără migrare sau publicare în producție.

## Alinierea prețurilor și stocului în fișa produsului — 15 decembrie 2026

`codex/product-purchase-inline` continuă lotul local `d21acff`. În `src/styles.css`, fișa folosește un rând flexibil pentru prețul de referință, prețul final, economie și stoc. Dimensiunile răspund la lățimea coloanei de cumpărare, inclusiv în formatul pe două coloane al tabletelor. Textele pentru numărul de bucăți și oferta de cantitate au propriul spațiu. La ecrane foarte înguste, valorile lungi sau textul mărit se pot rearanja. Mesajul de livrare rămâne pe un singur rând, cu aceleași interacțiuni de mouse, atingere și tastatură. În caruselul „Și acestea îți pot plăcea”, fundalul etichetei de economie urmărește lățimea textului, cu margini laterale reduse. Fără migrare, configurare externă sau schimbări de preț.

Typecheck, lint, build, dry run de deploy și 795 de teste au trecut. Verificarea vizuală a acoperit Chromium 320/390/1440 px, iPhone și iPad în WebKit, cantități 1 și 5, afișarea RO/EN în RON și EUR, text mărit, indicatorii verde și galben și eticheta de economie din recomandări. Fluxul local produs–coș–checkout și protejarea rutelor private au fost verificate pe desktop și iPhone.

Previzualizare locală la `http://127.0.0.1:8101/produs-cutiuta-muzicala-halloween` și capturi în `.local-artifacts/product-purchase-inline/`. Lotul este local.

## Carusele, sunet, returnări și prag de livrare — 15 decembrie 2026

Lot local pe `codex/storefront-carousel-shipping`, pornit din `31dee68`. Cloudflare a confirmat că Worker `0da5f6ed-8098-4bc6-af3f-b6531ceaedf8` servește producția de la 05:12 EET. Scurtătura către formular fusese publicată prin commitul `ff961aa`. Filtrul CSS al paginii de start elimina vechea clasă `.return-trigger` împreună cu stilurile paginii dedicate. `CompactReturn` stă acum sub cardul B2B, în `ConnectSection`, și păstrează ancora către formular pentru RO și EN.

Caruselele 01–04 folosesc aceeași limită calculată din dimensiunea și poziția butoanelor plutitoare. Deplasarea se aplică doar când un carusel centrat ar intersecta zona butoanelor. În proba Android la 412 px, marginea caruselului 02 trece de la 324 px la 348 px, unde începe butonul plutitor. Fundalurile și așezarea desktop rămân cele existente.

Butonul de sunet redă numai după apăsare. Dacă biblioteca are o melodie activă, aceasta are prioritate. Altfel, pe landing RO și EN pornește „Ceas de poveste”, o compoziție originală sintetizată pentru acest lot, 19,2 s în AAC, aproximativ 105 KiB. Fișierul se cere doar când începe redarea. Producția avea zero melodii de fundal active la verificare. Înregistrarea artistei cerută anterior rămâne neconfigurată. Nicio activare externă sau încărcare în R2 în acest lot.

Oferta pentru prima comandă este retrasă din fișa produsului, Livrare, coș, checkout și calculul serverului. Pragul existent de 300 lei după reduceri se aplică tuturor. Endpointul vechi răspunde cu eligibilitate falsă pentru sesiunile deja deschise, iar istoricul și răspunsurile comenzilor înregistrate sunt păstrate. Testele acoperă pragul la 299,99 și 300 lei, reluarea idempotentă, totalul vechi și selecția Easybox. Fără migrare D1.

Previzualizare la `http://127.0.0.1:8097/`. Capturi desktop și mobil în `.local-artifacts/storefront-touchup/`. Probe în Chromium la 320/390/412/430/1440 px și WebKit iPhone la 390 px, inclusiv click, redare și pauză, formular RO/EN, catalog, cont și checkout. Probe cu cont autentificat și panoul de administrare la 1440 px și pe profil Android. Lotul este pregătit local pentru publicare autorizată.

## Verificare finală de release — 15 decembrie 2026

[Inventarul, fluxurile, monitorizarea, porțile de publicare și revenirea](qa/2026-12-15-final-release.md) reunesc schimbările de după PR #169. Validarea CI include dry run Wrangler, iar `npm run release:verify-live` verifică read-only magazinul, sitemapurile și contractele HTTP după publicare.

## Galeria produsului Harry Potter — 15 decembrie 2026

Lot local `codex/harry-potter-product-gallery` peste `c3dc3b9`. Migrarea **0125** adaugă cele trei imagini furnizate în `product_media` pentru `hp-keeper`. Galeria publică începe cu fotografia principală `card.webp`, urmată de biblioteca cu felinare, fotografia existentă `1.webp`, coridorul cu torțe, fotografia existentă `2.webp`, pădurea la lumina lunii și fotografia existentă `3.webp`. Fișierele și marcajul imaginii principale sunt păstrate. Imaginile noi au texte alternative în română și engleză. Sitemapul de produse și Product JSON-LD le preiau din galeria existentă, iar Open Graph folosește în continuare fotografia principală.

În `public/produse/hp-keeper/`, imaginile noi au lățimea originală de 1206 px, în sRGB, în format AVIF (89–106 KiB) și WebP (183–232 KiB). Miniaturile WebP de 288 × 288 px au 16–21 KiB. Încadrarea din afișarea mărită păstrează proporțiile sursei.

Verificate ordinea, reaplicarea migrației, datele celorlalte produse și integritatea referențială pe o copie locală D1. Au trecut typecheck, lint, build, deploy dry run și 797 de teste. Galeria și vizualizarea mărită au fost verificate în Chromium la 320, 390 și 1440 px, precum și în WebKit cu profiluri iPhone și iPad. Verificări de catalog, cont, acces administrativ fără sesiune, coș și checkout la 390 și 1440 px. Capturi în `.local-artifacts/harry-potter-product-gallery/`.

Previzualizare la `http://127.0.0.1:8095/produs-cutiuta-muzicala-harry-potter-hedwig`. Migrarea 0125 și fișierele sunt disponibile local. La publicarea autorizată, aplică migrarea numai cu fișierele aferente gata de servire. Previzualizarea locală poate afișa și o imagine suplimentară de atelier deja prezentă, exclusă din galeria publică.

## Preț, stoc și estimarea de livrare în fișa produsului — 15 decembrie 2026

Lot local `codex/product-purchase-delivery` peste `2124774`. În fișa unui produs disponibil, `ProductPrice` afișează prețul de referință în stânga, prețul redus în dreapta și economiile pe al doilea rând. Opțiunea de afișare este specifică fișei și reutilizează calculul existent pentru cantitate, promoții, extraopțiuni și monedă. `ProductStockStatus` afișează alături informația de livrare prin hover, clic sau tastatură. Indicatorul „În stoc” este verde, iar la `kitten` este galben și descrie intervalul orientativ 2–5 zile. `ProductDeliveryEstimate` calculează patru zile lucrătoare pentru estimarea standard a acestui model, două pentru celelalte modele și una în cazul serviciului prioritar selectat.

Butonul „Comandă acum” păstrează destinația `/comanda` și momentul afișării, după adăugarea modelului în coș. Aspectul din `src/styles.css` folosește un fond închis, contur auriu, iconuri echilibrate și focus vizibil. Fără migrare sau modificări la prețuri, stoc ori calculul livrării în checkout. Capturi în `.local-artifacts/product-purchase-delivery/`.

Verificări locale: 797 teste, typecheck, lint, build și deploy dry run. Probe la 320/390/1440 px în Chromium și pe profiluri WebKit iPhone/iPad. Verificate cele două rânduri de preț, indicatorii verde și galben, deschiderea cu mouse, tastatură și atingere, estimarea la două și la patru zile, afișarea RO/EN și intrarea în checkout cu două bucăți. Include și verificarea pentru un produs indisponibil, catalog, cont și accesul administrativ fără sesiune. Previzualizare la `http://127.0.0.1:8095/produs-cutiuta-muzicala-pisicuta-si-luna`.

## Melodii de fundal pe pagina de start — 15 decembrie 2026

Lot local `codex/landing-background-music` peste `ee19b23`. Dashboardul `/admin/landing-music` folosește permisiunile `integrations.read` și `integrations.write`, editorul audio existent și R2. Încărcarea salvează privat fragmentul WAV PCM 24-bit, cu canalele originalului, la 44,1 kHz. Activarea necesită confirmarea drepturilor, alege atomic o singură melodie și se înregistrează în jurnalul de activitate. Migrarea **0124** adaugă metadatele și trebuie aplicată înainte de activare. Fluxul public de bază revine la controlul obișnuit de sunet când lipsește o melodie activă.

Presetul „Carol of the Bells” setează 20–165 secunde, pentru un fragment de 145 secunde. Fragmentul selectat este decupat efectiv înainte de upload, apoi se repetă nativ. Sursa YouTube este o referință. Înregistrarea artistei necesită fișier autorizat pentru difuzarea pe magazin. Presetul este disponibil, iar piesa nu este încărcată sau activată.

Paginile de start RO/EN includ metadatele melodiei active. Fișierul se cere doar după apăsarea controlului de volum. Comanda plutitoare de pauză/redare apare deasupra coșului după prima audiție și ieșirea din hero. `store-audio.ts` coordonează fundalul, mostrele, playerul de produs, configuratorul și scena Despre. Întreruperea sau părăsirea paginii oprește redarea, iar revenirea cere un nou gest. Capturi QA în `.local-artifacts/landing-background-music/`.

Verificat local cu schema 124: typecheck, lint, build, deploy dry run, 796 teste și 18 verificări focalizate pe audio. Probele Chromium și WebKit au folosit un ton stereo generat pentru QA: 145 secunde după decupare, activarea unei singure piese din bibliotecă, răspunsuri HTTP Range, pornire manuală, buclă, pauză, redare exclusivă și retragerea accesului. Au trecut și progresia playlistului Despre, verificarea autentificării, catalogul, coșul și checkoutul la 390 și 1440 px. Fișierele audio de test au fost scoase din previzualizare. Previzualizare admin la `http://127.0.0.1:8095/admin/landing-music`.

## Landing, clopoțel și spațiu lângă caruselul 02 — 15 decembrie 2026

Lot local `codex/landing-rail-and-carousel` peste `9f31df0`. Emblema `SideScrollMagic` redă clopoțelul Web Audio existent la activare și duce la pagina de start. Redarea respectă preferința de sunet și audițiile produselor. Cele trei carduri `HeroFeatures` au iconurile, etichetele, titlurile și textele centrate. Au fost comparate traseele firului de progres și verificată evoluția lui la derulare. Titlul din `PersonalizationSpotlight` reutilizează traducerea existentă pentru „Personalizează Cutiuța”.

În `src/styles.css`, caruselul 02 primește pe mobil același spațiu pentru butoanele plutitoare ca în celelalte secțiuni și este deplasat cu încă 12 px spre stânga. La 320/390 px rămân 12/13 px liberi lângă comenzi, cu fundalul pe lățimea ferestrei. La 390 px, cardul rămâne de 300 px. Geometria 01 și 03 și poziția caruselului desktop au fost verificate comparativ.

Verificări locale: 793 teste, typecheck, lint, build și deploy dry run. Probe în Chromium desktop și mobil și WebKit cu profiluri iPhone/iPad. Testate navigarea din Livrare, clopoțelul cu sunet activ și silențios, comenzile caruselului, titlul RO/EN, accesul la cont, restricția administrării fără sesiune, catalogul, coșul și checkoutul la 390 și 1440 px. Capturi în `.local-artifacts/landing-rail-and-carousel/`. Previzualizare la `http://127.0.0.1:8095/`. Fără migrare sau configurare externă.

## Termeni de utilizare și confidențialitate — 15 decembrie 2026

Lot local `codex/legal-storefront-refinement` peste `239e11b`. Paginile `/termeni-de-utilizare` și `/politica-de-confidentialitate` reutilizează componenta `LegalPage`, cu scene distincte AVIF/WebP, cuprins în lateral pe desktop și extensibil pe mobil, acces rapid la secțiunile importante, focus vizibil și aspect potrivit pentru tipărire. Pe ecranele înguste, declanșatoarele plutitoare nu acoperă textul. Textele juridice, metadatele și URL-urile canonice existente au fost comparate cu baza locală. Nu este necesară o migrare.

[Ciorna de aprobare pentru administrator](handoff/2026-12-15-revizie-termeni-confidentialitate.md) conține noua formulare pentru comenzi, retragere, schimb comercial, neconformitate și informarea despre date. Documentează decizia privind schimbul punctual după 14 zile, evidențele utile și verificarea informațiilor despre comerciant înainte de publicare. Lotul nu extinde colectarea datelor și nu activează politici noi.

Verificări locale: typecheck, lint, build, deploy dry run, 793 teste. Probe Chromium desktop și mobil la 320/390 px și WebKit cu profiluri iPhone/iPad pentru cuprins, navigare, cookie-uri și linkul din subsol. Cuprinsul și trimiterile funcționează și fără JavaScript. Verificate în plus intrarea în cont, administrarea fără sesiune, catalogul, coșul și legăturile de informare precontractuală din checkout la 390 și 1440 px, până înainte de plasarea comenzii. Capturi în `.local-artifacts/legal-pages/`. Previzualizare la `http://127.0.0.1:8095/termeni-de-utilizare` și `http://127.0.0.1:8095/politica-de-confidentialitate`.

## Ghiduri de cadouri și acces la termeni — 15 decembrie 2026

Lot local peste `ff961aa`, pe `codex/storefront-detail-refinement`. `/cadouri` are o deschidere cu o fotografie de produs, filtre după ocazie, destinatar și pasiune, căutare fără diacritice obligatorii și acces direct la buget, emoție și cadouri personalizate. Toate cele 22 de ghiduri și legăturile lor rămân în HTML la prima încărcare. Ghidurile individuale folosesc aceeași prezentare, cu legături rapide către sfaturi, produse și întrebări când secțiunile sunt disponibile.

Rutele și stilul sunt în `src/routes/cadouri.*.tsx` și `src/components/site/gift-guide-refresh.css`, iar derivatele foto AVIF/WebP sunt în `public/scenes/cadouri/`. Metadescrierea hubului, imaginea din datele structurate, `sitemap-guides.xml` și `llms.txt` reflectă organizarea actuală. Canonicalele, titlurile, adresele ghidurilor, textele editoriale și previzualizările sociale au fost verificate comparativ cu baza locală. Nu este necesară o migrare.

În `Footer.tsx`, linkul este „Termeni de utilizare”, cu echivalentul englezesc în interfața EN. În `src/styles.css`, linkul are minimum 44 px înălțime pentru atingere. Bara fixă din checkout se retrage când subsolul intră în câmpul vizual.

Verificări locale trecute: 793 teste, typecheck, lint, build, deploy dry run, sitemap generat și comparație HTML a celor 23 de pagini Cadouri și a linkului din 65 de răspunsuri HTML. Probe cu tastatura și atingere în Chromium desktop și mobil la 320/390 px și WebKit cu profiluri iPhone/iPad. La 390 px au fost verificate 13 rute reprezentative, inclusiv încă o probă în checkout cu produs în coș. Capturi în `.local-artifacts/gift-guide-refresh/`, previzualizare la `http://127.0.0.1:8095/cadouri`. Verificările și commitul sunt locale.

## Estimarea livrării în coș și formularul de retur — 15 decembrie 2026

Lot local peste `63c4b68`, ramura `codex/storefront-detail-refinement`. Coșul afișează media tarifelor de referință configurate pentru curier și Easybox, când ambele sunt active. Configurația publică verificată are 32 lei la adresă și 24 lei la Easybox, deci reperul este 28 lei. Dacă o singură metodă are tarif disponibil se folosește acel reper. Gratuitatea și totalul fără livrare rămân calculate separat.

Pe `/retur` și `/en/returns`, scena existentă este adaptată paginii, informațiile aprobate sunt grupate în secțiuni extensibile și formularul parcurge Comandă, Solicitare, Confirmare. Predarea este opțională. Adresa, intervalul și indicațiile pentru curier apar în ultimul pas doar pentru solicitările de ridicare. Opțiunea de retur fără motiv rămâne disponibilă. API-ul validează datele, păstrează idempotentă trimiterea și expune datele de predare în Retururi și garanții din dashboardul autentificat. Aceste câmpuri sunt separate de confirmare și de e-mail.

Migrarea **0123** adaugă `return_requests.handoff_json` și actualizează versiunea schemei. Aplicată în copia locală QA, necesară înainte de activarea Workerului cu noul formular. Verificat în Chromium la 320/390/1440 px și în WebKit pe iPhone emulat cu ruta EN, inclusiv trecerea între pași, retry, descărcarea confirmării, manual/curier, estimare și gratuitate. Typecheck, lint, build și dry run final trecute. Testele vizate pentru markerul schemei, retragerea fără motiv și păstrarea privată a datelor de ridicare au trecut 3/3 pe revizia finală. Capturi în `.local-artifacts/return-studio-flow/`. Previzualizare la `http://127.0.0.1:8095/retur`. Fără publicare sau activarea vreunui serviciu extern pentru acest lot.

## Curieri, tarife și Portofel în checkout — 15 decembrie 2026

Lot local peste `b2f8846`, ramura `codex/storefront-detail-refinement`. Checkoutul SmartShip pentru livrare la adresă oferă FAN Courier, Cargus, DPD și SAMEDAY, condiționat de ofertele furnizorului. Se păstrează oferta cu tariful cel mai mic pe marcă și se verifică din nou curierul unei oferte neconsumate la plasarea comenzii. Tariful fix rămâne distinct și rezolvarea automată a AWB-ului fără un curier ales folosește aceeași listă. Comenzile istorice cu ofertă deja alocată își păstrează curierul.

API-ul `/api/v1/shipping/quotes` returnează `rate` pentru tariful curierului și `price` pentru costul după regula de gratuitate. Prețul final și beneficiul primei comenzi folosesc regulile existente. „Transport inclus” apare numai lângă oferta selectată când comanda achită zero pentru livrare. Cardul Portofel folosește o singură frază, cu link integrat și fără adresă afișată.

Previzualizare izolată pe `http://127.0.0.1:8095/comanda`. Verificări Chromium 320/390/1440 px și WebKit iPhone emulat, cu tarife de test și scenarii plătit, prima comandă și prag de gratuitate. Capturi în `.local-artifacts/checkout-courier-rates/`. Typecheck, lint, build și dry run final trecute. Rularea completă a dat 790/792. Două teste AWB foloseau un curier fictiv, acum respins corect de validarea checkoutului. Actualizate la Cargus, suitele vizate de schimbare au trecut 6/6 la reluare. Citirea configurației publice a confirmat pragul de 300 lei. Fără migrare, emitere reală de AWB, configurare externă sau publicare în acest lot.

## Coșul mobil și checkoutul — 15 decembrie 2026

Lot local peste `a4554f0`, ramura `codex/storefront-detail-refinement`. `styles.css` centrează acțiunile din mini-coș și crește sumarul mobil al comenzii la 14 px. `comanda.tsx` elimină mesajul despre prima livrare gratuită, păstrează calculul beneficiului și adaugă identificatori stabili și instrucțiuni de autocompletare nativă câmpurilor existente. `GiftMode.tsx` permite bifarea în timpul încărcării sesiunii și păstrează ultima editare. `cart-session-client.ts` și `use-checkout-progress.ts` recuperează în aceeași filă opțiunea de cadou nesalvată când API-ul este temporar indisponibil. `EasyboxPicker.tsx` centrează și apropie harta la alegere, afișează eticheta punctului selectat și restabilește perspectiva la redeschidere.

Verificări: 789 de teste, typecheck, lint, build și dry run. Chromium la 320/390/1440 px și WebKit iPhone emulat au confirmat centrare, câmpuri, bifă cu sesiune lentă sau salvare 503 și harta cu două locații de test. API-ul local a confirmat salvarea și restaurarea după reîncărcare. Previzualizare izolată pe `http://127.0.0.1:8095/`, capturi în `.local-artifacts/checkout-refinement/`. Probele s-au oprit înainte de plasarea comenzii. Fără migrare sau configurare externă. Lotul rămâne local.

## Cardurile editoriale și scena configuratorului — 15 decembrie 2026

Lot local peste `c1e2fad`, în ramura `codex/storefront-detail-refinement`. Cele trei carduri de pe Despre cutiuță folosesc decupaje din catalog: capacul gravat și mecanismul modelului Pisicuța și luna, plus fotografia de colecție Harry Potter. Imaginile de 420/840 px în AVIF, cu WebP de rezervă, se încarcă la apropierea de secțiune.

Pe Personalizează cutiuța, decorul fotografic generat este compus în spatele canvasului cu o deplasare discretă la orbitare. Cutiuța, masa de sticlă și umbra de contact rămân în Three.js. Au fost eliminate textura de panoramă și randarea suplimentară de transmisie a mesei. Umbrele se actualizează când se mișcă piesele, iar rotirea camerei reutilizează harta de umbre. Se folosește un singur decor în fiecare dimensiune de ecran, comun paginii și scenei. Dimensiunile AVIF sunt 34 KiB la 768 px, 115 KiB la 1672 px și 299 KiB la 3840 px. Varianta UHD este redimensionată din originalul de 1672 × 941 px. Preferința de mișcare redusă anulează paralaxa și inerția. Previzualizare foto disponibilă fără WebGL.

Verificări locale în Chromium și WebKit, inclusiv tabletă, ecran de 320 px cu WebGL dezactivat, ecran de 2400 px, pagini EN, repausul randării, rotirea, capacul, audiția și schimbarea finisajului și a imaginii. Typecheck, lint, build și dry run trecute. Suita generală a dat 784/788 cu patru expirări la limita de 5 s. Reluarea celor patru suite și a verificărilor pentru atelier și localizare a trecut 73/73 cu limită de 20 s pentru testele reluate. Previzualizare izolată pe `http://127.0.0.1:8095/personalizeaza` și `/despre-cutiuta`. Capturi în `.local-artifacts/atelier-cinema/`. Fără migrare, costuri sau publicare în producție pentru acest lot.

## Atelierul din Despre cutiuță — 15 decembrie 2026

Lot local peste `4a32679`, în ramura `codex/storefront-detail-refinement`. Cinci reconstrucții bazate pe catalog, prinderi laterale, capac încadrat, banc de lucru real în Three.js și decor AVIF cu variante 768–4096 px. Etapele de scroll, închiderea controlată, audio, fallbackul și traducerea EN sunt verificate. Modelul și poziția axelor sunt aproximări vizuale. [Referințe, măsuri și verificări](qa/2026-12-15-assembly-workshop.md). Fără migrare sau publicare în producție.

## Catalog pe mobil și accesul la retur — 15 decembrie 2026

Continuă lotul local `codex/storefront-detail-refinement` peste `07e83a8`. `produse.tsx` și CSS-ul centrează pe mobil introducerea colecțiilor, redesenează bara de căutare și bifa nativă, centrează trimiterea la ghiduri și dezactivează săgețile și avansarea automată în caruselul „Magia care urmează”. În catalog, `ProductCard` reutilizează `MelodySample` pentru redare/oprire pe colțul dreapta jos al imaginii. Apar numai fragmentele publice din infrastructura existentă. Clickul pe player este separat de linkul produsului. Dimensiunile măsurate ale cardurilor și pozelor au rămas identice. Secțiunea de retur din landing și formularul din `/retur` au spațiere redusă pe mobil.

QA local la 320/390/1440 px, Chromium și WebKit, inclusiv căutare, bifă, swipe manual, butoanele celor cinci mostre, oprire, comutare între mostre, verificarea cererii de retur înainte de confirmare și lipsa overflow-ului. La 390/1440 px au trecut și cantitatea din catalog, coșul, checkoutul, autentificarea și catalogul admin. Typecheck, lint, build, dry run și 788 teste trecute. La 390 px, accesul către retur a scăzut de la 110 la 80 px și formularul de la 869 la 747 px în Chromium. Capturi în `.local-artifacts/mobile-catalog/`. Previzualizare la `http://127.0.0.1:8095/produse`. Copia temporară QA are cele cinci fragmente publice de 15 secunde în D1/R2 locale. Fără migrare suplimentară. Lot pregătit pentru publicarea comună.

## Rafinări carusele, Calendar și catalog — 15 decembrie 2026

Pregătit local pe `codex/storefront-detail-refinement`, bază `85ca805`. Caruselele 01–03 reutilizează `MelodySample` în stânga linkului „Vezi cutiuța”, sub acțiunea de coș. Controalele sunt egale, iar cardurile măsurate sunt cu circa 36 px mai joase la 390 și 1440 px, cu aceeași zonă foto. Încadrarea Winter Is Coming este ajustată în hero și caruselul 01. În `PersonalizationSpotlight` CTA-ul este sub imagine, cu starea atelierului dedesubt. `GiftCalendarSpotlight` rulează șapte exemple RO/EN la cinci secunde pe exemplu, cu pauză și opțiune statică pentru mișcare redusă. Capturi locale în `.local-artifacts/refinement/`.

Migrarea D1 **0122** elimină „Intro” din titlul Harry Potter WB, păstrează slugul și schimbă tariful website Halloween de la 124 la **95 lei**. Referința folosește minimul din 30 de zile, după regula editorului existent. Citirea D1 din producție a confirmat tariful anterior 124 lei și lipsa unei modificări mai mici în acel interval. Migrarea înregistrează schimbarea în istoric și include condiția pe prețul de pornire. În copia QA cu un preț mai mic recent, referința a fost 119 lei. Cazul fără acel istoric a produs 95/124 lei, verificat în API, feed, fișa produsului, coș și checkout. Previzualizare locală la `http://127.0.0.1:8095/`. Lotul și migrarea sunt în așteptarea publicării.

Verificări locale: 788 teste, typecheck, lint, build și deploy dry run. Teste desktop, Chromium mobil 320/390 px și WebKit 390 px, trecere între exemple fără modificarea înălțimii în timpul rotației. Redarea și pauza au fost verificate cu fragmentul public aprobat de 15 secunde în previzualizare. Autentificare și catalog admin verificate local la 390/1440 px. Fluxul comercial s-a oprit în checkout înainte de plasarea comenzii.

## PageSpeed, Bing și stabilitate — 15 decembrie 2026

Lot `codex/pagespeed-bing-20261215`, bază `550dfaa`: alegere RO/EN devreme, CSS home critic/deferred cu fallback, imagini de capitol fără descărcări duplicate și derivate AVIF, resize de carusel grupat, ALT și trei titluri SEO ajustate. Loadingul cinematic și titlurile personalizării sunt păstrate; no-JS nu mai rămâne blocat sub overlay. Fără migrare sau modificări comerciale/DNS. [Diagnostic, implementare, probe și rollback](qa/2026-12-15-pagespeed-bing.md). **Publicat prin PR #168**, merge `0d68f7e`, Worker `c3f5699b-8f65-4818-b472-a67c7d97026e` 100%, schema 121. CI 788/788; PSI acces inițial 98 mobil/99 desktop, EN direct 99/100. Bing nou încă în coada furnizorului la ultima citire. Receipt-ul legat consemnează rezultatele și limitele.

## Producție confirmată — Referral, Gift/Vote, tracking, PWA și SEO

PR **#166 și #165 merged**, sursă runtime **`92d9f8f`**, Worker **`ef0cd5f2-46b5-4093-8b9b-b34a6a7707b3`** la 100%, D1 **121** (119–121 aplicate, foreign keys fără probleme), backup privat înainte de migrare. Informarea Gift/Vote este publicată; comenzile noi Referral au snapshot **30 de stele fără voucher**, reducerea prietenului 15 lei neschimbată. **786 teste / 111 fișiere**, CI cap→canonică, typecheck/lint/build/dry/security/npm audit trecute. Audit live: **53 pagini, 0 erori obligatorii, 0 orfani**. GSC: **toate 53 inspectate individual, 42 indexate și 11 EN încă neindexate**; nu confunda raportul agregat vechi (39) cu inspecția actuală. [Receipt, inventar complet și limite Google](qa/gsc-referral-production-release.md). Documentația ulterioară nu schimbă codul runtime și nu necesită redeploy.

## Magic Referral, urmărire securizată, PWA administrativă și SEO — implementare inclusă în producție

Ramură `codex/rewards-seo-release`, bază canonică `08df887`, include prin merge lotul Gift/Vote `0d002b0`/PR #165. Migrările noi **120–121** configurează snapshotul recompensei fără voucher și fixează activitatea Referral la **30 de stele**, cu evenimentele existente, calificare la livrare și sincronizare SmartShip. Urmărire fără cont cu HMAC separat, fără date de contact, link în e-mailurile existente; PWA numai în layout administrativ autentificat și manifest privat, SW public sigur păstrat. Livrare recomandată din oferte reale; filtre comerciale locale fără textul căutării. OG produse din catalog și VideoObject numai pentru media reale aprobate; corecție ShippingService și sitemap v9/llms. [Arhitectură, operare, API și limite](commerce/magic-referral-tracking-seo.md). Administratorul a aprobat explicit informarea Gift/Vote și înlocuirea voucherului recomandantului de 15 lei cu 30 de stele. Reducerea prietenului rămâne 15 lei. Noile comenzi au snapshot `stars`; promisiunile voucher istorice și codurile deja emise se păstrează. Textul aprobat este integrat în politica publică în această revizie. **Publicarea este confirmată în receipt-ul de mai sus.**

## Magic Gift Mode și Magic Vote — lot în verificare locală

Bază canonică `08df887`, ramură `codex/magic-gift-vote`. Cadou opțional în coș/checkout, cumpărător și destinatar separați până la AWB/Oblio, dedicație criptată/QR temporar privat, document fiscal către cumpărător după emitere și instrucțiuni de ambalare. Landing: 04 → 05 Decide Magia → Personalizare; trei propuneri universale draft, administrare în Produse, vot fără cont cu cookie semnat, limitare atomică/anti-duplicare și numere reale. **Migrare 119, aplicată remote în release-ul consolidat**. Nu activa votarea pe imagini universale; informarea de confidențialitate a fost aprobată și integrată în revizia consolidată PR #166. [Arhitectură, operare, API, QA și rollback](commerce/magic-gift-vote.md). Verifică receipt-ul pentru starea exactă de livrare; existența acestei note nu dovedește push/deploy.

## Publicare finală consolidată — Extra Magie, Recovery și SEO

Release autorizat explicit, bază `a73dbe1`: consolidează `36e8261` și PR #162 (`61b2cdb`), păstrează Bing/Magic Share și corectează propagarea opțiunilor în reluarea coșului, mesaje și validarea beneficiului. Metadate Product pentru opțiuni active separate de Offer; ghiduri după destinatar și llms actualizate, cache sitemap v8. **Migrare append-only 118**, backup D1 privat creat. Recovery OFF până la validarea acordurilor și a webhookului Resend; componentele 45/59 lei cu stoc zero; personalizarea În curând. 758 teste, typecheck/lint/build/dry, 5 scenarii Extra Magie și 7 Recovery trecute. [Audit, reconciliere, operare, limite și rollback](qa/final-extra-magic-recovery-release.md). Receipt-ul PR-ului final confirmă separat publicarea și verificările live; intrările istorice de mai jos descriu loturile inițiale.

## Extra Magie și recomandări după destinatar

Lot local `codex/product-extra-magic`, bază `a73dbe1`: cinci opțiuni deasupra Magic Express, prețurile solicitate, selecții pe exemplar, prioritate o dată pe comandă, coș/sesiune/checkout/Oblio/transport și stoc real de componente. Ghiduri RO/EN cu secțiune compactă despre destinatar. Fără migrare de schemă sau includerea PR #162. Configurația comercială `seed/0004_extra_magic.sql` este pregătită, **neaplicată remote**; componentele pornesc la zero, fără inventarea unui stoc din produsele complete. Rămâne necesară confirmarea stocului separat ori a sursei componentelor. [Arhitectură, reguli, operare, teste și revenire](commerce/product-extra-magic.md). Capturi locale desktop/mobil în `.local-artifacts/product-extra-magic`. Nu presupuneți că modificarea este publicată din simpla existență a acestui handoff.

## Bing Webmaster și Magic Share

Lot `codex/bing-magic-share`, bază `d44c5b1`: XML Bing furnizat de administrator, reutilizarea IndexNow existent, meniu nativ Web Share în ProductShare, RO/EN și tracking GA4 cu acord, fără parametri privați și fără dublarea evenimentelor comerciale. Fără migrații sau integrarea PR #162 încă în ciornă. [Implementare, operare, teste și limite](handoff/bing-magic-share.md). Receipt-ul PR-ului confirmă separat publicarea și verificarea în Bing.

## Magic Cart Recovery / Intelligence · 14 decembrie 2026

Lot local `codex/magic-cart-recovery`, bază `d44c5b1`: secvență opțională 1/24/72h, acord separat nebifat, retur semnat la coș fără expunerea adresei, dezabonare și webhook Svix, statistici reale în E-mail → Magic Cart Intelligence. Reutilizează carts/Queue/Resend/promoții, migrare append-only **118**, fără campanii istorice. Master OFF, stimulent etapa 3 OFF/sumă zero; costuri/marjă necesare pentru reducerea individuală. Textele reformulate la cererea administratorului sunt încă pentru validare juridică; connectorul Resend disponibil este AVYRON și nu s-a modificat. **Fără migrare remote, e-mailuri reale sau activare live în acest lot.** [Arhitectură, operare, teste, limite și rollback](commerce/2026-12-14-magic-cart-recovery.md).

## Magic Cart: coș dedicat și progres securizat · 14 decembrie 2026

Lot `codex/magic-cart`, bază `ed6ecd8`: `/cos` și `/en/cart` în ShopProvider existent, Duo 10% la 2 identice / Trio 15% la 3–5, transport gratuit de la 300 lei după reduceri, parfumare 15 lei selectată pe exemplar, Rewards existente, mini-coș și checkout păstrate. Migrare append-only **117** extinde carts existente; progres checkout AES-GCM, cookie HttpOnly, debounce, retenție 72 ore (max. 7 zile), fără marketing automat. Administratorul a confirmat fișa de siguranță a parfumului, fără suport separat și fără denumire publică, și a aprobat clauza de confidențialitate. Codurile comerciale existente sunt păstrate, producția primește selecția exactă pe exemplar; serviciul nu mărește numărul de cutiuțe pentru colet. [Reguli, arhitectură, operare, teste și rollback](commerce/2026-12-14-magic-cart.md). Personalizarea rămâne În curând; receipt-ul PR-ului confirmă gateurile și publicarea efectivă.

## Ghiduri extinse și Enciclopedia cutiuței · 14 decembrie 2026

Lot `codex/guides-product-encyclopedia`, bază `9e1dbcd`: pagina existentă devine Ghiduri, cu bugete reale sub 150/200 lei, emoții, fotografii/melodii și ghiduri tehnice; EN folosește aceeași componentă la `/en/gift-guides`. Enciclopedia fiecărui produs apare după încheierea descrierii, cu trei capitole și decor specific, X/Escape/exterior, focus și ascunderea controalelor flotante. Canonical/hreflang, OG, sitemap/cache v7 și llms actualizate. [Arhitectură editorială, întreținere și QA](handoff/2026-12-14-guides-encyclopedia.md). Fără migrări sau schimbări comerciale; personalizarea rămâne În curând. Receipt-ul PR-ului confirmă rezultatele și publicarea.

## Meniu utilizator: deconectare și preferințe · 14 decembrie 2026

Lot `codex/user-menu-preferences`, bază `ce7e867`: deconectare sub Bun venit pentru client/admin, accesibilitate + RON/EUR + RO/EN în rând compact la baza meniului; upbarul păstrează sunet și meniu. EUR este doar conversie orientativă după cursul public BCE, cu data vizibilă; **checkoutul, încasările, facturarea și analytics rămân în RON**. Text/contrast/linkuri și reset, preferințe locale validate, fallback RON. [Arhitectură, testare și limite](handoff/2026-12-14-user-menu-preferences.md). Fără migrări, prețuri schimbate, activări plătite sau DNS; receipt-ul PR-ului confirmă publicarea și conectivitatea reală a feedului.

## Magic Express: două zile lucrătoare de la data curentă · 14 decembrie 2026

Lot `codex/magic-express-estimate`, bază `8192391`: cardul de livrare existent devine Magic Express, cu data estimată calculată în fusul României, două zile lucrătoare ulterioare, de la 09:00. Weekendurile și sărbătorile sunt excluse; SSR primește aceeași zi de referință ca hidratarea, iar pagina deschisă își actualizează data fără polling de rețea. RO/EN, „cost în checkout”, fără „în România” în titlul cardului. [Reguli, surse și verificări](handoff/2026-12-14-magic-express.md). Produsele indisponibile rămân fără promisiune de livrare. Fără migrări, API-uri sau activări externe; receipt-ul PR-ului confirmă publicarea.

## Prețuri pe un rând, selector lateral și asistent · 13 decembrie 2026

Lot `codex/compact-controls-assistant`, bază `da70d31`: catalogul păstrează prețul anterior în stânga celui redus și pe același rând cu bucățile; săgețile modelelor viitoare centrate numai pe mobil. Bara produsului are minus/bucăți/plus lateral, înlocuind ordinea verticală istorică. Antetul asistentului folosește MessageCircleMore și subtitlu complet pe un rând RO/EN. [Scop și regresii](handoff/2026-12-13-inline-prices-buybar-chat.md). Dimensiunile cardurilor, prețurile și regulile de vizibilitate sunt păstrate; fără migrări sau activări externe. Receipt-ul PR-ului confirmă verificările finale și publicarea.

## Catalog: carduri proporționate și comenzi în ordinea cerută · 13 decembrie 2026

Lot `codex/catalog-controls-proportions`, bază `2fe4164`: înlocuiește limita de 280 px și selectorul lângă CTA din lotul anterior. Catalog RO/EN complet/filtrat: minus → preț anterior/final → bucăți → plus; economie dedesubt; Adaugă în coș pe rând propriu. Carduri mobile centrate de 288–336 px, trei coloane desktop, două tabletă; instanțele ProductCard din alte pagini păstrează layoutul implicit. [Scop, dimensiuni și regresii](handoff/2026-12-13-catalog-controls-proportions.md). Fără migrări sau schimbări comerciale; receipt-ul PR-ului confirmă verificările și publicarea.

## QA final, backup D1 și încărcare hero · 13 decembrie 2026

Lot `codex/final-platform-qa`, bază `9aeadf1`: backupul parțial cauzat de limita D1 de cinci termeni SELECT este înlocuit cu citiri separate în batch, cu buget și recuperare controlate; verificat pe D1 local schema 116, 227 tabele fără omisiuni. Preload adaptiv hero și subset font RO numai pe landing. Varianta statică a scenei Despre nu mai păstrează decalajul sticky care acoperea comenzile. Testele controalelor reflectă catalogul actual; sunt adăugate regresii pentru resurse critice și comenzile scenei. [Matrice QA, rezultate, limite și rollback](qa/2026-12-13-final-platform-validation.md). Fără migrări, prețuri, activări comerciale sau DNS. Personalizarea rămâne În curând; receipt-ul PR-ului confirmă verificările finale și publicarea.

## Subsol cu decor cinematic adaptiv · 13 decembrie 2026

Lot `codex/cinematic-footer-scene`, bază `46d625b`: două compoziții originale de atelier, panoramă și portret, integrate în subsolul comun prin componenta FooterScene existentă. AVIF/WebP responsive, lazy loading, umbrire statică pentru lizibilitate, fără canvas sau animație continuă. Navigarea, bannerele și dimensiunile subsolului sunt păstrate. [Surse, prompturi, variante și verificări](design/2026-12-13-footer-story.md); receipt-ul PR-ului confirmă rezultatele și publicarea. Fără migrări sau schimbări comerciale.

## Dimensiunea cardurilor din catalog pe mobil · 13 decembrie 2026

Lot `codex/catalog-mobile-card-size`, bază `61567fa`: cardurile catalogului RO/EN, inclusiv filtrat, au maximum 280 px și rămân centrate pe mobil; selectorul și CTA sunt alăturate. Aceeași limită pentru caruselul modelelor viitoare. Desktopul, landingul și fișele produselor sunt păstrate. [Cauză, scop și verificări](handoff/2026-12-13-catalog-card-density.md); receipt-ul PR-ului confirmă rezultatele și publicarea. Fără migrări sau schimbări comerciale.

## Audit complet GSC și date structurate reale · 13 decembrie 2026

Lot `codex/gsc-final-remediation`, bază `1e81b94`: audit în Opera al ambelor proprietăți, excluderi legitime documentate, test Google LIVE sitemap.xml Reușit, recenzii native separate în schemă de importuri, date reale ale recenziilor, limbă și lastmod actualizate, cache sitemap v6. [Ledger complet, probe și limite](qa/2026-12-13-gsc-final-remediation.md). Lipsa recenziilor pe Pisicuță RO/EN este opțională și nu se fabrică date; Merchant rămâne în examinare Google. Receipt-ul PR-ului confirmă publicarea și retrimiterea finale. Fără migrări sau schimbări comerciale.

## Prețuri reale RO/EN și oferta istorică încheiată · 13 decembrie 2026

Lot QA `codex/pricing-live-scenarios`, bază `afb7732`: oferta istorică de 75 lei are status **ended în producție**. Capturile vechi cu 75 lei proveneau din baza locală de test, acum aliniată. Cele cinci prețuri actuale sunt 119/119/124/129/139 lei, identice RO/EN; nu le hardcodați. [Surse, 60 scenarii și limite](qa/2026-12-13-pricing-live-scenarios.md). Numai teste și documentație, fără prețuri modificate sau redeploy al aplicației.

## Catalog centrat și mini-coș compact · 13 decembrie 2026

Lot `codex/catalog-mini-cart-mobile`, bază `a74839e`: grila/caruselul catalogului centrate pe mobil și numai coșul flotant pe catalogul RO/EN, inclusiv filtrat. Mini-coș compact, prețuri și economii coerente cu promoția globală, CTA centrat și închidere prin swipe în jos doar din antetul mobil. [Scop și probe](handoff/2026-12-13-catalog-mini-cart.md); receipt-ul PR-ului confirmă verificarea și publicarea. Fără migrări.

## Magic Rewards și despre noi înainte de FAQ · 13 decembrie 2026

Lot `codex/landing-rewards-faq-order`, bază `ab6843e`: Magic Rewards → cardul Cine se află în spatele poveștii, compactat → FAQ. Contactul și rețelele sociale rămân după întrebări; aceeași structură RO/EN, mobil/desktop. [Scop și probe](handoff/2026-12-13-rewards-faq-order.md); receipt-ul PR-ului confirmă verificarea și publicarea. Fără migrări.

## Prețuri și cantitate în landing / bara produsului · 13 decembrie 2026

Lot `codex/quantity-price-controls`, bază `4475c08`: între minus și plus rămân prețul anterior, cel final și bucățile; în bara mobilă a produsului audiția este înlocuită cu plus sus / minus jos, legate de aceeași cantitate. Audiția din restul paginii și desktopul sunt păstrate. [Scop, probe și rollback](handoff/2026-12-13-quantity-price-controls.md); receipt-ul PR-ului confirmă verificarea și publicarea. Fără migrări.

## Antete pentru fallbackurile statice · 13 decembrie 2026

După PR #146, verificarea live a confirmat `.html` → rută fără extensie în Static Assets. Lotul `codex/offline-headers-audit-20261213` aplică CSP/noindex și pe `/offline` și `/offline-en` și adaugă auditul read-only `scripts/audit-domain-recovery.mjs`. Fără schimbări JS, DB sau comerciale. [Receipt, probe și alerta separată Lovable](security/2026-12-13-domain-errors.md). Nu considerați remediată alerta RLS a bazei PostgreSQL vechi: verificarea SQL a întâmpinat timeout; D1 rămâne independent.

## Domeniu, erori și protecții · 13 decembrie 2026

Lot `codex/domain-errors-security-20261213`, bază `f866235`: navigare HTTP/www 301, metode cu date 308, HTTPS pentru API/app, erori tematice RO/EN și fallback offline fără cache de date personale. TLS strict/minimum 1.2, CAA, WAF țintit și limită server functions configurate; Lovable urmărește acum ramura Cloudflare. [Configurație, verificări, limite și rollback](security/2026-12-13-domain-errors.md). DNSSEC rămâne pending DS la Hostico; erorile native DNS/TLS/Cloudflare nu pot fi tematizate în planul Free. Fără migrări; receipt-ul PR-ului confirmă publicarea finală.

## Galeria produselor pe mobil · 13 decembrie 2026

Lot `codex/mobile-product-gallery-sequence`, bază `5ed1acc`: melodia jos în stânga imaginii mari, miniaturi într-un singur rând tactil și secvență inițială 10 secunde, apoi 5 secunde inclusiv după revenirea la prima fotografie. Tranziție discretă din dreapta; desktopul și protecțiile pentru interacțiune/reduced motion rămân păstrate. [Scop și probe](handoff/2026-12-13-mobile-product-gallery.md); receipt-ul PR-ului confirmă publicarea. Fără migrări.

## Carusele: pornire numai când există derulare · 13 decembrie 2026

Lot `codex/carousel-scrollability-guard`, bază `581fa31`: remediază eroarea live `scrollBody.seek` când cele trei recenzii încap simultan pe desktop. Gardă pe numărul real de poziții, reevaluare la reInit și invalidare callbackuri după cleanup, inclusiv în caruselul de produse. Derularea mobilă și designul rămân păstrate. [Cauză și regresie](handoff/2026-12-13-carousel-scrollability.md); receipt-ul PR-ului confirmă verificarea și publicarea. Fără migrări.

## CTA-uri corectate și glass în meniu · 13 decembrie 2026

Lot `codex/landing-benefits-header-glass`, bază `0a540ff`: Calendar → „Creează-ți contul” / `/cont`; Magic Rewards → „Către Magic Star” / `/magic-rewards`. Această asociere are prioritate față de lotul CTA istoric de mai jos. Upbar cu motiv SVG repetat, vizibil și pe mobil; meniu cu reflexii statice și transparență adaptivă, inclusiv fallback fără blur. [Scop și probe](handoff/2026-12-13-benefits-header-glass.md); receipt-ul PR-ului confirmă publicarea. Fără migrări.

## Controale compacte în caruselele landing · 13 decembrie 2026

Lot `codex/landing-card-compact-controls`, bază `64c5c31`: melodia/Play centrate, minus → preț → bucăți → plus pe același rând, fără eticheta suplimentară de total. Editarea cantității oprește persistent autoplay-ul caruselului respectiv, păstrând navigarea manuală. „Vezi cutiuța” mai îngust; desktop/mobil și RO/EN, fără repoziționări ori migrații. [Scop și verificări](handoff/2026-12-13-landing-card-compact-controls.md); receipt-ul PR-ului confirmă publicarea.

## Corecții landing/produs și delimitarea mobil/desktop · 13 decembrie 2026

Ramură `codex/landing-quantity-product-gates`, bază `7eb74ef`. Funcții comune: cantitate/preț și adăugare în caruselele 01–03, progres scroll, rând hero și decor upbar, eliminarea CTA-ului dedicat Personalizează din fișa produsului. Numai mobil: restaurarea centrării galeriei/recomandărilor, acces coș/asistent la Test Drive și bara de cumpărare la mijlocul titlului Povestea cutiuței. [Scop exact și probe](handoff/2026-12-13-landing-product-corrections.md). Cerințele acestui lot au prioritate față de regulile mobile descrise în handoffurile anterioare; fără migrații. Publicarea se confirmă în receipt-ul PR-ului.

## CTA-uri și reconcilierea publicării · 13 decembrie 2026

Lot `codex/navigation-cta-release-20261213`, bază `3a2e947`. Calendar → „Către Magic Star” / `/magic-rewards`; invitația de subsol spre ghid → „Vezi toate cutiuțele” / catalog; „Ghid cadou” în meniul utilizatorului, imediat după Retur. Etichete RO/EN și destinații existente, fără migrații. Auditul include 296 refs/22 worktree-uri; drafturile istorice sunt păstrate separat, nu reintegrate automat. [Modificări, inventar, verificări și rollback](handoff/2026-12-13-navigation-cta-release.md). Receipt-ul PR-ului identifică testele și publicarea efectivă.

## Butoane contextuale și chat compact · 13 decembrie 2026

Lot `codex/floating-controls-20261213`, bază `5e9a5d4`. Trei butoane pe landing/contactul existent, două pe celelalte pagini publice relevante; hero se dezvăluie la mijlocul secțiunii 01 sau după o adăugare efectivă din hero. Observatori comuni ascund grupul și navigarea flotantă la footer, fără închiderea conversației. Carduri deplasate numai pe mobil, hero și desktop păstrate; chat cu 10% mai mic și glass discret cu fallback opac. Fără migrații/backend nou. [Reguli, arhitectură, probe și rollback](handoff/2026-12-13-floating-controls.md). Verificați receipt-ul PR-ului pentru rezultate/publicare; nu presupuneți că ruta `/contact` există.

## Ghiduri de cadouri specifice produselor · 13 decembrie 2026

Lot `codex/product-gift-copy-20261213`, bază `70c0ea5`. Funcționare și FAQ explică manivela inclusiv cu capacul închis. Profilurile existente au șase ocazii, trei locuri (inclusiv biroul) și șase motive „I se potrivește?”, afișate complet în RO/EN. Câmpul opțional `fitReasons` este editabil în SEO produs, cu validarea existentă. Migrare append-only **0116** numai pentru editorial, cu protejarea rescrierilor administrative, fără preț/stoc/comenzi. [Arhitectură, administrare, teste și rollback](handoff/2026-12-13-product-gift-guidance.md). Starea efectivă a publicării se verifică în receipt-ul PR-ului.

## Audit GSC, canonicalizare și QA · 13 decembrie 2026

Ramură `codex/gsc-quality-20261213`, bază `e018eec`. Proprietățile GSC de domeniu/prefix sunt rapoarte suprapuse, nu două magazine. ReturnPolicy din Product EN trebuie să păstreze `@id` global `/retur`; linkurile de navigare rămân traduse. Regula edge `aaaa5e3ce8d14e65b69436fb68dce2cd` canonizează pagini/assets HTTP/www prin 308, cu excepția deliberată a robots.txt gestionat de Cloudflare. AVIF responsive pentru logo-uri, fără schimbarea masterelor/loaderelor/3D. [Raport, probe, starea GSC/Merchant și rollback](qa/2026-12-13-gsc-quality.md). Merchant are examinare în curs din 12 decembrie; trimiterea sitemapului nu certifică procesarea în Google. Nu transformați URL-urile șablon invalide în redirecturi către homepage și nu inventați recenzii pentru avertismente opționale.

## Traduceri, previzualizări și upbar de atelier · 13 decembrie 2026

Ramură `codex/languages-story-header-20261213`, bază `2dd3255`. Auditul acoperă cele 6 pagini principale și 7 produse în EN, păstrând aceleași rute/componente și limita de traducere aprobată. Prima intrare directă într-o pagină relevantă poate alege EN după dispozitiv, inclusiv fără acces la preferința stocată; alegerea manuală și URL-urile crawlerelor sunt păstrate. Corecții pentru fragmente trunchiate înaintea traducerii, terminologie, SEO/OG și decor vectorial static în upbar. Fără migrări sau schimbări comerciale. [Inventar, surse și verificări](handoff/2026-12-13-languages-header.md); receipt-ul PR-ului identifică publicarea.

## Păstrarea căutării la pornire lentă · 13 decembrie 2026

Corecția catalogului păstrează caracterele tastate în HTML-ul SSR înaintea încărcării JavaScriptului. Regresia efectivă RO/EN cu scripturi întârziate este în `scripts/test-catalog-hydration.mjs`; nu blocați inputul ca soluție și nu eliminați filtrarea locală. [Detalii și procedură](handoff/2026-12-13-catalog-delivery.md). Receipt-ul PR-ului corecției este autoritatea pentru versiunea finală publicată.

## Catalog compact și livrare · 13 decembrie 2026

Ramură `codex/catalog-delivery-20261213`, bază `3071d85`. Colecții pătrate într-un singur rând, căutare locală cu URL partajabil, total/reducere legate de cantitate în card/fișă/bară mobilă, mesaje specifice prin editorialul existent și pagină Livrare RO/EN reorganizată. Migrare **0115** doar pentru cinci texte, fără prețuri/stocuri/comenzi modificate. [Comportament, surse și rollback](handoff/2026-12-13-catalog-delivery.md); starea publicării și probele finale sunt în receipt-ul PR-ului.

## 4K nativ, configurator compact și pauză comercială · 12 decembrie 2026

Ramură `codex/workshop-compact-4k-20261212`, bază `bb0417a`. Administratorul a ales randare 3D locală: master pagină 3840×2160 și panoramă separată 4096×2048, cu derivate mici pe mobil. Configurator compact, Imaginile Atelierului într-un rând, upload dedesubt, Play/Stop comun cu „Învârte manivela”, realism/materiale și fallback păstrate. Personalizarea este temporar **În curând**: checkoutul este blocat și pe server, fără închiderea paginii sau a ciornelor. Ordine landing/navigare/fundal: **03 → 04 → Personalizează**. Fără migrații ori costuri externe. [Surse, arhitectură, teste și procedura de redeschidere](design/2026-12-12-native4k-compact-workshop.md). Publicarea este identificată în receipt-ul PR-ului; nu confundați randările/capturile locale cu verificarea live.

## Atelier de poveste în configurator · 12 decembrie 2026

Lot pornit din `ac85f0d`, ramura `codex/workshop-story-studio-20261212`. Decor original dedicat paginii RO/EN, încăpere cu elemente 3D și masă rotundă transparentă; cutiuța și fluxul comercial existente sunt păstrate. Masa se retrage la inspecția inferioară, calitatea și rezoluția GPU sunt adaptive, iar fallbackul fotografic rămâne disponibil. Fără migrații sau servicii noi. [Arhitectură, surse și verificări](design/2026-12-12-workshop-story-studio.md). Typecheck, 613 teste, lint, build, dry run Cloudflare și cinci scenarii browser au trecut; patru probe vizuale suplimentare fără erori JS. CLS local după stabilizarea fonturilor: ~0,011 desktop / 0 mobil. Capturile sunt în raport. Receipt-ul final al PR-ului identifică publicarea; această intrare singură nu dovedește deployul.

## Verificarea cerințelor landing · 12 decembrie 2026

Baza publicată și verificată este `cf3ef03` (PR #128/#129, schema 114); descrierile „lot local/nepublicat” din intrările istorice de mai jos nu descriu starea curentă. Verificarea directă în producție confirmă `04` în titlul „Următorul capitol” și în navigare, desktop/mobil și RO/EN. Corecțiile ulterioare reunesc numerele într-o sursă comună și completează audiția lipsă din hero, inclusiv traducerea etichetelor și pauza caruselului în timpul redării. Vezi [auditul cerințelor](qa/2026-12-12-landing-requirements.md) pentru dovezi și cerințele încă deschise; nu le declara închise doar pentru că un deploy a trecut.

## Publicare integrată · 11 decembrie 2026

Loturile recente de storefront, dashboard, dosare de produs și Workers sunt reconciliate pe `codex/final-release-20261211`. Raportul cu inventarul ramurilor, migrațiile 0113–0114, backupul, verificările și rezultatul livrării este în [QA release integrat](qa/2026-12-11-integrated-release.md). Consultă starea finală din raport înainte de a presupune că un lot istoric mai este nepublicat.

## Landing desktop/mobil · lot local 11 decembrie 2026

Ramura `codex/landing-layout-20261211` păstrează hero și 01 centrate, 02 la dreapta și 03 la stânga pe desktop, toate cardurile și textele centrate pe mobil/tabletă. Fundaluri noi pentru hero și 03, versiuni portret dedicate, capitolul viitor numerotat 04 și logo AVYRON +10%. Vezi [compoziția, imaginile și verificările](design/2026-12-11-landing-composition.md). Lotul rămâne pentru publicarea comună; reconciliază separat și lotul Workers `1cfe84e` + handoff `908b4b9`, fără a pierde schimbările vreuneia dintre ramuri.

## Optimizări Workers pregătite pentru publicarea comună · 11 decembrie 2026

Lotul este în ramura locală `codex/workers-usage-20261211`, commit `1cfe84e`, pornită din referința `af94472`. Vezi [baselineul, modificările și rollbackul](handoff/2026-12-11-workers-usage.md). Codul de telemetrie, cache editorial privat și programare Trendyol nu este încă publicat. Typecheck, 592 teste, lint, build și dry run Cloudflare au trecut. Nu există migrații D1.

Regula WAF pentru sonde WordPress și `.env` este deja activă. Verificarea publică din 11 decembrie confirmă homepage 200, cont 200 cu `private, no-store`, `www` 308 către domeniul canonic și sonda `/wp-login.php` 403. Rezolvarea A funcționează prin 1.1.1.1 și 8.8.8.8; IP-urile edge diferite nu indică singure o problemă DNS. Service workerul permite cache numai pentru assets, iconuri și manifest; `sw.js` este revalidat prin `max-age=0, must-revalidate`.

Decizia administratorului: dezvoltarea magazinului și a platformei interne continuă; loturile se păstrează pentru publicarea comună de la final. Push/deploy intermediar numai unde este necesar pentru o remediere concretă, cu verificarea destinației și a diferențelor. Nu publica automat această ramură la următoarea cerere fără sincronizarea cu ultimele modificări. Nu s-au schimbat DNS sau planuri și nu există o urgență demonstrată pentru publicarea acestui lot.

## SmartShip și comanda web din 4 decembrie · 7 decembrie 2026

Actualizare: SmartShip a emis în contul real AWB `1215766611` prin Cargus la costul de 25,92 lei și ramburs 144,92 lei. Reconcilierea din dashboard a asociat acest AWB cu comanda fără emitere duplicată. În formularul oficial, greutatea configurată de 0,35 kg a fost respinsă ca invalidă; 1 kg a fost acceptat, cu același cost Cargus. Codul automat trimite de acum minimum 1 kg la cotație și emitere, păstrând greutatea fizică estimată separat în configurație. AWB emis nu înseamnă colet ridicat sau comandă expediată; statusul comercial se actualizează după predarea reală către curier.

Comanda `CM-20261204-F1987C60` a selectat oferta SmartShip Cargus pentru livrare la adresă. Factura Oblio există, însă încercarea de emitere AWB a rămas în `needs_review`; reconcilierea după numărul comenzii nu a găsit AWB. Contul SmartShip al DIGITAL ECOTECH SOLUTIONS a avut inițial 0,00 lei credit și nicio expediere. Administratorul a alimentat ulterior contul cu 50,00 lei. Nu relansa emiterea cât timp o cerere este incertă și nu alimenta contul automat.

Această revizie afișează curierul din oferta aleasă înainte de emiterea AWB, citește codul erorii din `smartship_awb_requests` și păstrează codul furnizorului la următoarele eșecuri (inclusiv 605 pentru credit insuficient). Nu modifică factura ori suma comenzii. Pentru comanda curentă, codul exact al eșecului istoric nu a fost stocat; verificarea contului indică lipsa inițială a creditului, iar rezultatul oficial al reconcilierii a fost „AWB inexistent”. Acțiunea administrativă de reîncercare verifică din nou AWB-ul după numărul comenzii, soldul disponibil și vechimea încercării, apoi revendică atomic cererea înainte de emitere. Dacă există deja un AWB, îl înregistrează fără a crea altul.

## Structura publică și verificarea SEO · 5 decembrie 2026

Magazinul folosește pagini separate pentru [livrare](https://cutiutamagica.eu/livrare) și [retur și garanție](https://cutiutamagica.eu/retur). Formularul este la `/retur#formular-retur`. Ruta `/retragere` trimite un 301 către formular. Configuratorul comercial este la `/personalizeaza`. Subsolul comun conține aceste trei destinații și folosește o invitație adaptată paginii.

La schimbarea unei rute publice, verifică metadatele rutei, legăturile magazinului, `public/sitemap-core.xml`, lista din `src/lib/seo-sitemap.ts` și directorul public `src/lib/seo-llms.ts`. Rulează `node scripts/audit-seo-live.mjs` după publicare. Auditul compară sitemapurile XML și text, verifică paginile, subsolurile, imaginile și datele pentru produse. Starea indexării efective se citește separat din Search Console.

## Atelierul de personalizare și producție · 5 decembrie 2026

Implementarea pe ramura dedicată, manualul în română, probele PDF și verificările pentru lansare sunt în [dosarul tehnic al atelierului](handoff/atelier-production.md).

## Corespondența cu clienții magazinului · 5 decembrie 2026

Pe ramura locală `codex/comenzi-retur-20261205`, `customer-order-email.ts` și `integrations/resend.ts` compun confirmarea comenzii, mesajul de expediere și invitația la recenzie. Toate folosesc adresa publică de contact și telefonul magazinului. Invitația trimite la recenziile fiecărui produs public și la formularul de acces pentru crearea contului. Clientul poate refuza invitația la checkout.

- Migrarea D1 `0099_customer_order_correspondence.sql` păstrează șabloanele editate și programează notificările în aceeași tranzacție cu schimbarea stării comenzii sau coletului. Aplicați migrările 0097–0099 în ordine înainte de publicare.
- `queue/order-email.ts`, `queue/commerce-consumer.ts` și `services/shipping-insights.ts` leagă urmărirea SmartShip, actualizările din dashboard și coada cu deduplicare. Verificarea orară procesează până la 50 de expedieri active. Invitația devine eligibilă la 48 de ore de la înregistrarea livrării. Retururile, preferințele și anulările sunt reverificate înainte de expediere.
- Capturi cu date de test pentru [confirmare desktop](handoff/2026-12-05-emailuri-clienti/confirmation-desktop.png) și [mobil](handoff/2026-12-05-emailuri-clienti/confirmation-mobil.png), [expediere desktop](handoff/2026-12-05-emailuri-clienti/shipped-desktop.png) și [mobil](handoff/2026-12-05-emailuri-clienti/shipped-mobil.png), [recenzie desktop](handoff/2026-12-05-emailuri-clienti/review-desktop.png) și [mobil](handoff/2026-12-05-emailuri-clienti/review-mobil.png).
- Verificările locale au acoperit TypeScript, lint, 566 de teste, build, simularea publicării și integritatea D1. La 390 și 1440 px au fost verificate formularul de acces, catalogul, coșul, secțiunea de recenzii, preferința de la checkout și lista de comenzi. Transportul de test a capturat mesajele local.
- Resend este selectat în producție. Workerul a fost publicat, iar D1 a confirmat schema 99. [PR #108](https://github.com/AvyronTech/cutiutamagica/pull/108) consemnează versiunea și verificările pe domeniul public. Primirea noilor mesaje într-un inbox real rămâne de confirmat la un eveniment comercial eligibil.

## Comenzi pe platforme și retragere online · 5 decembrie 2026

Ramura locală `codex/comenzi-retur-20261205` pornește din `cc44ccb`. Fișierele principale sunt `Orders.tsx`, `admin.repository.ts`, `integrations/resend.ts`, `queue/marketplace-order-email.ts`, `ReturnForm.tsx` și rutele `retur.tsx` și `retragere.tsx`.

- E-mailul intern identifică magazinul sau platforma în subiect și antet. Include produsele, plata, clientul, livrarea și accesul la comandă. Modelul folosește date sintetice și transport simulat. [Desktop](handoff/2026-12-05-comenzi-retur/email-desktop.png) · [Mobil](handoff/2026-12-05-comenzi-retur/email-mobil.png)
- Dashboardul listează comenzile înregistrate în D1, cu secțiuni pentru toate comenzile, magazin, marketplace-uri și fiecare platformă. Căutarea, paginarea și exportul folosesc filtrele selectate. Comenzile istorice apar la consultare. Numai comenzile marketplace noi și active intră în fluxul de e-mail. [Desktop](handoff/2026-12-05-comenzi-retur/comenzi-desktop.png) · [Mobil](handoff/2026-12-05-comenzi-retur/comenzi-mobil.png)
- Formularul din landing și politica de la `/retur` oferă retur fără motiv și trimit spre `/retragere`. Formularul dedicat vizează întreaga comandă. După verificarea datelor și confirmare, clientul poate salva dovada cu data și ora primirii. Confirmarea prin e-mail folosește transportul tranzacțional configurat. [Desktop](handoff/2026-12-05-comenzi-retur/retur-desktop.png) · [Mobil](handoff/2026-12-05-comenzi-retur/retur-mobil.png) · [Cerințele NETOPIA](https://support.netopia-payments.com/hc/ro/articles/44125672265105) · [OUG 34/2014, ANPC](https://anpc.ro/wp-content/uploads/2023/02/Ordonanta-de-urgenta-34-2014-din-Lege-5.html)
- Migrarea `0097_marketplace_order_notifications.sql` reia alertele interne dezvoltate anterior. `0098_marketplace_order_email.sql` înregistrează evenimentul de e-mail în aceeași tranzacție cu noua comandă. Coada livrează notificarea, iar verificarea orară recuperează evenimentele în așteptare. Un rezultat incert rămâne pentru reconciliere.
- D1 local a aplicat ambele migrări și a trecut verificarea cheilor externe. La publicare trebuie aplicate în ordine înaintea Workerului. Livrarea într-o căsuță poștală reală și evaluarea NETOPIA rămân de verificat după publicare.
- Verificările locale au trecut pentru TypeScript, lint, 564 de teste în 91 de fișiere, build, verificarea bindingurilor de producție și `cf:deploy:dry`. Browserul a parcurs retragerea, descărcarea confirmării, formularul din landing, secțiunile dashboardului și deschiderea comenzii din link la 390 și 1440 px. Autentificarea, catalogul și coșul au fost verificate pe aceleași dimensiuni. Paginile de retur și lista comenzilor încap și la 320 px.

## Pregătirea publicării fluxurilor comerciale — 11 noiembrie 2026

- Verificări de producție pentru Stripe, ramburs, Trendyol, Oblio și schema D1, plus recuperarea Stripe când webhookul întârzie. [Pașii de publicare și dovezile](handoff/2026-11-11-commerce-release-preflight.md).

## Facturi marketplace și eMAG RO — 11 noiembrie 2026, local

- Factura PDF Oblio, emiterea explicită, imprimarea și documentele de expediere sunt în fișa comenzii. Trendyol folosește upload multipart și eticheta FAN a platformei. eMAG 3P importă comenzi, sincronizează inventarul intern pe SKU și atașează factura prin API. Migrare append-only **0096**; fără activare sau operații fiscale reale. [Handoff, probe și pași de activare](handoff/2026-11-11-marketplace-fiscal-sync.md).

## Politica de confidențialitate — 11 noiembrie 2026

- Informare reorganizată cu operatorul spre final, fără sediu/mențiune TVA, cuprins accesibil, fonturi locale, scopuri și temeiuri, drepturi și referințe primare. Corectate sesiunea, conectarea și analiza/AI față de implementarea curentă. Fără migrare sau schimbări comerciale. [Surse, probe, limite juridice și receipt](handoff/2026-11-11-privacy-policy.md).

## Galerie foto și secțiuni recuperabile — 11 noiembrie 2026

- Eroarea globală a fost reprodusă prin indisponibilitatea modulului de galerie; există și un URL de build anterior care răspunde 404. Galeria critică nu mai este lazy, folosește modalul Radix cu focus/scroll restaurate, iar modulele opționale au protecție locală și recuperare. [Cauză, modificări, probe și receipt](audits/product-gallery-20261111.md). Fără migrări sau schimbări ale datelor comerciale.

## Tratarea refuzurilor API media — 10 noiembrie 2026

- Probele de după consolidare au identificat refuzuri asincrone care deveneau 500 în dispatcherul media. Corecția `return await` păstrează răspunsurile 401/403 și acoperă șapte rute/metode cu 14 regresii, fără schimbarea autentificării sau permisiunilor. [Raportul și receipt-ul releaseului](audits/audio-20261110/report.md) separă republicarea inițială de corecția finală.

## Consolidare cinci înregistrări audio — 10 noiembrie 2026

- Pisicuță și Lună, Halloween, Intro Harry Potter WB, Winter Is Coming și Sunshine sunt active public și în dashboard, fiecare 15 s. Manifestul media, preflight-ul de release și inventarul worktrees sunt în [raportul consolidat](audits/audio-20261110/report.md). Fișierele sunt în R2 și configurațiile în D1; acest commit adaugă documentația, iar receipt-ul PR-ului consemnează republicarea exactă și verificările finale. Ciornele independente din alte worktrees rămân separate.

## Audio Pisicuță și Lună — 10 noiembrie 2026, publicat și verificat

- Înregistrare reală activă în Test Drive și dashboard, 15 s/−18,04 LUFS. Corecție upload R2 și eliminarea tăierii fixe la 12 s; 535 teste, CI, build/dry-run trecute. Worker `59a52a7f-3d56-4688-a159-f194be92500a`, sursă runtime `06cabaf`, fără migrare. Redarea publică și administrativă, Range 206 și viewportul mobil sunt verificate. [Probe și starea publicării](handoff/2026-11-10-kitten-audio.md).

## Trendyol RO — 10 noiembrie 2026, release PR #99

- Conector Order V2/stream, comenzi în registrul comun, inventar, documente FAN, preview nefiscal, șase categorii de decont și coadă pe infrastructura Free existentă. Profilul și credențialele existente sunt salvate criptat live; citirile oficiale sunt verificate. Livrarea runtime-ului, migrarea **0095** și verificarea comenzii reale se urmăresc în receipt-ul final din [PR #99](https://github.com/AvyronTech/cutiutamagica/pull/99). Stocul fizic CM-KITTEN a fost confirmat de administrator, nu dedus. Fără facturi/AWB/plăți noi. [Flux, teste, diferența ramburs/facturare și activarea](handoff/2026-11-10-trendyol-sync.md).

## Reverificare și republicare producție — 9 noiembrie 2026

- Bază `889ba3da57e79b419822fbf1a4e9ef47dbb75f78`: `main` și `codex/cutiuta-cloudflare-final` sunt sincronizate; PR #94–#97 sunt integrate/închise. Runtime-ul verificat înaintea acestei republicări este `d7134c9`, Worker `82c4007f-5926-4dd0-9f43-33800f4289e2`, 100% trafic, D1 **94**, fără migrații restante. Codul aplicației din `889ba3d` este identic cu cel publicat; diferențele ulterioare sunt documentație.
- Intrările „local” de mai jos sunt **instantanee istorice**, înlocuite pentru starea livrării de [releaseul verificat](handoff/2026-11-09-production-release.md). MFA/Access nu sunt activate; limitările financiare, de furnizori și CPU Free rămân explicit documentate.
- Această rundă repetă typecheck, testele, lint, securitate/dependențe, build și dry-run, apoi publică din nou sursa validată și verifică domeniile, API-ul, SEO și UI desktop/mobil. Rezultatele și receipt-ul Cloudflare sunt în [reverificarea releaseului](handoff/2026-11-09-production-recheck.md) și PR-ul aferent.

## Audit e-commerce de securitate și calitate — 9 noiembrie 2026, local

- Loturile de securitate PR #93 și storefront `19cbf5a` reunite local; limite upload/XLSX, AVYRON numai statistici aprobate cu verificare la execuție, alerte refund și CI fixat la SHA. **489 teste, 19 probe HTTP, SEO38, build/dry-run trecute; schema94 numai local.** Producția rămâne91; fără MFA, tranzacții reale, modificări comerciale sau deploy. [Raport, matrice ASVS și riscuri rămase](handoff/2026-11-09-ecommerce-security-audit.md).

## Audit SEO, UX, formulare și consimțământ — 8–9 noiembrie 2026, local

- Ramură separată `codex/storefront-audit-20261108`, din `dc0006e`; PR #93 de securitate este păstrat separat. Audit tabelar cu 17 puncte, consimțământ fără prebifare și cu retragere, tracking minimizat, cereri JSON finite, recuperarea fotografiei fără recenzie duplicată și corecții de semantică/focus. 429 teste și 45 probe responsive trecute; audit SEO live 38 URL-uri fără probleme în criteriile SEO verificate. Textele juridice și două probe vizuale rămase sunt marcate explicit. **Fără push/deploy, migrare, MFA sau schimbări de conturi.** [Raport, probe și limite](audits/storefront-20261108/report.md).

## Securitate și acces — 8 noiembrie 2026, staging local

- Audit în 15 activități, sesiuni/cookie-uri, RBAC server, protecție API, identități AI și backup v2 privat, cu modul și teste reutilizabile. **MFA/passkeys numai în pregătire; Access/WAF neactivate; nicio schimbare a conturilor sau producției.** Migrări append-only 0092 și 0093 numai local. [Audit, verificări și pașii externi](handoff/2026-11-08-security-hardening.md).

## Indexare Google completă — 8 noiembrie 2026, confirmată

- **38/38 URL-uri canonice inspectate individual și indexate**, inclusiv toate cele 7 produse și cele două ghiduri rămase, „Cadouri mici” și „Pentru soră”. Ambele au trecut testul live, solicitările au fost acceptate, apoi inspecția indexului a confirmat indexarea efectivă. Audit SEO live fără probleme; patru sitemapuri Succes, zero probleme critice Product/Merchant/breadcrumbs/HTTPS, fără acțiuni manuale sau probleme de securitate. **Numai documentație, fără schimbare de runtime.** [Probe, inventar și raportul agregat vechi](handoff/2026-11-08-complete-google-indexation.md).

## Release consolidat — 8 noiembrie 2026, verificat live

- PR #90 și #1 integrate; toate cele patru commituri locale și corecția de livrare omisă sunt incluse. Worker **8d51b7d8-d05a-4486-897f-aa691476c00e**, sursă **2ade5f0**, distribuit 100%; D1 **91**, 10/10 coduri produse și variante, FK curat, fără migrații rămase. **415 teste CI**, SEO live 38 URL-uri fără probleme, probele 1102 răspund corect, loginul normal și UI desktop/mobil verificate. [Release, reconciliere și limite](handoff/2026-11-08-production-consolidation.md).

## Audit final magazin, dashboard și SEO — 7–8 noiembrie 2026, local

- Catalog SSR comun pe cerere, pagini informative mai ușoare, încărcare separată a API-ului și serviciilor, cache privat explicit pentru cont/checkout, sincronizare comună a fișelor/stocurilor și corecții de contrast/etichete/titluri. **413 teste, 76 probe publice și 60 administrative** trecute. GSC confirmă acum Halloween indexat; două ghiduri mai așteaptă. Live au fost reconfirmate răspunsuri **1102/503** pe șase probe auxiliare; efectul optimizărilor în producție nu este încă verificat. Fără push/deploy; migrarea 0091 anterioară rămâne necesară la release. [Audit, probe și limite](handoff/2026-11-07-final-store-dashboard-audit.md).

## Coduri produse și dashboard compact — 7 noiembrie 2026, local

- Migrare append-only **0091**: cod intern permanent pe produs și referință comercială proprie pe variantă, generate atomic, fără schimbarea SKU/GTIN existente. Registru în tabele, exporturi, panouri Coduri/Etichete/Trasabilitate și căutare comună în Produse/Stocuri. Spații comune compacte; 30 destinații admin verificate desktop/mobil, 407 teste și verificările de build trecute. **Aplică 0091 înainte de cod la release. Fără push/deploy/migrare remote.** [Implementare, probe și limite](handoff/2026-11-07-product-code-registry.md).

## Cont client, acces și lansare — 7 noiembrie 2026, local

- Comenzi primele, secțiuni separate, formulare păstrate între ele, profil editabil limitat la numele propriu, beneficii/calendar/portofel organizate și contrast corect. Cererile vechi rămân disponibile, atelierul nelansat este închis și pe server; notele interne nu sunt trimise clientului. 403 teste, 18 verificări responsive și toate comenzile de validare trecute. Loginul live a fost blocat de 1102; verificarea autentificată completă este DEMO locală. **Fără push/deploy, plan plătit sau modificări ale conturilor administrative.** [Scop, probe și limite](handoff/2026-11-07-customer-launch-ux.md).

## GSC, SEO și compatibilitate — 7 noiembrie 2026, local

- 7/7 produse reinspectate și indexate, patru sitemapuri Succes, validările Merchant pentru livrare/retur/audience reușite cu zero afectate. Trei ghiduri încă așteaptă Google; cererea Halloween a fost acceptată acum. Audit public extins fără probleme, acces din tastatură și linkuri utile în fișa de produs, 391 teste și toate verificările locale trecute. **Fără push sau deploy, la cererea administratorului.** [Scop, probe și limite](handoff/2026-11-07-seo-compatibility.md).

## Statistici și trafic — 5 noiembrie 2026

- Secțiune comună cu Sinteză, Vânzări și produse, Trafic și conversii, Surse și conexiuni; perioade 7/30/90 zile în URL și compatibilitate cu vechiul Trafic. Financiar folosește aceeași agregare, separat pe monede. Date Google/activitate/comenzi distincte, fără profit sau conversii presupuse; rapoartele se invalidează după modificările operaționale. Fără migrare sau activare externă. [Definiții, probe și limite](handoff/2026-11-05-statistics-traffic.md).

## Spații administrative unificate — 5 noiembrie 2026

- Identificare/etichete/coduri QR, Rețele sociale/postări și Stocuri/aprovizionare au fiecare un singur spațiu cu file. Contextele produs/cont/comandă și formularele se păstrează, interogările ascunse sunt oprite, iar adresele vechi redirecționează. Cutiuțe Personalizate este noua denumire; Promoții, Newsletter și E-mail și rapoarte sunt în Operațiuni. Fără migrare sau activare de furnizori. [Implementare, verificări și limite](handoff/2026-11-05-unified-admin-workspaces.md).

## Stocuri și navigare prioritară — 5 noiembrie 2026

- Corecția miniaturilor din Stocuri folosește aceeași mapare media legacy și fotografiile reale din catalog. Principal: Prezentare generală → Facturare → Livrare → Financiar → Retururi, fără dublurile din Operațiuni. Fără migrare sau schimbări de cantități, conturi ori costuri. [Scop, continuitate și verificări](handoff/2026-11-05-inventory-navigation.md).

## Fișe de produs și prima livrare gratuită — 5 noiembrie 2026

- Structură compactă comună, galerii 12/5 s, audiție sub comandă, panouri pliabile, recomandări automate fără săgeți și chat exclus de pe produs. Migrare append-only 0090 pentru transport gratuit la prima comandă înregistrată a clientului autentificat, verificată și revendicată atomic pe server. [Matricea verificărilor și regulile](handoff/2026-11-05-product-page-compact.md).
- Contul normal de test solicitat ulterior de administrator este creat; datele lui rămân în conversație. Testul live a identificat incompatibilitatea PBKDF2/SubtleCrypto; implementarea nativă cu fallback portabil @noble/hashes păstrează hashurile la 210.000 de iterații, inclusiv când producția limitează și API-ul Node. Cele 368 de teste și dry-run-ul final trec. Loginul și datele contului au fost confirmate 200 în producție; repetarea a confirmat și întreruperi 1102 la limita CPU Free de 10 ms. Administratorul a ales explicit păstrarea Free și acceptarea limitării. Nu prezenta contul ca accesibil fără întreruperi. Vezi handofful detaliat pentru probe și limitările audiției.

## Audit experiență client — 5 noiembrie 2026

- Separare cache per client și curățare la logout inclusiv pentru cereri în curs, profil de cadouri fără pierderea ocaziilor/temelor, navigare și acces compacte, reîncercări la erori și mesaje corecte în checkout pentru contul conectat. Fără migrare sau modificări ale conturilor administrative, prețurilor ori plăților.
- Fluxurile autentificate au fost verificate desktop/mobil cu un cont DEMO local. Contul reutilizabil a fost ulterior provisionat explicit ca test de administrator; verificarea compatibilității parolei este inclusă în revizia fișelor de produs. [Matricea auditului și limitele](handoff/2026-11-05-customer-account-audit.md).

## Carduri publice compacte — 5 noiembrie 2026

- Etichetele Limited Edition păstrează identitatea ediției, fără numărul de exemplare în carduri, hero, fișa produsului, etichetele accesibile și proprietatea SEO. Datele interne de ediție și stoc nu sunt modificate.
- Caruselul are carduri și introducere mai compacte, atât pentru recenzii reale, cât și pentru ideile editoriale afișate când lipsesc recenziile. Magic Drop folosește margini mobile simetrice de 18 px.
- Verificare UI locală la 320/390 px și desktop 1440 px: fără overflow orizontal, buton Magic Drop încadrat, etichetă fără cantități și adăugare în coș funcțională. Recenziile DEMO au existat doar în baza locală izolată și au fost eliminate după verificare. Capturi: `/Users/niss/.codex/visualizations/2026/11/05/cutiuta-public-cards/`. Typecheck, 356 teste, lint, build și dry run trecute. Fără migrare sau configurare externă nouă.

## Dropshipping asistat — 5 noiembrie 2026

- Releaseul include PR #79 și #80: modulul este în producție, schema D1 89, verificat în Opera. Bugetul și comutatorul Brave sunt comune cu Aprovizionare. Generarea AI se încheie cu o ciornă de verificat; publicarea are propria aprobare pe revizie, fără o coadă AI editorială paralelă. Workers AI rămâne oprit până la confirmarea planului Free, iar catalogul general al websiteului nu este încă extins. Detaliile și versiunile istorice sunt în [DROPSHIPPING.md](DROPSHIPPING.md).

- Ramura `codex/intelligent-dropshipping-20261105`, bază `35babce`, adaugă `/admin/dropshipping` pentru oportunități din orice categorie, oferte și costuri RON verificate, conținut/imagine pe canal, aprobări cu revizie și execuție Opera asistată cu reconciliere. Migrare append-only 0089; fără modificări de conturi/MFA, comenzi ori mesaje externe.
- Skill nou `cutiuta-magica-dropshipping`, canonic în repository și instalat local. Imaginile sunt compuse determinist și păstrate privat; presetul nu certifică acceptarea marketplace. Catalogul propriu rămâne specializat, iar produsele generale nu sunt introduse drept cutiuțe muzicale.
- Integrarea Workers AI este pregătită, implicit oprită până la verificarea planului Free; planul nu a putut fi confirmat din sesiunea Cloudflare disponibilă. Brave și runnerul local rămân neconfigurate; fallbackul asistat Codex/Opera este explicit. [Documentația funcțională și limitele](DROPSHIPPING.md) include verificarea UI desktop/mobil și fluxul sintetic complet, fără publicare externă. Starea producției se verifică separat de preview.
- PR #79 este integrat la `db5a43b`, publicat ca Worker `26fd120c-442e-4ff3-8745-c986552231a5`; migrarea 0089 este aplicată în D1 production (schema 89, fără erori FK). CI: 355 teste. Pagina și starea resurselor sunt confirmate în Opera; API-ul privat respinge accesul anonim, iar auditul SEO public este fără probleme. Ajustarea bugetului Brave comun cu Aprovizionare este verificată separat pe ramura de release; nu activează cheia sau servicii plătite.

## SEO, GSC și trafic — 5 noiembrie 2026

- Inspecția celor 38 de URL-uri confirmă **35 indexate**: toate cele 8 pagini esențiale, toate cele 7 produse și 20/23 pagini Cadouri. Zece cereri noi au fost acceptate; `pentru-sora` și `cadouri-mici` mai așteaptă procesarea, iar Halloween a lovit cota zilnică. Validările Merchant `audience` și retur au reușit; zero elemente invalide. Includerea în AI Google este activă. GSC nu indică probleme recente ale gazdei, dar păstrează un incident istoric de conectivitate.
- PR [#77](https://github.com/AvyronTech/cutiutamagica/pull/77), integrat la `c2357a9`, publicat în Worker `273775de-4d00-480a-a388-122c28509dd7` (100%), livrează date de livrare din D1 (gratuitate condiționată la 300 RON), raportare corectă a activității și a importurilor Google lipsă, dimensiuni de imagini lazy, metadatum mobil și notificări IndexNow explicite pentru pagini modificate. 344 teste și toate verificările obligatorii trec. Fără migrare D1. [Auditul și limitele](handoff/2026-11-05-seo-traffic.md) includ inventarul GSC, măsurătorile de trafic și probele de performanță; producția verificată are health 200/schema 88 și audit SEO cu zero probleme. GSC a pornit validarea shippingDetails la 5 noiembrie; core și produse sunt retrimise cu Succes. IndexNow a primit opt pagini modificate cu HTTP 202 (verificarea cheii în curs). Dashboardul live și paginile modificate sunt verificate desktop/mobil; importul Google rămâne neconectat până la configurarea unei credențiale reale.

## Release GSC și sitemapuri directe — 3 noiembrie 2026

- PR [#75](https://github.com/AvyronTech/cutiutamagica/pull/75) a trecut CI și a fost integrat la `b5631f4ca43a505eab32b900f4407deceb5ce4fa`. Workerul de producție a fost publicat din acel commit ca versiunea `9be91ceb-574a-4bab-8a30-361c009d342f`, distribuită 100% potrivit `wrangler deployments list`.
- Verificare după deploy: `robots.txt` public declară direct `/sitemap-core.xml`, `/sitemap-products.xml`, `/sitemap-guides.xml` și `/sitemap.txt`, toate cele cinci fișiere sitemap publice răspund 200, iar GSC arată „Succes” pentru cele patru surse trimise, cu 8, 7, 23 și 38 URL-uri descoperite. `/api/v1/health` răspunde 200 cu mediul `production` și schema D1 88. `npm run seo:audit:live` a trecut cu 38 URL-uri, 7 produse, 35 imagini, zero pagini orfane și zero probleme. Codul a trecut `typecheck`, 334 teste, `lint`, `build`, `cf:deploy:dry` și CI înainte de merge.
- Ultima inspecție completă a URL-urilor a confirmat 27/38 indexate: toate paginile esențiale și produsele, plus 12/23 pagini Cadouri. Cele 11 ghiduri rămase sunt în [inventarul GSC](handoff/2026-11-03-gsc-guides.md); quota solicitărilor manuale a fost depășită pentru ziua respectivă. Fișierul `/sitemap.xml` rămâne public, dar intrarea lui cu eroare a fost eliminată numai din raportul GSC. Cauza eșecului acelei citiri nu este identificată, iar procesarea paginilor rămase aparține Google. Fără migrare D1.

## GSC și sitemapuri directe — 3 noiembrie 2026, 17:23

- Inspecția URL confirmă **27/38 URL-uri canonice indexate**: 8 pagini esențiale, 7 produse și 12 pagini Cadouri. Unsprezece ghiduri mai așteaptă Google. Patru solicitări noi pentru ghiduri au fost acceptate și toate patru au ajuns în index; următoarea cerere a lovit cota zilnică și nu a fost acceptată.
- Indexul redundant `/sitemap.xml` a fost retras din raportul GSC după eșecul de citire din 3 noiembrie. Cele trei sitemapuri copil și lista text rămân „Succes” și acoperă toate cele 38 de URL-uri. Codul nou nu îl mai declară în `robots.txt`, dar fișierul public rămâne disponibil; auditul SEO și verificările dashboardului au fost aliniate. Vezi [handofful ghidurilor](handoff/2026-11-03-gsc-guides.md) pentru inventar și distincția dintre preluare, solicitare și indexare.

## Progresul indexării ghidurilor — 3 noiembrie 2026

- Reinspecția URL după solicitările acceptate confirmă **7/23 pagini Cadouri indexate**, inclusiv patru noi: Crăciun, Moș Nicolae, Zi de naștere și Aniversare de cuplu. Totalul siteului este **22/38 URL-uri canonice** confirmate individual: 8 pagini esențiale, 7 produse, 7 pagini Cadouri. Secret Santa este acum accesată cu crawlere, dar neindexată; dintre celelalte 15, opt sunt descoperite și șapte încă necunoscute. Sitemapul ghidurilor este „Succes” cu 23 URL-uri; procesarea celor 16 rămase aparține Google. Inventarul exact este în [handofful ghidurilor](handoff/2026-11-03-gsc-guides.md).

## Continuare GSC — 3 noiembrie 2026

- GSC a acceptat cereri individuale pentru cinci ghiduri încă neindexate: Crăciun, Secret Santa, Moș Nicolae, Zi de naștere și Aniversare de cuplu. Confirmarea este de intrare în coada Google, nu de indexare. Ultimul inventar individual rămâne 8/8 pagini esențiale, 7/7 produse și 3/23 ghiduri indexate. Eroarea reCAPTCHA din Opera a fost evitată folosind Safari, unde proprietatea era deja accesibilă.
- `/sitemap.xml` a fost retrimis și acceptat la 3 noiembrie, dar rândul păstrează „Nu s-a putut prelua” fără citire nouă; XML-ul public este valid și preluabil, iar sitemapurile copil și lista text sunt „Succes”. Merchant arată 6 valide, 0 invalide la raportul din 2 noiembrie; validarea avertismentului opțional de retur a început la 3 noiembrie, iar `audience` încă este în validare. Acțiunile manuale și problemele de securitate sunt absente. Detalii în [handofful ghidurilor](handoff/2026-11-03-gsc-guides.md).

## Verificare GSC și conținutul ghidurilor — 3 noiembrie 2026

- Inspecția URL actuală confirmă 8/8 pagini esențiale, 7/7 produse și 3/23 pagini de ghid indexate. Celelalte 20 de ghiduri sunt descoperite sau necunoscute; un test live confirmă că un ghid poate fi indexat. Hubul `/cadouri` este indexat, dar ultima accesare Googlebot a fost pe 20 octombrie. Solicitarea pentru un ghid nou a fost respinsă prin cota zilnică GSC.
- PR #71, din `e39cc26b`, corectează promisiunile neactuale despre configuratorul de personalizare, actualizează `lastmod` pentru cele 23 de pagini de ghid și păstrează toate legăturile și URL-urile existente. A fost integrat la `05f51d5`; versiunea Worker `087b9d2f-3408-45ce-9c47-bc094f4a2b85` este distribuită 100%. GSC a citit sitemapul retrimis pe 3 noiembrie cu „Succes” și 23 de pagini. Fără migrare D1. `typecheck`, 334 teste, `lint`, `build`, `cf:deploy:dry`, `diff --check`, auditul SEO live și verificarea vizuală desktop/mobil au trecut. Detaliile, capturile locale și limitele GSC sunt în [handofful dedicat](handoff/2026-11-03-gsc-guides.md).

## GSC și expresii de căutare — 2 noiembrie 2026

- Inspecția GSC individuală confirmă acum **7/7 produse publicate indexate**. One Ring și Pirații din Caraibe au fost preluate cu succes de Googlebot pentru smartphone la 02:05 și au canonic propriu. GSC a acceptat cererile de indexare pentru ambele înainte ca noul status să devină vizibil. Validarea avertismentului vechi `audience` este începută; încă nu este finalizată.
- Cele trei sitemapuri copil și lista text sunt citite cu succes pentru 38 URL-uri. Indexul `/sitemap.xml` păstrează „Nu s-a putut prelua”, dar testul live Google din 2 noiembrie arată crawl permis și preluare reușită. Cauza raportului rămâne nedemonstrată. `robots.txt` declară acum și sitemapurile copil direct.
- PR #68 a integrat ramura `codex/gsc-merchant-return-20261102` în `codex/cutiuta-cloudflare-final` la `bcc807a`. Schimbările includ schema de retur Offer/OnlineStore, textul SEO al catalogului și paginii despre mecanism, `lastmod` pentru paginile modificate și migrarea append-only 0088 pentru descrierile factuale ale celor șapte produse. Migrarea este aplicată în D1 production, iar codul a fost publicat în Worker; verifică versiunea curentă în Cloudflare după fiecare deploy. Auditul, sursele, expresiile, verificările live și limitele GSC sunt în [handofful dedicat](handoff/2026-11-02-gsc-remediation.md).
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry`, `git diff --check` și proba SQLite izolată a migrării 0088 au trecut. Auditul SEO live a găsit 38 URL-uri canonice, șapte produse și zero probleme. La 390 px și 1440 px, catalogul afișează noul text fără overflow orizontal. GSC a acceptat solicitările pentru șase pagini de bază încă neindexate, dar cota zilnică a oprit solicitarea pentru ghidul de Crăciun; procesarea Google rămâne în așteptare.

## Verificare Search Console — 2 noiembrie 2026

- Scop: audit GSC după deblocarea Mac-ului, fără modificări de cod sau migrații. Bază `d848b54` pe `codex/cutiuta-cloudflare-final`; ramura de documentare `codex/gsc-verification-20261102`.
- În proprietatea `sc-domain:cutiutamagica.eu`, `/sitemap-core.xml` are „Succes”, 8 pagini, citit azi; `/sitemap-products.xml` are „Succes”, 7 pagini, citit azi; `/sitemap-guides.xml` are „Succes”, 23 pagini, citit 31 octombrie; `/sitemap.txt` are „Succes”, 38 pagini, citit 1 noiembrie. `/sitemap.xml` a fost retrimis azi, dar rămâne „Nu s-a putut prelua”, tip necunoscut, fără detaliu tehnic în GSC. Sitemapurile copil și text asigură descoperirea celor 38 de URL-uri; eroarea indexului XML nu dovedește blocarea lor.
- Inspecție individuală: Hedwig, Winter Is Coming, Pisicuța și Luna, Halloween și You Are My Sunshine sunt „Adresa URL este pe Google” și „Pagina este indexată”. One Ring și Pirații din Caraibe sunt „Google nu cunoaște adresa URL”; raportul agregat de pagini este încă actualizat doar până la 23 octombrie. Testul live One Ring a confirmat „Pagina poate fi indexată”, cu Product și Merchant valide, fără probleme critice. Testul live Pirații a rămas blocat în GSC și a fost anulat. Cererea de indexare pentru One Ring a eșuat în GSC cu mesajul „Am întâmpinat o problemă la trimiterea solicitării”; consola afișa și „Nu s-a putut realiza conexiunea la serviciul reCAPTCHA”. Nu există confirmare că cererea a intrat în coada Google.
- Raportul agregat are 7 pagini indexate și 2 neindexate la 23 octombrie; cele două sunt `/favicon.ico` („Accesată cu crawlere – nu este indexată”) și `/produse?q={search_term_string}` (alternativă canonică), nu produse. Rapoartele structurate, actualizate la 31 octombrie, au 5 fragmente de produs valide și 5 înregistrări Merchant valide, zero invalide. Avertismentele opționale privesc review/aggregateRating pe 3 elemente, shippingDetails și hasMerchantReturnPolicy în Offer pe 5, audience pe 3 pagini accesate ultima oară între 17–20 octombrie. Nu inventa recenzii sau costuri fixe de livrare; verifică recrawlul înainte de a modifica markupul actual. Politica de retur este deja declarată la nivel OnlineStore.
- HTTPS: 9 URL-uri HTTPS, zero non-HTTPS și nicio problemă în ultimele 90 de zile, raport actualizat 1 noiembrie. Core Web Vitals nu are încă suficiente date reale nici pe mobil, nici pe desktop; absența unui raport nu este un scor bun. În ultimele 3 luni, Performanță afișează 93 de afișări și 1 clic; „lumanare botez handmade” are 3 afișări, zero clicuri, toate pentru pagina principală. În codul curent nu apare o ofertă de lumânări; o mențiune despre lumina lumânării există ca alt pentru fotografia unui produs, nu pe pagina principală. Nu crea pagini sau produse fictive pentru acea interogare.
- `npm run seo:audit:live` a trecut din nou: 38 URL-uri canonice, 7 produse, 5 produse în feedul Merchant, 35 imagini, zero pagini orfane și zero probleme detectate. Urmează reverificarea GSC după recitire, în special pentru cele două produse necunoscute și indexul XML. Nicio confirmare GSC nu garantează poziția sau apariția la o anumită căutare.
- Fișiere modificate: `docs/AGENT_HANDOFF.md` și `docs/PROJECT_CONTINUITY.md`; zero migrații, fără schimbări vizuale sau capturi necesare. Verificări: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `npm test -- --maxWorkers=2` (334/334) au trecut. Prima rulare `npm test` fără limitarea workerilor a fost întreruptă după două timeouturi în timpul a două builduri concurente; reluarea izolată a trecut.

## Reverificare SEO live — 31 octombrie 2026

- Auditul public curent și noul `npm run seo:audit:live` confirmă 38 URL-uri canonice în indexul XML și lista text: 7 produse, 23 ghiduri și 8 pagini esențiale. Fiecare răspunde 200, cu title și description unice, H1, canonical propriu, robots de indexare și imagine socială; produsele au Product/Offer JSON-LD. Nu există pagini din sitemap fără legături interne.
- Cele trei sitemapuri copil se parsează, 35 imagini distincte din XML răspund 200 cu tip imagine, iar feedul Merchant include 5 produse. `robots.txt`, `llms.txt` și toate rutele SEO răspund 200. HTTP și `www` redirecționează permanent spre originea canonică HTTPS. Paginile legale și rutele private verificate au `noindex` și sunt excluse din sitemap.
- Cloudflare răspunde 403 pentru `Python-urllib/3.9` pe sitemapuri și produse, dar 200 pentru cereri de probă cu User-Agent Googlebot, OAI-SearchBot și clientul auditului. Acest test nu confirmă accesul crawlerelor reale de la IP-urile lor. `robots.txt` conține directivele Cloudflare Managed: căutarea este permisă, iar anumite crawlere de antrenare AI sunt excluse.
- Sesiunea Opera cu Search Console nu a putut fi accesată deoarece Mac-ul este blocat. Starea actuală a raportului XML și indexarea fiecărui produs nu pot fi confirmate în această reverificare. Ultima probă GSC din auditul anterior rămâne istorică, nu un rezultat curent. Nu s-au schimbat conținutul public, migrațiile, bindingurile sau secretele. Raportul complet este în [reverificarea SEO](handoff/2026-10-31-seo-live-recheck.md).

## Corecție 2026-10-31 — sediul social scos din suprafețele publice

- Release confirmat: PR #64 a trecut CI și a fost integrat la `7294662a5280c42e47b5d65696c007dec6ee43a5`. Migrarea 0087 a fost aplicată în D1 production; schema este 87, copia din setarea publică lipsește, adresa internă rămâne, iar `foreign_key_check` are zero erori. Workerul `cutiuta-magica-store` rulează versiunea `c28c3494-2ebc-4d02-8448-a244ffab9b70` distribuită 100%; health răspunde 200 cu `production` și schema 87.
- Verificare live: „Termeni de utilizare” la desktop și „Politica de confidențialitate” la mobil nu mai afișează sediul social și nu mai conțin adresa în HTML-ul serializat. Scanarea a 40 de URL-uri publice, incluzând cele două pagini, a găsit zero apariții ale localității, străzii sau etichetei „Sediu social” și zero răspunsuri eșuate. O căutare externă a expresiilor specifice în domeniu nu a întors rezultate; cacheurile motoarelor de căutare nu sunt controlate de deploy.
- La cererea utilizatorului, adresa sediului social nu mai este afișată în blocul comerciantului din „Termeni de utilizare” și „Politica de confidențialitate”. `getPublicSeller` nu mai citește și nu mai serializează `registered_address` către client. Identitatea comercială, CUI, registrul, e-mailul și telefonul rămân.
- Migrarea append-only `0087_remove_public_registered_address.sql` elimină numai copia `registered_address` din setarea `business.legal_entity` marcată publică; `legal_entities.registered_address` rămâne pentru admin și facturare. La confirmarea explicită a utilizatorului, fișierul public al migrației 0050 și testul au fost redactate în versiunea curentă a repository-ului. Versiunile vechi din istoricul Git rămân accesibile fără o rescriere separată a istoricului.
- Ramura `codex/remove-public-registered-address-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `fe940a2`. Fișiere: `src/components/site/LegalPage.tsx`, `src/lib/legal.functions.ts`, migrațiile 0050/0087, testele aferente și documentele de continuitate. `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Capturile locale pentru „Termeni” la 1440×900 și „Confidențialitate” la 390×844 au fost inspectate; adresa lipsește și din HTML serializat, fără overflow.
- Toate migrațiile până la 0087 au fost aplicate cu succes într-o bază D1 locală izolată: schema 87, fără copia publică. Baza D1 locală preexistentă este în urmă cu patru migrații și reluarea 0084 întâlnește un șablon e-mail duplicat; nu a fost modificată prin această încercare.

## Corecție 2026-10-31 — invitația imediat sub identitatea magazinului

- Release confirmat: PR #62 a trecut CI și a fost integrat la `df956f42b1514dc3b9b36cc4c4e0f18aa593d5eb`. Workerul `cutiuta-magica-store` a fost publicat din această revizie ca versiunea `33a29c78-b191-4e1a-b6e3-a934e2c3a970`, distribuită 100%. `/api/v1/health` răspunde 200 cu `production` și schema D1 86.
- Verificare live pe `cutiutamagica.eu` la 390×844: invitația este succesorul imediat al descrierii din grupul siglei și apare vizual înaintea contactelor; cele trei grupuri de navigare sunt pe același rând, fără overflow orizontal. Captura mobilă live a fost inspectată în Chrome DevTools. Nu au fost trimise mesaje sau plasate comenzi.
- La cererea utilizatorului, blocul „O melodie poate spune atât de mult. / Alege amintirea pe care o vei dărui. / Găsește cutiuța potrivită” este mutat imediat după „O cutiuță din lemn, o manivelă și o melodie pentru cineva drag.”, în același grup cu sigla Cutiuța Magică. Pe mobil, contactele urmează după invitație; cele trei grupuri de navigare rămân pe un singur rând.
- Ramura `codex/footer-invitation-under-brand-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `5d97529`. Fișiere: `src/components/site/Footer.tsx`, `src/styles.css`, acest handoff și `docs/PROJECT_CONTINUITY.md`. Fără migrare D1 sau schimbări de destinație a linkurilor.
- Verificare locală Chrome DevTools la 390×844, 320×700 și 1440×900: blocul invitației este succesorul imediat al descrierii în DOM; pe mobil este și vizual înaintea contactelor. Cele trei titluri de navigare au aceeași poziție verticală și nu există overflow orizontal. Capturile mobil și desktop au fost inspectate direct. `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut.

## Corecție 2026-10-31 — sigla la începutul subsolului, trei grupuri pe un rând

- Release confirmat: PR #60 a trecut CI și a fost integrat la `ea84e3658e07ec3594744ee877206f4850aadf36`. Workerul `cutiuta-magica-store` a fost publicat din această revizie ca versiunea `5c6b02d9-d16d-471b-8dd9-ba26fcaa8a19`, distribuită 100% pe domeniile configurate. `/api/v1/health` răspunde 200 cu `production` și schema D1 86.
- Verificare live pe `cutiutamagica.eu`: sigla este primul element al subsolului, cele trei grupuri încep pe aceeași linie la 320, 390 și 1440 px, iar lățimea documentului rămâne în viewport. La 390 px subsolul măsoară circa 715 px; la 1440 px circa 451 px. Captura mobilă live a fost inspectată în Chrome DevTools. Nu au fost plasate comenzi sau trimise mesaje.
- La cererea utilizatorului, corecția înlocuiește aranjarea subsolului din PR #56: sigla și numele Cutiuța Magică revin la început, urmate de contactele pentru întrebări, comenzi și telefon. „Alege cutiuța”, „Comanda ta” și „Informații” stau în trei coloane pe același rând și pe mobil; invitația spre catalog rămâne mai jos.
- Ramura `codex/footer-correction-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `7b9f41f`. Fișiere: `src/components/site/Footer.tsx`, `src/styles.css`, acest handoff și `docs/PROJECT_CONTINUITY.md`. Fără migrare D1, schimbare de destinație a linkurilor sau configurare externă.
- Verificare vizuală locală în Chrome DevTools: la 390×844, cele trei titluri au aceeași coordonată verticală, subsolul măsoară circa 715 px și pagina nu depășește 390 px; la 320 px titlurile rămân pe un rând fără overflow; la 1440×900, titlurile sunt pe același rând, subsolul măsoară circa 451 px și pagina nu depășește 1440 px. Capturile mobil și desktop au fost inspectate direct.
- `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Prima rulare simultană a testelor și celor două builduri a produs timeouturi și a amestecat directorul `dist`; rerularea secvențială a testelor și a verificării de deploy a trecut.

## Handoff 2026-10-31 — ordinea secțiunilor landing și calendar compact

- Release confirmat: PR #58 a trecut CI și a fost integrat la `e87df051df966a1066a9dd0c839997f5a803197f`. Workerul `cutiuta-magica-store` a fost publicat din acest commit ca versiunea `8ff7cf32-3f4d-473d-bb11-9c87c2436f5f`, distribuită 100%; `/api/v1/health` răspunde 200 cu `production` și schema D1 86.
- Verificare live: pe pagina principală, calendarul este înaintea Magic Drop și cardul „Despre noi” stă între „Urmărește-ne” și „Contactează-ne”. Există un singur memento demonstrativ; CTA-urile duc la `/cont?mod=creare`, `/cont` și `/despre-noi`. Calendarul are circa 286 px la 1440 px și 454 px la 390 px, fără overflow orizontal. Nu s-au creat conturi sau trimis notificări.
- Scop: cardul „Despre noi” este acum între „Urmărește-ne” și „Contactează-ne”. Magic Drop urmează imediat după „Calendarul cadourilor”. Calendarul păstrează CTA-ul de creare a contului și canalele opționale, dar afișează un singur exemplu de memento, fără caruselul și listele repetitive; secțiunea este mai scurtă și nu pornește animația continuă a caruselului.
- Ramura `codex/landing-section-order-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `4c285c0`. Fișiere: `src/routes/index.tsx`, `src/components/site/{ConnectSection,GiftCalendarSpotlight}.tsx`, `src/styles.css`, acest handoff și `docs/PROJECT_CONTINUITY.md`. Fără migrare D1 sau configurare externă.
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Capturile paginii locale la 390×844 și 1440×900 au fost inspectate în Chrome DevTools: ordinea DOM este corectă, calendarul are circa 454 px mobil / 286 px desktop, iar lățimea paginii încape în viewport. CTA-urile existente au rămas legate la `/cont` și `/despre-noi`; nu s-au creat conturi ori notificări.

## Handoff 2026-10-31 — subsol clar și compact

- Release confirmat: PR #56 a trecut CI și a fost integrat la `13a15c92f3b23aa5d751268a2a049ed2a83da1c7`. Workerul `cutiuta-magica-store` a fost publicat din acest commit ca versiunea `f88feb30-e9ec-4be4-a8a4-81eceee1eb68`, distribuită 100%. `/api/v1/health` răspunde 200 cu `production` și schema D1 86.
- Verificare live după deploy: subsolul paginii principale are circa 513 px desktop și 1049 px la 390 px mobil, fără overflow orizontal. DOM confirmă contactul și comenzile înaintea invitației, marca la final, trei legături `mailto`/`tel` corecte, fără decorul animat. În „Contactează-ne” rămân WhatsApp, Telefon și Email; Messenger lipsește. Nu au fost trimise mesaje sau plasate comenzi.
- Scop: subsolul comun începe cu navigarea și un grup separat pentru întrebări, comenzi și telefon; invitația „O melodie poate spune atât de mult” este mai jos, într-o bandă discretă, iar ultimul rând conține marca Cutiuța Magică, copyrightul și creditul secundar AVYRON. Decorul animat al vechiului footer nu se mai montează. Messenger a fost eliminat numai din „Contactează-ne”; WhatsApp, telefonul și e-mailul rămân.
- Ramura `codex/footer-clarity-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `cc2dfeb`. Fișiere: `src/components/site/{Footer,ConnectSection}.tsx`, `src/styles.css`, `docs/AGENT_HANDOFF.md` și `docs/PROJECT_CONTINUITY.md`. Nu există migrare D1 sau configurare externă.
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (334/334), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Capturile desktop 1440×900 și mobil 390×844 au fost inspectate în Chrome DevTools pe pagina locală; subsolul are circa 513 px desktop și 1049 px mobil, fără overflow orizontal. Toate linkurile de navigare și cele trei contactări rămân în DOM; Messenger lipsește. Nu au fost testate trimiteri de mesaj sau comenzi.

## Handoff 2026-10-31 — pagină de produs compactă și conversie

- Release confirmat: PR #54 a trecut CI și a fost integrat la `3dbf6f5501e64b338b246f427efbee2dcebf0388`. Workerul `cutiuta-magica-store` a fost publicat din acest commit ca versiunea `c9fcbacb-5a8c-499b-aefb-47ff7a5b7621`; `wrangler deployments list` o arată distribuită 100% pe domeniile configurate. `/api/v1/health` răspunde 200 cu `production` și schema 86.
- Verificare publică după deploy: pagina „Winter Is Coming” afișează doar WhatsApp, Telegram, Email, SMS și Facebook în lista de canale, detaliul tematic „Un semn din Nord pentru fanii legendelor”, un FAQ separat și „Dincolo de capac” în articolul produsului. La 390 px nu există depășire orizontală; cardul de distribuire are circa 159 px, iar „Idei de dăruit” circa 463 px. Captura mobilă a fost inspectată în Chrome DevTools. „Comandă acum” a fost verificat prin adăugare în coș numai local; nu a fost plasată o comandă live.
- Scop: paginile tuturor celor zece modele. Ramura `codex/product-page-conversion-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `f17e3de`. Distribuirea afișează nativ, WhatsApp, Telegram, Email, SMS și Facebook; X, Bluesky, Pinterest și LinkedIn au fost eliminate. CTA-ul din fișa produsului spune „Comandă acum” numai după ce produsul curent este în coș.
- Cardul cantității, badge-ul ediției limitate, distribuirea, ideile de cadou, FAQ și spațiile dintre secțiuni au fost compactate. „Dincolo de capac” se află în articolul despre produs, separat de FAQ. Detaliile generice de vârstă devin formulări tematice pentru fiecare dintre cele zece modele. Contrastul mesajului audio indisponibil și al linkului spre catalog a fost îmbunătățit.
- Fișiere: `src/components/site/{LimitedEditionBadge,ProductDiscovery,ProductShare}.tsx`, `src/lib/{product-detail-highlights,product-share,product-share.test}.ts`, `src/routes/produs-cutiuta-muzicala-{$slug}.tsx`, `src/styles.css`, acest handoff și `docs/PROJECT_CONTINUITY.md`. Fără migrare D1 sau configurare externă.
- Verificări: typecheck, 334/334 teste, lint, build, `cf:deploy:dry` și `git diff --check` au trecut. Capturile vizuale au fost inspectate în sesiunea Chrome DevTools la 390×844 și 1440×900, pe produsul HP Keeper cu date temporare exclusiv în D1 local; datele locale au fost restaurate și verificate. Pe mobil, cardul cu idei de cadou a scăzut de la circa 1456 px în versiunea live de referință la 463 px în randarea locală; această comparație folosește produse diferite și este orientativă. Nu s-a plasat comandă.
- Indexarea Google, livrarea e-mailurilor, cheia Brave Search și runnerul AI nu sunt demonstrate de această schimbare.

## Corecție production 2026-10-31 — conturi administrative reactivate

- La cererea explicită a administratorului, migrarea append-only `0086_restore_initial_admin_accounts.sql` a anulat suspendarea introdusă de 0085 numai pentru cele două conturi `owner` identificate prin evenimentul `security.initial_admin_suspended`. Nu modifică parole, roluri, setări MFA sau sesiuni.
- D1 production confirmă schema 86, ambele conturi afectate `active`, două evenimente `security.initial_admin_restored` și `PRAGMA foreign_key_check` fără rezultate. `/api/v1/health` răspunde 200 și raportează schema 86. Nu a fost necesar un nou deploy Worker, deoarece schimbarea privește doar D1.
- Testul sintetic a confirmat reactivarea celor două conturi și păstrarea unui alt cont suspendat. Migrarea locală Cloudflare a fost blocată de un istoric local nealiniat la 0084 (`UNIQUE constraint failed: email_templates.code`); această eroare nu a afectat D1 production. Recomandările anterioare de suspendare și MFA sunt retrase pentru acest magazin; experiența de login rămâne cea existentă.

## Release production 2026-10-31 — magazin, SEO și securitate

- PR #50 a integrat schimbările din `codex/admin-dashboard-ux-20261031` la `80a0b752565cd42af43a55fa6cfc52a8c7b631cb`. PR #51 a integrat corecția numelor accesibile pentru distribuirea produsului și documentarea lansării sociale anterioare la `314f2eaa355aefe4cae53911c2983bc6bcb6bc4d`. PR #49, devenit conflictual și duplicat ca documentație, a fost închis după preluarea conținutului în PR #51.
- Migrațiile append-only `0084_transactional_email_templates.sql` și `0085_suspend_unrotated_admin_seeds.sql` au fost aplicate remote, în ordine. D1 production raportează schema 85, cinci șabloane e-mail active, provider principal `resend`, doi administratori `owner` activi și două conturi inițiale suspendate; `PRAGMA foreign_key_check` este curat și nu mai sunt migrații de aplicat.
- Workerul `cutiuta-magica-store` a fost publicat din arborele integrat la versiunea `54c424a2-5b89-42c6-9853-7f3480fa8515`, distribuită 100% pe domeniile configurate. `/api/v1/health` răspunde 200 cu `production` și schema 85; ruta administrativă fără sesiune răspunde 401. `robots.txt`, indexul XML, sitemapul text și `llms.txt` răspund 200. Cele 38 de URL-uri din sitemapurile copil răspund 200, fără `noindex` sau canonical divergent la verificarea live.
- Pagina de produs verificată mobil pe Fast 4G și CPU 4× are LCP 2,09 s și CLS 0 în trasarea de după primul deploy. Auditul Lighthouse după versiunea finală are 56 verificări trecute, zero eșuate și scoruri 100 pentru accesibilitate, bune practici, SEO și agentic browsing. La primul audit, trei canale de distribuire aveau nume accesibile diferite de eticheta vizibilă; PR #51 a remediat acest lucru.
- Validări pentru PR #51: typecheck, 334/334 teste, lint, build, dry run de producție și CI GitHub trecute. Nu s-a plasat o comandă reală și nu s-a trimis un e-mail de probă; acceptarea și livrarea reală în inbox rămân de verificat. Indexarea efectivă în Google nu este dovedită de HTTP 200 sau de sitemap. Cheia Brave Search și runnerul local AI rămân neconfigurate conform stării documentate; constatările P1/P2 din auditul de securitate rămân deschise.

## Pregătire anterioară releaseului 2026-10-31 — cod, e-mail, securitate

- Pe `codex/admin-dashboard-ux-20261031` sunt cele șase commituri locale anterioare pentru sitemap/SEO, dashboard, audit de securitate, paginile de produs și runnerul AI, plus schimbările de e-mail din intrarea următoare. `origin/codex/cutiuta-cloudflare-final` nu avea commituri noi față de baza acestei ramuri la verificare.
- Migrarea nouă `0085_suspend_unrotated_admin_seeds.sql` suspendă conturile cu credențiale inițiale doar când există un `owner` activ cu parola schimbată; revocă sesiunile și scrie audit. În D1 live condiția corespunde la două conturi, iar sesiunea activă este deja pe un cont rotit. Validarea locală a trecut.
- `package.json` și `package-lock.json` actualizează Zod la 4.6.7 și fixează Seroval 1.6.11 / Undici 7.30.1; două adaptări de tipuri sunt în `src/lib/checkout-settings.ts` și `src/server/api/admin-ai-studio.ts`. `npm audit --omit=dev` este zero; auditul complet raportează 14 moderate și zero high/critical.
- Verificări după aceste schimbări: typecheck, 334/334 teste, lint și `npm run cf:deploy:dry` au trecut. Buildul simplu și verificarea live urmează în această etapă de release. Nu considera aceste pregătiri drept dovadă de deploy sau de livrare în inbox.

## Handoff 2026-10-31 — Resend și e-mailuri tranzacționale

- Scop: audit read-only al transportului de producție și pregătirea mesajelor pentru comenzi, expediere și retururi. Ramura locală `codex/admin-dashboard-ux-20261031` pornește din `origin/codex/cutiuta-cloudflare-final`; starea Git era curată înaintea acestui lucru. Detaliile și limitele sunt în `docs/EMAIL_DELIVERY_2026-10-31.md`.
- În producție, cheia `resend` este prezentă criptat și verificată istoric, dar transportul principal este încă Cloudflare. Jurnalul arată refuzuri `E_RECIPIENT_NOT_ALLOWED` și o acceptare Resend pentru e-mailul unei comenzi la 22 octombrie. DNS public are DKIM/CNAME Resend; inventarul Cloudflare Email Sending a fost refuzat de tokenul Wrangler (`Authentication error 10000`). Nu s-a verificat livrarea actuală în inbox.
- Migrarea append-only `0084_transactional_email_templates.sql` adaugă trei șabloane păstrând editările existente și schimbă transportul principal în Resend numai dacă cheia verificată și refuzul Cloudflare sunt prezente. Codul folosește Queue pentru expediere și retururi, evită fallback între furnizori la rezultate incerte și arată acceptarea API cu formulare corectă în Centru e-mail.
- Fișiere: `cloudflare/d1/migrations/0084_transactional_email_templates.sql`, `src/server/integrations/resend.ts`, `src/server/queue/commerce-consumer.ts`, `src/server/api/commerce.ts`, `src/lib/{admin.functions,email-contracts,email.functions}.ts`, `src/admin/pages/EmailHub.tsx`, `src/server/{email-center,growth}.test.ts`, documentul de audit, continuitatea și acest handoff. Migrarea a fost executată numai în D1 local; cinci șabloane au fost confirmate.
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (333/333, 60 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Nu există capturi noi desktop/mobil: Mac-ul a fost blocat și automatizarea UI nu l-a putut debloca; testele acoperă contractele și scenariile de fallback, nu livrarea reală.
- Nu s-au făcut push, PR, merge, deploy, migrare remote, schimbări DNS ori trimiteri reale. Sunt necesare aprobarea de release, testul către contul administratorului și verificarea `Delivered` în Resend. Webhookurile de livrare și un outbox durabil pentru eșecul simultan Queue + fallback rămân lucrări distincte înainte de a revendica livrare end-to-end garantată.

## Handoff 2026-10-31 — AI intern și inventar Cloudflare Free

- Scop: audit live read-only al Workers AI, studioului AI local și resurselor Cloudflare, plus corecții locale pentru disponibilitatea modelului și consumul D1. Raportul complet este în `docs/AI_CLOUDFLARE_RESOURCE_AUDIT_2026-10-31.md`; instrucțiunile runnerului sunt în `docs/AI_CONTENT_STUDIO.md`.
- Producție: asistentul public are 7 răspunsuri AI trimise istoric, ultimul la 20 octombrie; studioul Ollama/ComfyUI are toate profilurile `setup_required`, zero heartbeat și zero lucrări. Secretul `AI_STUDIO_RUNNER_HMAC_SECRET` lipsește din Worker, iar pe computerul local nu rulează Ollama/ComfyUI. D1 și Queues au fost citite cu succes; o imagine publică aprobată din R2 a răspuns HTTP 200; inventarul administrativ KV/R2 a primit `Authentication error 10000` din tokenul Wrangler actual, deși bindingurile există în configurație și dry run. Nu s-a executat inferență live.
- Runnerul verifică modelul exact `qwen3:8b` și sintaxa de bază a workflow-urilor înainte de a anunța capabilități. `npm run ai:runner -- --check` oferă diagnostic fără secret și fără generare. Heartbeatul implicit este la două minute, iar coada este verificată tot mai rar în repaus; nonce-urile expirate se curăță la heartbeat. Testul Workerului acoperă refuzul activării când modelul selectat nu corespunde profilului.
- Fișiere modificate: `AGENTS.md`, `scripts/ai-studio-runner.mjs`, `src/server/api/admin-ai-studio.ts`, `src/server/ai-content-studio.test.ts`, documentele AI, `docs/PROJECT_CONTINUITY.md` și acest handoff. Fără migrare D1 sau schimbare vizuală; capturi desktop/mobil nu se aplică. Au trecut `npm run ai:runner -- --check`, `npm run typecheck`, `npm test` (330/330, 60 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check`. Configurarea secretului, instalarea modelelor, activarea live și proba end-to-end rămân pași separați. Nu s-au făcut push, PR, merge, deploy ori migrare remote.

## Handoff 2026-10-31 — pagini de produs mai fluide

- Scop: toate paginile de produs. Fotografia principală este afișată fără animația inițială Framer Motion, lightboxul se încarcă la deschidere, decorul atmosferic și mișcările continue din zona produsului au fost reduse, iar fotografia decorativă blurată de sub produs a fost eliminată. Caruselul de recenzii lucrează automat numai în viewport, iar cererea pentru configurația livrării pornește când cardul se apropie de ecran.
- Cele nouă canale de distribuire sunt vizibile imediat într-o grilă compactă. Cardurile „Mecanism manual” și „Fotografia produsului” au fost eliminate; detaliile D1 sunt afișate prin rezumate factuale, scurte și pozitive. Cardul „Livrare în România” este după detalii și înainte de distribuire.
- Fișiere: `src/routes/produs-cutiuta-muzicala-{$slug}.tsx`, `src/components/site/{ProductShare,ProductWorld,ProductReviews,ProductDeliveryEstimate}.tsx`, `src/lib/product-detail-highlights.ts`, `src/styles.css`, `docs/release-evidence/2026-10-31-product-performance/`. Nu există migrare D1 nouă. Datele temporare din D1 local pentru capturi au fost restaurate.
- Baseline Chrome DevTools, verificarea DOM și capturile desktop/mobil sunt în `docs/release-evidence/2026-10-31-product-performance/README.md`. `npm run typecheck`, `npm test` (329/329, 60 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Primul test paralel cu buildul a avut un timeout, iar rerularea izolată a trecut complet. Prima încercare dry a avut o eroare CSS tranzitorie; buildul de producție și rerularea dry au trecut. Optimizările sunt locale; performanța după release și pe dispozitive reale rămâne de verificat. Nu s-au făcut push, PR, merge, deploy, migrare remote ori modificări DNS.

## Handoff 2026-10-31 — audit de securitate read-only

- Raportul și planul sunt în `docs/SECURITY_AUDIT_2026-10-31.md`. Scop: codul local, dependențe, antete HTTP publice și agregări D1 de producție; fără scanare intruzivă, autentificare, mutații remote sau configurare externă. Nu există migrare nouă și nu s-a schimbat aplicația.
- **Constatare critică confirmată live:** două conturi administrative `owner` active au încă hashul credențialei inițiale cunoscute din repository. Parola nu este reprodusă în raport. Oprirea acestui acces și revocarea sesiunilor sunt prima acțiune propusă, supusă aprobării administratorului. Toate cele patru conturi active au `mfa_required=0`; nu există implementare MFA admin. Verificarea nu a încercat login live.
- Alte priorități: anti-abuz la checkout/formulare/chat, CSP pe HTML, limite de corp reale pentru unele uploaduri/mesaje, scanarea fișierelor, actualizarea dependențelor, politică uniformă CSRF, inventar Workers.dev/WAF și backupuri. `npm audit` a raportat 20 de advisories în arborele complet și două high în dependențele de producție (`seroval`, `zod`). Interogările SQL inspectate folosesc bind/allowlist; nu s-a confirmat SQL injection exploatabil. API-ul GitHub confirmă că ramura de referință nu este protejată și nu există rulesets. WAF/Access și revizia exactă a Workerului live rămân neverificate.
- Validări de predare: `npm run typecheck`, `npm test` (329/329, 60 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Fișiere modificate: acest handoff și raportul de securitate. Fără capturi UI deoarece nu s-a schimbat interfața. Nu s-au făcut push, PR, merge sau deploy.

## Handoff 2026-10-31 — administrare produs, SEO și personalizare

- Ramura locală `codex/admin-dashboard-ux-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `c08fac5` și include separat cele două commituri locale SEO din `codex/seo-indexing-20261031` (`7a3528f`, `5f3d333`). Worktree-ul SEO inițial rămâne neatins. Nu există migrații D1 noi.
- Fișa produsului deschide mai întâi datele generale și pune „Imagini” și „SEO” în față. Cele șase poziții Media permit încărcarea sau înlocuirea câte unei imagini, cu text alternativ și aprobare publică. Înlocuirea retrage imediat imaginea veche, conform fluxului existent; interfața explică faptul că noua imagine trebuie aprobată înainte de plecare. Contrastul încărcării și redării audio a fost corectat. Formularul SEO oferă previzualizarea rezultatului, număr de caractere și legătura către pagina publică; auditul SEO trimite direct la secțiunea relevantă a produsului.
- „Caută top 5 furnizori” indică starea Brave Search și este dezactivat când lipsește cheia sau cercetarea este oprită. Producția nu are în prezent `BRAVE_SEARCH_API_KEY` și nici credențială Brave în D1; utilizatorul a amânat configurarea. Nu s-a făcut căutare API live și nu s-a activat niciun conector.
- „Personalizează cutiuța” descrie atelierul public viitor și păstrează urmărirea cererilor și a producției, fără detalii Temu. Formularul surselor și pașii „comandată/primită” au ruta separată `/admin/procurement`, accesibilă din Personalizări și Aprovizionare, fără a impune operatorului permisiunea pentru integrări; ruta citește surse și stări de aprovizionare fără datele clienților. Sursele sunt limitate la linkuri verificate manual. Tranzițiile de aprovizionare sunt validate; producția poate începe și poate fi marcată expediată numai după primirea componentelor. Dashboardul arată mai întâi prioritățile; „Setări” afișează doar datele afacerii și aspectul paginii Despre. Câmpurile vechi pentru social/alerte/livrare rămân în D1, dar nu mai apar ca setări funcționale și nu sunt rescrise când se salvează datele afacerii.
- Fișiere modificate: `src/admin/pages/{Dashboard,ProductStudio,AudioClipUpload,SeoAuditPage,SupplierResearch,GrowthSettings,PersonalizationProcurement,PersonalizationProcurementQueue,PersonalizationSourceSetup,Settings}.tsx`, `src/routes/_authenticated/admin/procurement.tsx`, `src/lib/{admin.functions,seo-audit,personalization-admin.functions}.ts`, `src/server/{api/product-identification,db/admin.repository}.ts`, testele aferente și documentele de continuitate/glosar. Verificări: `npm run typecheck`, `npm test` (329/329, 60 fișiere), `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` au trecut. Testul local acoperă explicit faptul că salvarea datelor afacerii păstrează setările vechi ascunse.
- D1 local a primit migrațiile și seedul pentru preview. Dashboardul local redirecționează la autentificare și solicită schimbarea parolei inițiale; capturile desktop/mobil ale ecranelor administrative rămân neobținute. Nu s-au creat comenzi, plăți sau furnizori. Nu s-au făcut push, PR, merge, deploy, migrare remote ori modificări DNS. Pentru activare sunt necesare separat cererea de push/PR, aprobarea lansării și adăugarea cheii Brave de către administrator; după lansare se verifică din nou GSC și sitemapurile live.

## Handoff 2026-10-31 — audit indexare și sitemapuri pe tip de pagină

- Ramura locală `codex/seo-indexing-20261031` pornește din `origin/codex/cutiuta-cloudflare-final` la `c08fac5`. Modificările de marketing nepublicate din checkoutul inițial au rămas neatinse. Scopul este descoperirea clară a paginilor comerciale în Google, păstrând catalogul D1 drept sursă pentru produsele publicate.
- GSC, proprietatea de domeniu `cutiutamagica.eu`: raportul agregat actualizat la 23 octombrie arată 7 URL-uri indexate și două neindexate, acestea fiind `favicon.ico` și o căutare internă cu parametru canonic. Inspecția individuală din 31 octombrie arată că produsul „Winter Is Coming” este deja pe Google, deși lipsește din raportul agregat, iar produsul „You Are My Sunshine” și ghidul `/cadouri/pentru-mama` sunt disponibile pentru Google, dar încă necunoscute în index. Pentru ultimele două, Google a confirmat „Indexarea a fost solicitată”; aceasta înseamnă doar intrarea în coada de crawl.
- `/sitemap.txt` rămâne `Succes` cu 38 URL-uri descoperite, `/sitemap-guides.xml` rămâne `Succes` cu 23, iar `/sitemap.xml` afișează încă „Nu s-a putut prelua”/`Necunoscut`/0, fără o cauză tehnică explicită în GSC. Toate cele 38 URL-uri live returnează HTTP 200, canonical propriu și `index, follow`; toate cele 37 imagini distincte din XML răspund 200 cu tip imagine. Auditul intern arată 7 produse publicate, 22 ghiduri, zero lipsuri în câmpurile verificate. Feedul Merchant are 5 produse comandabile și prețul de vânzare separat de prețul de referință.
- Schimbarea locală face `/sitemap.xml` un index static către `/sitemap-core.xml` (8 pagini esențiale), `/sitemap-products.xml` (numai produsele publicate, din D1 cu fallback KV) și `/sitemap-guides.xml` (23 pagini statice). `/sitemap.txt` rămâne o listă completă de rezervă. `robots.txt`, `llms.txt` și auditul administrativ descriu noua structură. FAQ-ul public clarifică mai concis că decorurile din fotografii nu sunt incluse; evită menționarea repetată a unor produse nevândute. Nu sunt adăugate migrații D1, secrete ori bindinguri.
- Fișiere afectate: `public/sitemap.xml`, `public/sitemap-core.xml`, `public/robots.txt`, `public/_headers`, `src/routes/sitemap-products[.]xml.ts` (în locul rutei vechi XML), `src/lib/seo-sitemap.ts`, `src/lib/seo-sitemap-cache.ts`, `src/lib/seo-llms.ts`, `src/admin/pages/SeoAuditPage.tsx`, `src/components/site/ProductDiscovery.tsx`, `src/lib/page-loading.ts`, testele aferente și `src/routeTree.gen.ts`. Detaliile probei și limitele sunt în [auditul dedicat](handoff/2026-10-31-seo-indexing-audit.md).
- Verificări finale: `npm run typecheck`, 328/328 teste, `npm run lint`, `npm run build`, validarea XML-urilor construite, `npm run cf:deploy:dry` și `git diff --check` au trecut. Nu s-au făcut push, PR, merge, deploy, migrare remote ori modificări DNS.
- Pagina produsului cu textul FAQ nou a fost verificată local la 1440 × 900 și 390 × 844, după migrarea și seedul exclusiv local al D1. Textul este lizibil, iar documentul nu depășește lățimea viewportului. Capturi: [desktop](release-evidence/2026-10-31-seo/product-faq-desktop-1440.jpg) și [mobil](release-evidence/2026-10-31-seo/product-faq-mobile-390.jpg). Nu s-au creat comenzi sau plăți.
- Pentru efectul live este necesară cerere explicită de push/PR, apoi aprobare separată pentru merge/deploy. După publicare, verifică live indexul și cele trei sitemapuri, retrimite `sitemap.xml` în GSC și urmărește dacă Google îl citește; indexarea paginilor nu poate fi garantată de cod sau de trimiterea sitemapului.

## Handoff 2026-10-29 — reconciliere programări sociale

- PR #48 a fost integrat în `codex/cutiuta-cloudflare-final` la `c08fac5`. Separă programările confirmate prin chitanță provider de simplele stări locale și elimină discrepanța observată între cele cinci rânduri `scheduled` din magazin și zero programări viitoare în Metricool, brand `7230540`, cu limită Free observată `6/20`.
- Migrarea append-only `0082_social_schedule_reconciliation.sql` adaugă registrul auditat și vederea stărilor de publicare; `0083_social_schedule_reapproval.sql` întărește fluxul astfel încât orice programare fără dovadă să revină în `review`, să piardă ora și aprobarea executabilă și să necesite o revizie nouă. Programările cu operațiune provider reușită și ID extern rămân neatinse.
- Endpointul administrativ folosește o cheie de idempotentă stabilă, repetă verificarea chitanței în actualizarea tranzacțională, expiră aprobările vechi și raportează numărul real de programări confirmate. Dashboardul, Marketing Hub, Business Hub și monitorul orar disting stările verificate, neconfirmate și cele care cer reaprobare.
- Verificarea locală autentificată a folosit cinci postări sintetice și o sesiune temporară, apoi le-a eliminat și a confirmat zero rânduri/sesiuni QA rămase. Interfața a fost inspectată la 1440 × 900 și 390 × 844; probele sunt în `docs/release-evidence/2026-10-29/`. Nu s-au publicat postări și nu s-au modificat media cu drepturi neverificate, conversații, comenzi sau conectori.
- Migrațiile 0082–0083 au fost aplicate în D1 production înaintea Workerului, după bookmarkul Time Travel `00000b80-00000000-00005113-4bf7f1f7175d591dead44d723eac67eb`. Verificarea remote a confirmat schema 83, snapshotul 6/20 cu zero programări viitoare, exact 5 rânduri mutate în `review`, zero programări confirmate de provider și `foreign_key_check` fără rezultate. Workerul `cutiuta-magica-store` a fost publicat la versiunea `0c6e0af0-ab0c-4a11-a5fa-4f1de059db52`; homepageul și `/api/v1/health` au răspuns 200. Detaliile sunt în [handofful dedicat](handoff/2026-10-28-social-schedule-reconciliation.md). Nu s-a executat nicio publicare socială.

## Handoff 2026-10-26 — sitemap text pentru verificarea în Search Console

- Ramura `codex/sitemap-verification-20261026` adaugă `/sitemap.txt`, generat din aceleași intrări canonice ca `/sitemap.xml` și păstrat împreună cu XML-ul în cache-ul KV. `robots.txt` îl declară, iar `/admin/seo` verifică ruta și declarația. Nu adaugă migrații D1, bindinguri sau secrete. Formatul text simplu oferă o cale suplimentară de diagnostic pentru raportul XML care încă afișa „Nu s-a putut prelua”.
- PR #46 a trecut CI și a fost integrat la `c2de006`; Workerul `cutiuta-magica-store` este la versiunea `88b46512-1e4e-49e0-b64d-070af88f97a0`, confirmată distribuită 100%. TypeScript, 325 teste din 59 fișiere, lint, build și `cf:deploy:dry` au trecut. Pe domeniul live, `/sitemap.xml`, `/sitemap.txt`, `/sitemap-guides.xml`, `/robots.txt` și `/llms.txt` răspund 200; XML-ul și textul conțin aceleași 38 URL-uri canonice distincte.
- În Search Console, pe 26 octombrie, `/sitemap.txt` a fost citit cu `Succes` și 38 pagini descoperite imediat după trimitere; `/sitemap-guides.xml` rămâne `Succes` cu 23. `/sitemap.xml` a fost retrimis după deploy, dar raportul încă arată `Nu s-a putut prelua`, tip `Necunoscut`, 0 pagini, fără detaliu de rețea/parsare. Testul live Google al XML-ului preluase cu succes ruta. Cauza exactă a rândului XML nu este demonstrată; canalul text asigură descoperirea acelorași URL-uri. Descoperirea nu reprezintă indexare efectivă.

## Handoff 2026-10-26 — fiabilitatea sitemapului principal

- Ramura `codex/sitemap-reliability-20261026` pornește din `origin/codex/cutiuta-cloudflare-final` după PR #44. În Search Console, `/sitemap.xml` avea ultima citire 26 octombrie, 0 URL-uri descoperite și eroarea generică „Sitemapul nu a putut fi citit”; `/sitemap-guides.xml` avea `Succes` și 23 de URL-uri. Google nu afișa un cod HTTP sau o eroare XML mai precisă, deci cauza exactă nu este demonstrată.
- Diagnosticul live a confirmat HTTP 200 pentru GET/HEAD și user-agent Googlebot, tip `application/xml`, inclusiv varianta comprimată. XML-ul are 38 URL-uri canonice distincte și 111 referințe la imagini, iar partea standard a documentului validează schema sitemap.org; extensia de imagini folosește namespace-ul documentat de Google. Ruta principală era singura care interoga D1 la fiecare cerere, fără un răspuns păstrat dacă interogarea eșua.
- `src/lib/seo-sitemap-cache.ts` păstrează în KV ultima versiune XML generată din catalogul public D1. Ruta `src/routes/sitemap[.]xml.ts` servește direct o versiune mai nouă de 15 minute și poate servi o versiune validă anterioară timp de până la șapte zile dacă D1 are o eroare temporară. Eșecurile KV nu opresc generarea directă din D1. Cache-ul HTTP a fost redus la maximum 15 minute pentru răspunsurile curente și un minut pentru fallback. Nu există migrații D1 sau secrete noi; KV este bindingul `CACHE` deja existent. Testele noi acoperă citirea din cache, fallbackul la eroare D1, ignorarea unui cache invalid și eroarea de scriere KV.
- PR #45 a trecut CI și a fost integrat la `3aa0bea`; Workerul `cutiuta-magica-store` a fost publicat la versiunea `2aadd988-c6ba-4682-b34d-b9e272555609`, distribuită 100%. Sitemapul live a răspuns 200 cu 38 URL-uri, XML valid și antetul `X-Sitemap-Source: catalog-cache`. Testul live Search Console din 26 octombrie, ora 20:23 locală, a arătat „Preluarea paginii: Reușit” și accesarea cu crawlere permisă. Sitemapul a fost retrimis și Google a confirmat trimiterea; rândul raportului afișa încă eroarea anterioară și 0 URL-uri la verificarea imediată. O retrimitere sau un răspuns HTTP 200 nu reprezintă dovadă de indexare efectivă.
- Verificări: `npm run typecheck`, 324/324 teste (`npm test -- --maxWorkers=2`), `npm run lint`, `npm run build`, `npm run cf:deploy:dry`, Prettier, `git diff --check` și CI trecute. Nicio interfață vizuală nu s-a schimbat; verificarea UI desktop/mobil din releaseul anterior rămâne valabilă pentru runtimeul vizual identic. Urmărește dacă raportul Google trece în `Succes` și câte URL-uri descoperă; dacă persistă eroarea, investighează interfața Search Console și jurnalul accesărilor Google înaintea altor schimbări de XML.

## Handoff 2026-10-26 — integrare și Search Console

- PR #43 a fost integrat în `codex/cutiuta-cloudflare-final` la `e55c7dc`; arborele rezultat corespunde ramurii PR, iar Workerul live `be7fd304-c38f-4809-bb21-9359a86b9569` conține codul final. Această intrare actualizează starea istorică a handoffurilor de mai jos, nu schimbă aplicația sau D1.
- În Search Console au fost trimise ambele sitemapuri. Cel al ghidurilor este citit cu `Succes` și 23 de pagini descoperite. Pentru `/sitemap.xml`, raportul încă afișează „Nu s-a putut prelua” și 0 pagini, deși testul live Google a preluat XML-ul. Raportul de indexare din 23 octombrie afișa 7 URL-uri indexate; nu există acțiuni manuale sau probleme de securitate. Continuarea investigației și limitele dovezilor sunt în [verificarea releaseului](handoff/2026-10-26-release-verification.md).
- Documentele de continuitate și handoff au fost actualizate după merge. Fără schimbări de runtime, migrații ori capturi UI noi în această etapă. Verificări pentru documentație: formatare și `git diff --check`; poarta CI completă se rulează prin PR-ul de predare.

## Handoff 2026-10-26 — release integrat

- Starea după publicare, probele live și limitele verificării sunt în [verificarea releaseului](handoff/2026-10-26-release-verification.md).
- Ramura `codex/cinematic-loader-20261026` integrează ramurile locale `codex/seo-indexing-20261026` și `codex/customer-wallet-profile-20261026` peste baza Cloudflare `c00dfe4`. Conține intro-ul cinematic, SEO/indexarea, contul/Portofelul și documentația comună. Nu adaugă migrații D1, secrete ori integrare AVYRON obligatorie.
- Verificarea vizuală a găsit o regulă CSS ulterioară care schimba poziționarea capacului; selectorul loaderului are acum prioritate, iar animația pornește cu capacul închis și îl deschide. Pagina locală a fost inspectată în browser la desktop și la viewport mobil de 390 × 844 px; cutia și textul sunt separate, fără depășire orizontală în catalog.
- Verificări pe pachetul integrat: `npm run typecheck`, `npm test -- --maxWorkers=2` (58 fișiere, 320 teste), `npm run lint`, `npm run build` și `npm run cf:deploy:dry` trecute. Auditul Lighthouse pe catalogul local mobil: accesibilitate 100, bune practici 100, navigare agentică 100; SEO 69 doar fiindcă mediul de dezvoltare trimite intenționat `noindex`. D1 de producție nu are migrații restante.
- Verificarea după publicare trebuie să includă răspunsurile reale pentru `/robots.txt`, ambele sitemapuri și `/llms.txt`, conținutul paginilor și datele structurate, versiunea Workerului și indexarea în Search Console. Scorurile de laborator și codul publicat nu confirmă singure indexarea ori funcționarea unei plăți reale.

## Handoff 2026-10-26 — intro cinematic al magazinului

- Ramura locală `codex/cinematic-loader-20261026` pornește din `origin/codex/cutiuta-cloudflare-final` la `c00dfe4`. Schimbarea privește numai overlayul de încărcare al paginilor publice, în special primul acces la pagina de start.
- Cutiuța folosește imaginea universală existentă din `public/brand/music-box-universal.webp`, bazată pe aspectul modelelor reale. Capacul și corpul sunt două măști CSS ale aceleiași imagini, iar manivela SVG se rotește din același pivot vizual. Notele apar lângă mecanism; iluminarea fundalului rămâne localizată în jurul produsului. A fost eliminată scena WebGL a loaderului, care era schematică și adăuga un import greu la tranziții.
- `BrandMark` acceptă prioritate de descărcare pentru imaginea primului cadru. Intro-ul rulează o singură dată pe sesiune cu cheia `cutiuta:cinematic-intro:v3`, are buton de continuare și limită de timp; `prefers-reduced-motion` păstrează ieșirea rapidă. Pe mobil, animațiile se încheie în fereastra mai scurtă de afișare. În `npm run dev`, `/?story-preview` ține intro-ul deschis pentru capturi și inspecție; parametrul nu are efect în buildul de producție.
- Fișiere: `src/components/site/PageStoryLoader.tsx`, `BrandMark.tsx`, `src/routes/__root.tsx`, `src/styles.css`; `PageStoryScene.ts` a fost eliminat. Nu există migrații D1 sau configurări externe noi.
- Măștile capacului și poziția manivelei depind de compoziția imaginii universale actuale. La înlocuirea acestei imagini, recadrează măștile și pivotul în CSS; revenirea completă se face prin revertul commitului acestei ramuri.
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (56 fișiere, 314 teste), `npm run lint`, `npm run build`, `npm run cf:types:check`, `npm run cf:deploy:dry`, `git diff --check` și răspunsul HTTP 200 al homepageului local au trecut. Migrațiile 0001–0081 și seedul au fost aplicate numai în D1 local pentru preview.
- Capturile desktop/mobil ale versiunii finale rămân de realizat: macOS a rămas blocat în timpul verificării cu browserul. Scena WebGL anterioară a fost inspectată vizual și respinsă ca prea schematică; verificarea ei nu se transferă asupra compoziției foto finale. Nu s-au făcut push, PR, migrare D1 remote sau deploy.

## Handoff 2026-10-26 — indexare, llms.txt și audit SEO

- Ramura locală `codex/seo-indexing-20261026` adaugă sitemapul ghidurilor, sitemapul din catalogul D1, `llms.txt` dinamic, corecții Schema.org și `/admin/seo`; păstrează independența magazinului față de AVYRON OS. Detaliile, verificările, capturile desktop/mobil și starea publică sunt în [handofful SEO](seo-indexing-2026-10-26/HANDOFF.md).
- În producție, `/sitemap-guides.xml` era încă 404 la 26 octombrie. Nu s-au făcut push, PR, merge sau deploy. Lansarea și retrimiterea sitemapurilor în Search Console necesită aprobarea explicită cerută de `AGENTS.md`.

## Handoff 2026-10-26 — continuitate, glosar și reguli de brand

- În ramura locală `codex/customer-wallet-profile-20261026`, au fost adăugate `docs/PROJECT_CONTINUITY.md`, `docs/PROJECT_GLOSSARY.md` și `docs/brand/AVYRON_LOGO_USAGE.md`; `AGENTS.md` indică aceste surse pentru Codex, Lovable și Claude. Nu sunt modificări de runtime, migrații sau configurări externe.
- Documentele stabilesc sursele de adevăr, procedura de lucru și handoff, termenii afișați clientului și diferența dintre stările locale, PR, deploy și verificat live. Asseturile AVYRON existente au fost inspectate; albumul master nu este încă identificat, iar regulile vizuale exacte sunt marcate neconfirmate.
- O notă compactă pentru memoria contului este salvată separat prin mecanismul Codex de actualizare a memoriei. Repo-ul și memoria nu se sincronizează automat cu Lovable; documentația va ajunge la ceilalți agenți după un push/PR/merge aprobat.
- Verificări: Prettier pentru fișierele atinse, `git diff --check`, `npm run typecheck`, `npm test` (56 fișiere, 314 teste), `npm run lint`, `npm run build` și `npm run cf:deploy:dry` trecute. Fiind o schimbare exclusiv de documentație, nu sunt capturi UI noi.

## Handoff 2026-10-26 — cont client, Portofel și checkout cu cardul

- Ramura locală `codex/customer-wallet-profile-20261026` pornește din `origin/codex/cutiuta-cloudflare-final` (`c00dfe4`) într-un worktree separat de schimbările SEO. Nu s-au făcut push, PR, deploy, migrare remote ori plăți.
- Profilul din bara de sus deschide pentru un utilizator conectat un meniu compact cu Profil, Comenzi, Portofel, Produse, Despre, Contact și comutator RO/EN pentru etichetele meniului. Se închide la navigare, scroll, Escape și clic exterior. Pagina contului separă Comenzi de Portofel, ascunde numele procesatorului din textele pentru client și explică acordul necesar salvării cardului.
- Checkoutul precompletează adresa contului conectat, pentru ca metodele salvate în cont să poată apărea în pagina securizată de plată. Butonul arată acțiunea pentru plată și afișează local erorile de validare/API; blocarea `sessionStorage` nu mai împiedică deschiderea plății. Persistă numai referințele și ultimele patru cifre ale cardului, prin fluxul existent al procesatorului. Confirmarea comenzii rămâne condiționată de webhookul semnat.
- Salvarea parolei arată eroarea lângă formular și verifică faptul că actualizarea a afectat contul activ. Testul local nou acoperă Google OAuth → setare parolă → autentificare cu parolă. Schema D1 live este la versiunea 81 și include `phone_e164`; cauza erorii raportate pe dispozitivul utilizatorului rămâne de confirmat prin mesajul exact din pagină sau din managerul de parole.
- Fișiere: `src/components/site/Header.tsx`, `src/routes/cont.tsx`, `src/routes/comanda.tsx`, `src/styles.css`, `src/server/review-accounts.ts`, `src/server/api/customer-billing.ts`, `src/server/services/checkout-readiness.ts`, `src/server/services/customer-stripe-cards.ts`, `src/server/reviews.test.ts` și acest handoff. Fără migrare D1 nouă ori configurare externă.
- Verificări locale: `npm test` (56 fișiere, 314 teste), `npm run lint`, `npm run typecheck`, `npm run build`, `npm run cf:deploy:dry` și `git diff --check` trecute. Contul și meniul autentificat au fost inspectate vizual în Opera la desktop și la 390 × 844 px, folosind numai un cont sintetic și D1 local. În preview, datele formularului și meniul sunt lizibile, iar clicul exterior, scrollul și comutarea RO/EN funcționează. Produsul Pisicuța a fost marcat temporar disponibil numai în D1 local, apoi readus la starea inițială; browserul s-a deconectat când Mac-ul s-a încuiat din nou, astfel că proba vizuală a coșului nu a fost finalizată. Nu s-a plasat comandă și nu s-a inițiat plată.

## Handoff 2026-10-22 — confirmarea plății înainte de acceptarea comenzii

- Checkoutul cu card creează o înregistrare provizorie `pending/unpaid` necesară sesiunii de plată. Nu trimite e-mailuri, notificări de comandă nouă, evenimente de conversie și nu crește contorul/valoarea clientului înainte de confirmarea semnată a procesatorului. Webhookul validează furnizorul, mediul, sesiunea, suma și moneda, apoi marchează plata și pune notificările în coadă; trimiterea e-mailurilor și consumul outboxului refuză înregistrările încă neplătite.
- Clientul poate alege altă metodă numai când sesiunea Stripe este `open/unpaid`: endpointul verifică sesiunea în contul Stripe, o expiră și anulează înregistrarea provizorie, eliberând și codurile promoționale/de recomandare rezervate. O sesiune completată ori ambiguă rămâne în verificare. În admin, solicitările neplătite sunt etichetate „Așteaptă plata”, iar procesarea este blocată atât în UI, cât și în repository.
- Fișiere: `src/server/api/payments.ts`, `router.ts`, `db/order.repository.ts`, `db/admin.repository.ts`, `integrations/stripe.ts`, `integrations/resend.ts`, `queue/commerce-consumer.ts`, `src/components/site/PaymentRecovery.tsx`, `src/admin/pages/Orders.tsx`, contractul de plată și testele checkout. Fără migrare sau schimbare de secrete.
- Verificări: 314 teste în 56 fișiere, tipuri, lint, build și dry deploy Cloudflare trecute. Testele acoperă lipsa notificărilor și a valorii CRM înainte de plată, blocarea procesării, abandonarea sigură a sesiunii Stripe, capturarea idempotentă și refuzul unei confirmări după anulare. Checkoutul local cu produs a fost inspectat la 390 × 844 și 1280 × 720; bara mobilă se retrage la butonul din formular. Metodele online și panoul administrativ nu pot fi probate vizual în preview fără conexiunile furnizorilor și sesiunea admin. Identificarea/anularea comenzii reale rămân necesare. Nu s-a făcut push, migrare remote sau deploy în acest handoff.

## Handoff 2026-10-22 — prezentarea checkoutului și alegerea curierului

- În ramura locală `codex/notification-glass-20261022`, checkoutul are acțiunea principală „Confirmă comanda” imediat după acordul precontractual. Bara fixă de mobil spune „Finalizează comanda” și se retrage când butonul principal intră în zona vizibilă. Ambele folosesc același formular, validări și cheie de idempotentă; un blocaj sincron previne trimiterea simultană.
- Stripe apare ca „Plata Online”, cu descrierea scurtă a cardului și portofelului digital, fără promisiunea unui portofel anume. Rambursul descrie plata la primire, cu metodele condiționate de curier sau de capacitatea punctului Easybox. Transportul la cost zero este prezentat ca inclus în comandă.
- Ofertele de livrare au titlul „Alege curierul potrivit:”, selector radio lizibil, accent cromatic pentru numele de curieri recunoscute (SAMEDAY, FAN Courier, Cargus, DPD, GLS, FedEx, PTT) și data estimată pe rând separat sub „Transport estimat după predare:”. Pentru nume neidentificate rămâne un card neutru. Nu s-a schimbat calculul tarifelor sau selecția ofertelor.
- Fișiere: `src/routes/comanda.tsx`, `src/components/site/CheckoutDelivery.tsx`, `src/styles.css`, acest handoff. Fără migrații noi sau configurări externe. Nu s-a creat nicio comandă sau plată în preview. Produsele demo au fost încărcate numai în D1 local; Pisicuța a fost marcată local disponibilă pentru a vedea checkoutul cu produs.
- Verificări: `npm run typecheck`, `npm test -- --maxWorkers=2` (56 fișiere, 310 teste), `npm run lint`, `npm run build`, `npm run cf:deploy:dry`, Prettier și `git diff --check` au trecut. Aspectul checkoutului a fost inspectat în browser la 1280×720 și 390×844; bara mobilă dispare la butonul principal, iar documentul nu depășește 390 px. Cardurile de ofertă live și plata online nu s-au putut proba vizual deoarece previewul local nu are conexiunile furnizorilor.
- Revizia este locală, peste commiturile nepublicate `6f66dd2` și `733feec`; push, PR, migrațiile D1 remote și deployul rămân în așteptarea aprobării explicite pentru întregul pachet.

## Handoff 2026-10-22 — contact rapid și asistentul public

- Lucrul este în worktree-ul `codex/notification-glass-20261022`, pornit din `origin/codex/cutiuta-cloudflare-final` la `3ae1877` și păstrând commitul local anterior `6f66dd2` pentru notificări. Checkoutul principal, cu modificări de catalog, nu a fost atins.
- Pe pagina de start, acțiunile plutitoare sunt asistent, telefon, WhatsApp, în această ordine. Messenger a fost retras numai din bara plutitoare; linkul obișnuit din pagina de contact rămâne. WhatsApp are accentul vizual al brandului și un îndemn lizibil. Pozițiile vechi ale bulei de chat sunt retrase o singură dată prin cheia de stocare nouă; vizitatorul poate muta apoi bula.
- Mesajul inițial nu mai conține propoziția despre preluarea comenzilor. Clientul vede răspunsurile automate în același chat, cu actualizare la 2,5 secunde când fereastra este deschisă. În `/admin/chat`, răspunsurile automate sunt marcate „Asistent AI”, iar administratorul poate monitoriza, prelua și relua conversația.
- Fila „Baza de cunoștințe” din `/admin/chat` permite editarea sursei, ordinii, aprobării publice și activării. Numai informațiile aprobate, cu sursă publică permisă și filtrate pentru date sensibile, ajung la model. Prețurile și disponibilitatea vin în continuare din catalogul D1. Istoricul trimis modelului exclude mesajele administratorilor; răspunsurile rezultate sunt verificate înainte de trimitere. Întrebările generale despre retur pot primi îndrumarea publică, iar cazurile unei comenzi concrete trec la echipă.
- Workers AI folosește bindingul existent `AI`, modelul `@cf/meta/llama-3.1-8b-instruct-fp8` și, când acesta e indisponibil, `@cf/meta/llama-3.2-3b-instruct`. Fiecare inferență intră în plafonul local de 30 pe zi, inclusiv fallbackul; alocarea gratuită Cloudflare este comună cu alte aplicații ale contului și nu este garantată exclusiv magazinului. Nu există cheie API nouă sau abonament nou.
- Migrarea append-only `0080_chat_public_knowledge_and_welcome.sql` adaugă aprobarea și sursa, rescrie doar mesajul inițial cunoscut și adaugă patru fapte publice verificate. Migrarea `0081_chat_returns_public_fact.sql` adaugă separat informația publică despre retur. Au fost aplicate și verificate doar în D1 local. La release trebuie aplicate în această ordine înaintea Workerului; informațiile vechi rămân neaprobate până la revizuirea din admin.
- În previewul local, bara și chatul au fost inspectate la 1280×720 și 390×844; cele trei acțiuni nu se suprapun, mesajul nou apare și documentul mobil nu depășește 390 px. Panoul administrativ modificat necesită încă verificare vizuală într-o sesiune autentificată. Nu s-a apelat modelul real și nu s-au făcut push, migrare D1 remote sau deploy pentru această revizie.
- Verificări: `npm run typecheck`, `npm run lint`, `npm run build`, `npm run cf:types:check`, `npm run cf:deploy:dry` și `git diff --check` au trecut. `npm test -- --maxWorkers=2` a trecut cu 56 fișiere și 310 teste. Prima rulare paralelă a avut un timeout de 5 secunde într-un test SmartShip nemodificat; același fișier a trecut separat, apoi a trecut și suita completă cu două procese.

## Handoff 2026-10-21 — autentificare simplificată, portofele Stripe și încasări Oblio

- Ramura locală `codex/oauth-wallets-20261021` pornește din `origin/codex/cutiuta-cloudflare-final` la `ba22d4a`. Intrarea clientului începe cu un cod pe e-mail; Google și Apple apar primele numai când sunt configurate, iar cumpărarea fără cont rămâne vizibilă. Checkoutul descrie cardul și portofelele eligibile oferite de Stripe, fără a promite o metodă indisponibilă pe dispozitivul cumpărătorului.
- Pentru facturile deja emise în Oblio, o plată online capturată și verificată prin webhook este sincronizată ca încasare `Card` în fundal, după confirmarea locală a plății, fără a întârzia răspunsul procesatorului. Adapterul citește factura și încasările Oblio înainte și după scriere; operațiunea unică este jurnalizată în `provider_operations` și `audit_log`. Reconcilierea orară repară sincronizările întrerupte, fără a emite facturi noi. Panoul Facturare afișează starea încasării. Rambursul nu este marcat încasat la plasarea comenzii.
- Nu există migrații D1 noi. Nu s-au emis facturi sau încasări de test. Google OAuth are brandingul pregătit în proiectul firmei, dar clientul OAuth și secretul așteaptă aprobarea specifică și accesul la seiful administratorului. Loginul Apple cere un cont Apple Developer și configurarea Services ID. În Stripe live Cutiuța Magică au fost activate Google Pay și Revolut Pay, pe lângă Apple Pay deja activ; afișarea lor finală depinde de eligibilitatea Checkout și trebuie verificată cu o plată reală controlată. Sesiunea Revolut Merchant separată era expirată la ultima verificare.
- Verificări locale: `npm run typecheck`, `npm run lint`, `npm test` (56 fișiere / 306 teste), `npm run build`, `npm run cf:deploy:dry`, `git diff --check`; migrațiile 0001–0079 au trecut în D1 local. Autentificarea la desktop și 390 px a fost verificată în browser. Catalogul local nu are produse, deci checkoutul cu coș plin și panoul autentificat necesită verificare după conectarea contului de administrator. Nu s-au făcut push, merge sau deploy pentru această ramură.

## Handoff 2026-10-19 — inbox chat și asistent virtual autonom

- Ramura `codex/customer-ai-chat-inbox` pornește din `codex/cutiuta-cloudflare-final` la `e90f379`. Notificările administrative deschid acum ruta chatului și conversația indicată. Inboxul permite preluarea și reluarea asistentului, urmărirea răspunsurilor și editarea informațiilor aprobate de echipă.
- Chatul public identifică vizibil asistentul virtual. După autorizarea explicită a utilizatorului în conversație, acesta răspunde automat la întrebările obișnuite despre produsele disponibile, cu prețuri citite din catalogul D1; nu trimite același răspuns de două ori. Un administrator care preia conversația oprește răspunsul AI inclusiv dacă modelul încă generează. Întrebările despre comenzi, retururi, reclamații și situații sensibile sunt trimise echipei, iar clientul primește confirmarea de preluare. Mesajele și acțiunile AI se păstrează în conversație și în audit.
- Workers AI folosește bindingul `AI` existent și modelul `@cf/meta/llama-3.1-8b-instruct-fp8`. Limita internă este 30 de generări pe zi, fără chei noi sau abonament nou. Dacă bugetul se termină ori furnizorul nu răspunde, conversația trece la echipă. Limita este specifică magazinului și nu garantează că alte aplicații din același cont Cloudflare nu consumă alocarea gratuită.
- Migrații append-only: `0073_customer_chat_ai.sql` pentru cunoștințe, stare și jurnal de generare; `0074_chat_notification_deep_links.sql` pentru notificările vechi; `0075_chat_ai_autonomous_replies.sql` pentru jurnalul livrării și activarea asistentului. Aplică-le în această ordine, înainte de Worker. Migrarea 0075 activează răspunsurile AI în setările magazinului, așa cum a cerut utilizatorul; pot fi oprite din `/admin/chat`.
- Verificări locale: `npm run typecheck`, 56 fișiere / 298 teste înainte de completarea auditului, `npm run lint`, `npm run build`, `npm run cf:deploy:dry`, `git diff --check` și migrațiile 0073–0075 local. Chatul public a fost verificat în browser la 1280 și 390 px, fără depășire orizontală; panoul admin modificat necesită verificare cu sesiune autenticată după publicare. Nu s-a apelat modelul real în testul de browser local, deoarece bindingul AI local poate consuma resurse remote. Nu s-au făcut push, migrare remote sau deploy în această etapă.

## Handoff 2026-10-19 — cotații live cu tarife calibrate de rezervă

- Magazinul afișează cotațiile SmartShip live când serviciul răspunde și păstrează toate ofertele eligibile. Numai o eroare de furnizor, rețea sau timeout declanșează un tarif de rezervă; erorile de adresă, ramburs și lipsa unui curier eligibil nu sunt mascate.
- Tarifele de rezervă propuse sunt 32 RON la adresă, din ofertele observate pentru coletul standard (25,74, 27,49 și 42,55 RON; media 31,93 RON), și 24 RON la Easybox, aproape de oferta observată de 23,81 RON. Clientul vede explicit că oferta este de rezervă și prețul final. Valorile se salvează în `/admin/shipping`, păstrând cotațiile live activate; nu este necesară migrare D1.
- Diagnosticul din `/admin/shipping` afișează cotațiile live eligibile, fără curierii care cer imprimarea etichetei. La emiterea unui AWB pentru o comandă la adresă cu ofertă de rezervă, administratorul obține atunci ofertele reale și sistemul selectează cel mai ieftin curier eligibil. Costul furnizorului și curierul ales intră în jurnal; prețul promis clientului rămâne cel din comandă. Dacă această cotație eșuează, nu se creează o cerere AWB blocată și se poate încerca din nou. Rambursul este inclus în cererea către SmartShip.
- Revizia pornește din `c387cd9` și se livrează prin PR către `codex/cutiuta-cloudflare-final`. Nu s-a emis un AWB real; creditul SmartShip trebuie alimentat pentru expediere.

## Handoff 2026-10-19 — remediere SmartShip 91929

- SmartShip a confirmat în chatul contului DIGITAL ECOTECH SOLUTIONS că API-ul `/cost` respinge momentan textele cu diacritice cu codul `91929`, deși cheia și datele contului sunt corecte. Furnizorul pregătește corecția proprie; soluția recomandată între timp este textul fără diacritice.
- Ramura `codex/smartship-ascii-quotes` normalizează numai textul din cererile către SmartShip pentru diagnostic, cotații și emiterea AWB. Numele și adresele din magazin și din fișele comenzilor rămân în forma originală. Testul verifică atât cererea `/cost`, cât și `/awb/new`.
- Migrarea `0072_order_confirmation_copy.sql` a fost aplicată în D1 `cutiutamagica-db`: schema 72, o intrare în `d1_migrations` și paragrafe reale în mesajul comenzii, confirmate în consola Cloudflare.
- Cotațiile live și plata cu cardul rămân dezactivate până când răspunsul real al furnizorului și fluxul Stripe cu eveniment semnat sunt verificate. SmartShip afișează încă 0 RON credit disponibil pentru emiterea AWB.

## Handoff 2026-10-19 — sincronizare checkout și agent social

- Ramură: `codex/final-commerce-sync`, din `origin/codex/cutiuta-cloudflare-final` la `3758ca8`. Include corecția Easybox, e-mailurile comenzilor, schimbarea compatibilă a agentului din PR #21 și instrucțiunile Oblio/Revolut actualizate din PR #22. PR-urile vechi #2 și #3 nu se combină cu schema curentă; funcțiile lor de consimțământ Metricool și Studio AI există deja în aplicație.
- Easybox cu tarif fix salvează acum identificatorul oficial SmartShip pentru SAMEDAY Easybox (`12`) și contractul standard. Aceasta permite emiterea AWB din panou când contul SmartShip permite expedierea. Comenzile vechi cu identificatorul `0` păstrează calea de reconciliere manuală după numărul comenzii. Testul acoperă punctul oficial, prețul, adresa, AWB, identificatorul curierului, lockerul și idempotenta.
- Migrarea append-only `0072_order_confirmation_copy.sql` schimbă doar șablonul inițial neatins de administrator și actualizează marcajul schemei la 72. Textul nou este cald și folosește paragrafe reale. Notificarea internă adaugă starea plății, curierul, punctul Easybox și estimarea când acestea există. Nu pretinde că plata ori expedierea au fost confirmate înaintea evenimentelor furnizorilor.
- Verificări locale: `npm run typecheck`, 55 fișiere / 289 teste, `npm run lint`, `npm run build`, `git diff --check` și `npm run cf:deploy:dry` au trecut. Testarea vizuală desktop/mobil a paginilor live și verificarea panoului autentificat rămân de făcut după ce controlul Opera este reconectat.
- Activarea cardului necesită un checkout Stripe complet, cu sumă, revenire, webhook semnat și reconciliere; opțiunea rămâne oprită până atunci. SmartShip `/cost` continuă să răspundă `91929` și cotațiile live rămân oprite; cererea de suport este trimisă. Soldul/creditul SmartShip de 0 RON împiedică emiterea reală a AWB până la alimentare sau credit aprobat. Nu prezenta tariful fix drept cotație live.

## Handoff 2026-10-19 — diagnostic cotație SmartShip și verificare Stripe

- Ramură: `codex/stripe-smartship-readiness`, bazată pe `codex/social-dashboard-work` (`3bcb530`) pentru a păstra versiunea deja publicată a panoului social; PR-ul #23 rămâne deschis către ramura Cloudflare de referință.
- În `/admin/shipping`, „Testează cotația” face numai cereri `POST /cost` cu datele expeditorului configurat și cu destinatarul demonstrativ din documentația SmartShip. Compară cererea curentă, varianta fără contracte proprii și exemplul documentat; arată codul furnizorului și numărul de oferte, fără a crea comandă, AWB sau plată. Mesajele sunt curățate de e-mail, telefon, adresă și IBAN, iar rezultatul sumar este auditat.
- Adresa de ridicare din producție a fost salvată și verificată după reîncărcare ca `str. prof. Anton Sesan, nr. 6a, parter, mun. Iasi, jud. Iasi`, conform confirmării utilizatorului. Datele de contact mascate nu au fost modificate.
- Diagnostic live 19 octombrie: cheia din contul SmartShip este validă (`GET /account/balance` are `status: 200`), însă apelul direct `POST https://api.smartship.ro/cost` întoarce HTTP 200 cu `status: 91929` și fără oferte sau erori detaliate. Se reproduce atât din Worker, cât și direct de pe computer, cu exemplul exact din documentație, Iași–Cluj și București sector 1–Cluj, la 350 g / 12 × 8 × 6 cm și 2 kg / 30 × 20 × 10 cm, fără ramburs, cu sau fără `show_byoc`, cu un singur curier și cu antetele pluginului oficial WooCommerce. Testerul autentificat din documentația SmartShip returnează oferte inclusiv la 350 g; calculatorul site-ului cotează Iași–Cluj la 1 kg. `91929` nu este documentat. Filtrul pentru curierii care cer imprimare se aplică abia după primirea ofertelor, deci nu produce eroarea. O cerere de remediere cu aceste rezultate, fără cheie sau date de client, a fost trimisă în chatul contului SmartShip cu acordul utilizatorului. Cotațiile live rămân oprite; tarifele fixe de 25 RON la adresă și 15 RON Easybox sunt disponibile. Soldul și limita de credit sunt ambele 0 RON, astfel că emiterea AWB necesită separat alimentarea contului sau credit la termen.
- În checkout, selecția unui Easybox și confirmarea tarifului fix au dat totalul corect (139 + 15 = 154 RON). A fost observată o etichetă greșită care afișa oferta Easybox și la „Curier la adresă”; ramura corectează previzualizarea metodei și textul de preț, fără a schimba calculul serverului.
- Stripe este configurat în panoul financiar, însă plata cu cardul rămâne oprită până la o probă completă, inclusiv webhook și reconcilierea comenzii. Nu s-a creat o plată sau o comandă reală. Testele unitare existente acoperă semnătura, identitatea contului, suma, mediul și idempotenta, dar nu substituie proba live.
- Verificări locale: `npm run typecheck`, 55 fișiere / 289 teste, `npm run lint`, `npm run build`, `git diff --check` și `npm run cf:deploy:dry` au trecut. Nu există migrare nouă. Capturile desktop/mobil ale panoului autentificat și rezultatul real al diagnosticului sunt necesare după publicare.

## Handoff 2026-10-19 — panou Rețele sociale și Metricool Free

- Ramură: `codex/social-dashboard-work`, pornită din `origin/codex/cutiuta-cloudflare-final` la `77c7270`, în worktree separat. Nu au fost modificate celelalte ramuri sau schimbările locale existente.
- Panou: `/admin/social` grupează Facebook, Instagram, TikTok, rapoarte datate din Metricool, numărul postărilor interne, statusul conectorilor și legături rapide spre postări, marketing, Agent Codex, conturi și integrări. Adăugarea rapoartelor este limitată la `marketing.write`, citirea la `marketing.read`.
- Date: migrarea append-only `0071_social_analytics_snapshots.sql` adaugă istoricul agregatelor și un punct de plecare verificat prin Metricool MCP la 2026-10-19 pentru perioada 2026-09-20–2026-10-18. Sursa, intervalul și data ultimei observații de urmăritori sunt vizibile; lipsa unei cifre rămâne `NULL`. Importul identic este idempotent și cererile de import sunt auditate.
- Limită Free: sesiunea Metricool din Codex/Opera nu este o conexiune API a Workerului. API-ul Metricool necesită plan Advanced/Custom; pagina oferă actualizare manuală verificată fără abonament nou și nu activează publicarea socială. Detalii: `docs/integrations/METRICOOL_SOCIAL_DASHBOARD.md`.
- Verificări: `npm run typecheck`, 55 fișiere / 288 teste, `npm run lint`, `npm run build` și `git diff --check` trecute; migrarea 0071 executată în SQLite local cu schema 71, trei rapoarte și `foreign_key_check` curat. `npm run cf:deploy:dry` a ajuns la `--dry-run: exiting now`. Wrangler D1 local nu a putut porni în sandbox (`listen EPERM 127.0.0.1`), de aceea nu s-a declarat o migrare D1 completă. Capturile desktop/mobil pentru ruta autentificată sunt încă necesare după publicare, deoarece nu există o sesiune admin locală în această ramură.
- Publicare: migrarea 0071 a fost aplicată manual în consola Cloudflare D1 pentru `cutiutamagica-db` înaintea Workerului, după un bookmark Time Travel. Consola a confirmat `schema_version=71`, trei rapoarte, înregistrarea `0071_social_analytics_snapshots.sql` în `d1_migrations` și `PRAGMA foreign_key_check(social_analytics_snapshots)` fără rezultate. SQL-ul aplicat are aceeași schemă și aceleași date ca migrarea versionată; `PRAGMA optimize` de la sfârșitul fișierului nu a fost executat. Workerul și ruta `/admin/social` nu erau încă publicate la această actualizare. După deploy, verificați pagina la 390 și 1440 px cu administratorul Cutiuța Magică și confruntați datele de bază cu Metricool. Nu au fost folosite chei API Metricool și nu a fost făcută publicare socială.
- Verificare după publicare: Workerul încărcat din revizia `e9720f9` apare în Cloudflare ca versiunea `7e880872`, activă cu 100% din trafic. Comanda Wrangler a ieșit cu eroare după upload, la citirea configurației Queues nepermisă tokenului limitat; activarea a fost confirmată separat în consola Cloudflare și în pagina live. `/admin/social` afișează administratorului cele trei rapoarte, legăturile, contoarele, setările și formularul; la mobil 390 px `documentWidth=viewport=390`. Health public raportează schema 71 și status `ok`.

## Handoff 2026-10-18 — carusele coerente și originalitate în lot

- Skillul `cutiuta-magica-marketing-comenzi` include acum contractul `references/carousel-sequencing.md`: o singură postare multi-imagine, ordine narativă aprobată, rol și text alternativ per cadru, produs real protejat și un singur CTA.
- Politica de link interzice controalele desenate artificial: linkul canonic intră în descriere, iar „link în bio” se folosește numai după verificarea destinației profilului în aceeași rulare. Story folosește stickerul nativ, nu un buton imprimat în imagine.
- Fiecare piesă salvează `creativeFingerprint`; variantele din același lot trebuie să difere material prin rol, unghi, copertă, ordine, hook și CTA, nu doar prin text sau fundal.
- Buildul local al agentului este `2026.10.18.1`; setările guvernate preferă caruselul când există minimum trei cadre eligibile și țintesc 3–7 cadre puternice, fără a trata limita tehnică drept obiectiv editorial.
- Nu există migrare D1 ori schimbare vizuală în Dashboard. Release-ul publică numai buildul revizuit al agentului; nu activează conectori, nu publică postări și nu execută alte acțiuni sociale.

## Handoff 2026-10-17 — aprobări multisursă și auditul automatizării

- Ramură locală: `codex/marketplace-social-agent`, worktree separat pornit din `codex/cutiuta-cloudflare-final`; nu s-au făcut push, deploy ori migrare D1 remote.
- Migrarea append-only `0069_multisource_approval_orchestration.sql` adaugă cerințe legate de cod/revizie/snapshot și chitanțe imuabile pentru `admin_dashboard` și `codex_conversation`. Publicarea socială și celelalte efecte critice cer 2 din 2; respingerea este terminală, iar aprobarea nu execută acțiunea.
- API și Dashboard: `/api/v1/admin/marketing-agent` expune ultimele cereri și chitanțe; `POST /api/v1/admin/marketing-agent/approvals/:id/decision` înregistrează decizii idempotente. `/admin/ai` arată cvorumul, sursele, codul, revizia și poate copia formularea exactă pentru Codex.
- Compatibilitate: deciziile vechi necritice sunt convertite în chitanțe Dashboard. Fluxul de draft social din Marketing Center salvează acum prima aprobare și rămâne `review` până la aprobarea Codex; bypassul direct al cvorumului critic este blocat în D1.
- Automatizare sigură: monitorul orar expiră cererile vechi și păstrează `externalCalls: 0`. Skillul `cutiuta-magica-marketing-comenzi` este versiunea `2026.10.17.2` și include contractul multisursă. Auditul complet al cerințelor realizate/blocate este în `docs/marketing/automation-gap-audit-2026-10-17.md`.
- Verificări: migrarea D1 locală a ajuns la schema 69 și are trigger-ele de imutabilitate/cvorum; `npm run typecheck`, 53 fișiere / 282 teste, `npm run lint`, `npm run build`, `npm run cf:types:check`, `git diff --check` și `npm run cf:deploy:dry` au trecut. Buildul confirmă bindingul Workers AI `AI`; folosirea lui de către agent rămâne dezactivată prin setare.
- Verificare vizuală rămasă: noua zonă din `/admin/ai` necesită o sesiune admin locală; nu a fost declarată verificată desktop/mobil în această sesiune. Înainte de release trebuie verificată la 390 px și desktop cu cereri pending/noncritical/critical.
- Activări rămase: conectorii live sociali, inboxurile, GSC backend, eMAG, Trendyol și Okazii cer identitate, secrete și test live separat. Vinted rămâne dezactivat. Migrarea 0069 trebuie aplicată remote înaintea codului la un release aprobat.

## Handoff 2026-10-17 — fișe pentru cinci produse și dosare parteneri

- Completare identificatori de test: `docs/catalog/generateplus-test-codes.csv` conține câte un EAN-13 și EAN-8 generat efectiv pe `generate.plus` pentru fiecare dintre cele cinci produse. Sunt exemple fictive, separate de GTIN-ul comercial și păstrate numai în zona administrativă. Migrarea append-only `0065_generated_barcode_test_samples.sql` le înregistrează cu statut `test_only` și împiedică salvarea lor în câmpul GTIN oficial. Fișa și modelele DOCX au spațiu explicit pentru GTIN-8 și GTIN-13 oficial; eticheta Code 128 continuă să folosească SKU-ul intern. Versiunea anterioară a acestei migrări fusese verificată doar în D1 local, înainte de renumerotarea cerută de migrarea Halloween deja aplicată în producție.

- Ramură locală: `codex/catalog-product-files`, pornită din `codex/cutiuta-cloudflare-final`; checkout separat în `.worktrees/catalog-product-files` pentru a păstra modificările existente din checkoutul principal.
- Catalog: texte calde și concise pentru `hp-keeper`, `got-winter`, `kitten`, `halloween`, `sunshine`, cu titlu și descriere SEO; fișierul `docs/catalog/five-product-marketplace.csv` are anunțurile portabile și câmpul EAN gol.
- Documente: model universal și câte un dosar DOCX precompletat pentru fiecare produs în `docs/partners/product-packets/`, publicate ca șabloane descărcabile prin `public/templates/parteneri/`. Pentru `kitten` și `halloween`, dosarul indică producție proprie și rubrici de completat, fără aprobări sau semnături inventate.
- Admin: pagina produsului poate descărca șabloane, încărca/descărca PDF și DOCX private, actualiza documentul, apoi arhiva o versiune numai cu motiv de cel puțin 10 caractere. Motivul și schimbarea intră în audit; versiunea arhivată rămâne disponibilă administratorilor. Schimbarea/ștergerea GTIN ori MPN existent cere motiv auditat.
- Migrare append-only: `0064_five_product_editorial.sql` actualizează doar texte vechi cunoscute și păstrează editările deja făcute de administratori. Nu alocă GTIN și nu schimbă stoc, preț ori drepturi. Ramura include și `0063_halloween_social_revision.sql`, deja aplicată live; aceasta este păstrată fără modificări.
- Verificări: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry`, migrarea și datele de test D1 locale; pagina produsului verificată la desktop și 390 px mobil, fără depășire orizontală. Capturi: `docs/catalog/screenshots/kitten-desktop.jpg` și `kitten-mobile-390.jpg`. Zona admin cere autentificare, deci nu a fost inspectată vizual în această sesiune.
- Efecte externe rămase: codurile GS1 nu au fost încă alocate; `generate.plus` oferă EAN de test, nepotrivite ca identificatori comerciali. Dosarele partenerilor au nevoie de completare/semnare, iar drepturile de folosire a mărcilor și melodiilor de verificat înaintea publicării pe alte platforme. Nu s-au făcut push, deploy, migrare D1 remote, upload live sau trimitere către parteneri.
- Revenire: nu aplica migrarea și nu publica buildul; după aplicare, o migrare nouă poate restaura punctual textele precedente din istoricul Git. Documentele încărcate sunt versiuni private, arhivate logic, nu șterse fizic.

## Handoff 2026-10-10 — playbook de conținut și agenți sincronizați

- Skillul canonic include `references/content-conversion-playbook.md`, cu structură completă pentru feed, Story în 3–5 cadre, Reel/TikTok nativ, montaj multi-foto, descrieri lungi, link specific către produs și măsurare la 24/72/168 de ore.
- Buildul agentului a fost ridicat la `2026.10.10.1`; manifestul, hashul și lista documentelor guvernate sunt vizibile în `/admin/ai`.
- Dashboardul afișează politica de conținut și agenții interni sincronizați: Studio conținut, Marketing Content Agent și Analist SEO. Agentul marketing + comenzi rămâne orchestratorul, iar efectele externe rămân în coada de aprobare.
- Migrarea append-only `0053_marketing_content_playbook.sql` aliniază scopurile și instrumentele agenților, adaugă sursa comună de cunoaștere și persistă politica playbookului în `agent.marketing_orders`.
- AVYRON rămâne o integrare opțională pentru statistici agregate și pachete aprobate; nu primește conversații, comenzi, date personale sau drepturi de publicare.

## Sursa de adevăr

- Repository: `AvyronTech/cutiutamagica`
- Ramură de referință Cloudflare: `codex/cutiuta-cloudflare-final`
- Runtime: TanStack Start pe Cloudflare Workers, D1, R2, KV, Queues și Analytics Engine
- Reguli obligatorii: `AGENTS.md`

Ramura `main` se poate schimba prin Lovable. Înainte de sincronizare, compară întotdeauna istoricul și lista de fișiere. Dacă o schimbare din `main` elimină Workerul, migrațiile D1, catalogul, checkoutul sau media, nu o integra automat. Mută schimbarea vizuală dorită într-o ramură pornită din ramura de referință și păstrează arhitectura comercială.

## Flux recomandat pentru Lovable și Claude

1. Actualizează referințele remote și pornește o ramură din `codex/cutiuta-cloudflare-final`.
2. Citește `AGENTS.md`, acest document și arhitectura din `docs/architecture/CLOUDFLARE_COMMERCE.md`.
3. Limitează schimbarea la scopul cerut. Nu modifica migrații deja existente și nu introduce secrete.
4. Pentru schimbări vizuale, verifică minimum 390 px și 1440 px. Respectă `prefers-reduced-motion`, evită blocarea firului principal și păstrează imaginile lazy în afara LCP.
5. Rulează verificările de mai jos și deschide un pull request către ramura de referință.
6. Deployul, migrațiile remote, DNS-ul și activarea providerilor se fac numai după aprobare explicită.

```bash
npm ci
npm run typecheck
npm test
npm run lint
npm run build
npm run cf:types:check
npm run cf:deploy:dry
```

## Contract de predare

Descrierea pull requestului trebuie să includă:

- rezultatul pentru utilizator și rutele afectate;
- lista migrațiilor noi, dacă există;
- verificările rulate și rezultatul lor;
- capturi desktop/mobil pentru modificări vizuale;
- efectele externe care nu au fost activate;
- risc și metodă de revenire.

## Porți de calitate

- Catalogul public și checkoutul folosesc prețurile și disponibilitatea validate pe server.
- Guest checkout rămâne funcțional.
- Recenziile publice provin numai din înregistrări aprobate; nu se adaugă testimoniale inventate.
- Integrările sunt afișate drept active numai după configurare și verificare live.
- Sitemapul, canonicalele, robots.txt, datele structurate și feedul Merchant rămân coerente.
- Paginile admin, API-urile și datele personale nu sunt cache-uite de PWA.

## Handoff 2026-10-04 — comerț, fidelitate și remindere

- Ramură locală: `codex/live-commerce-loyalty`, pornită din ramura Cloudflare de referință.
- Livrare: curier 25 lei și Easybox 15 lei; lockerul rămâne selectat prin integrarea oficială SmartShip, iar tariful public este fix și validat pe server.
- Magic Stars: configurare admin, cont client, registru append-only, ajustări auditate, recompensă cu cod unic și sincronizare la utilizarea codului.
- Calendarul cadourilor: profil de cadouri, evenimente recurente, remindere e-mail idempotente la 12 și 3 zile, procesate de cronul orar existent.
- Autentificare și e-mail: Google OAuth și Resend citesc numai acreditări criptate introduse din Dashboard; nu există secrete în repository.
- Catalog: reduceri de 10–20 lei față de prețurile publice anterioare și feed Merchant unic, derivat din catalogul comandabil.
- Recenzii: nu au fost introduse testimoniale inventate. Fluxul autentic permite fotografie R2 și publică numai recenzii aprobate.
- Migrații noi, append-only: `0048_magic_rewards_calendar_real_discounts.sql` și `0049_magic_rewards_redemption_sync.sql`.
- Verificări: typecheck, 206 teste, lint, build, `git diff --check` și dry-run Cloudflare trecute; checkout mobil și desktop verificate local.
- Confirmat extern, read-only: Email Routing este activ pentru `contact@cutiutamagica.eu` și `comenzi@cutiutamagica.eu`, cu destinația verificată; proprietatea Search Console este accesibilă, dar sitemapul necesită retrimitere.
- Rămas pentru activare live: acreditările Google OAuth și Resend, accesul corect la Merchant Center, aprobarea trimiterii sitemapului și autorizarea explicită pentru push/deploy/migrații remote.

## Handoff 2026-10-04 — adevăr public, SEO și autentificare

- Subsol și checkout: badge-ul public Stripe a fost eliminat până la activarea reală, iar metodele inactive nu mai sunt prezentate drept disponibile.
- Prețuri: prețul anterior și economia au contrast explicit pe teme deschise și întunecate; eticheta publică este „Preț final”. Societatea este afișată corect ca neplătitoare de TVA.
- Conținut public: au fost eliminate formulările interne despre infrastructură, furnizori, configurări viitoare și operațiuni administrative. Caruselul „ecosistem” descrie numai servicii și tehnologii confirmate în aplicație.
- Autentificare: clienții folosesc exclusiv Google OAuth când acreditările sunt active; în lipsa lor pagina comunică simplu disponibilitatea viitoare și păstrează guest checkout. Administratorii se autentifică prin e-mail și parolă atât din `/cont`, cât și din `/auth`; `/admin` rămâne protejat.
- Dashboard: secretele pentru Google OAuth/GSC/Merchant, Resend, SmartShip, Stripe și celelalte integrări sunt centralizate în Seiful de conturi și persistate numai criptat. Verificarea Merchant folosește Merchant API v1.
- SEO: sitemapul are 44 de URL-uri publice unice, fără rute private; toate au răspuns local 200. Canonicalele, robots meta, JSON-LD, `robots.txt` și feedul Merchant au fost reverificate. Feedul conține numai produse comandabile și este marcat `noindex`.
- Identitate legală: migrarea append-only `0050_verified_legal_identity.sql` aliniază denumirea, numărul de înregistrare, sediul și regimul fiscal la datele oficiale verificate.
- Verificare vizuală: catalog, produs, checkout și autentificare au fost verificate la 390 px; catalogul și subsolul au fost verificate și desktop. Consola browserului nu a raportat erori sau avertismente pe fluxurile de autentificare testate.
- Efecte externe neactivate: nu s-au făcut push, deploy, migrare remote, configurări DNS sau salvări de chei. Activarea live a Google OAuth, Resend, Merchant/GSC și a providerilor de plată necesită conturile și cheile introduse de administrator, apoi verificare reală pe provider.

## Handoff 2026-10-04 — fluiditate upbar și checkout

- Upbar: praguri separate pentru restrângere și extindere, navigație centrată independent de logo și acțiuni, plus o tranziție care nu mai animează `backdrop-filter` în timpul scrollului.
- Raza decorativă a upbarului se stinge în zona centrală și nu mai traversează până peste controalele din dreapta.
- Linkurile principale și butoanele `.magic-button` au stări hover/focus mai clare, cu reflexie scurtă și suport pentru `prefers-reduced-motion` deja existent.
- Checkout desktop: lista produselor este limitată la 560 px, iar numele poate ocupa două rânduri; cardul promoțional rămâne separat și compact.
- Performanță landing: scrierile CSS de opacitate și parallax sunt deduplicate; pe ecrane tactile mici parallaxul continuu este oprit, iar fundalurile schimbă scena discret, fără amestec calculat la fiecare pixel de scroll.
- Verificare vizuală locală: home și checkout la 1280 px, respectiv 390 px; navigația mobilă nu se suprapune, iar checkoutul păstrează fluxul `Date · Livrare · Plată`.
- Verificări automate: typecheck, lint, 207 teste, build de producție și `cf:deploy:dry` trecute; consola browserului a rămas fără erori sau avertismente în home și checkout.
- Fără efecte externe: schimbările sunt locale; nu s-au făcut push, deploy, DNS sau configurări de servicii.

## Handoff 2026-10-04 — lizibilitate prețuri

- Caruselele schimbătoare de pe landing folosesc explicit tema de preț pentru fundal întunecat; prețul anterior, prețul actual și eticheta „Preț final” rămân vizibile pe fiecare scenă.
- Selectorii generici ai melodiei și sumarului mobil din checkout au fost restrânși, ca să nu mai micșoreze sau estompeze accidental textele din componenta comună de preț.
- Culorile comune pentru tema deschisă au contraste calculate de minimum `6.25:1`; tema întunecată are minimum `10.53:1` pentru prețurile verificate, iar eticheta „Preț final” are fundal propriu.
- Verificare vizuală locală: landing desktop și mobil, catalog mobil, produs mobil și sumar checkout mobil; prețurile vechi și finale sunt randate și nu se suprapun.
- Fără efecte externe: schimbările sunt locale; nu s-au făcut push sau deploy.

## Handoff 2026-10-04 — landing compact și acces public simplificat

- Consimțământ: banner public scurt și narativ, fără nume de furnizori; acțiunea principală acceptă, iar setările rămân secundare și permit o alegere granulară.
- Landing: notificările sunt compacte și apar sus, railul cu navigare/progres este în stânga, chatul pornește jos-stânga, iar după hero upbarul se retrage și rămâne accesul liquid-glass la coș în dreapta sus.
- Conversie: „Magia care urmează”, Magic Drop și subsolul au fost reduse ca înălțime și greutate vizuală. Calendarul explică și Magic Stars, favoritele și urmărirea comenzilor.
- Personalizare: teaserul este marcat „În curând”, iar `/personalizeaza` nu mai expune formularul comercial; ruta afișează numai o stare noindex de pregătire.
- Recenzii: nu au fost create testimoniale artificiale. În lipsa recenziilor aprobate, „Ecouri” rulează 10 idei editoriale etichetate explicit ca inspirație.
- Autentificare: `/cont` prezintă numai intrarea clientului. Accesul administrativ rămâne separat pe ruta dedicată existentă.
- Verificări: typecheck, lint, 33 fișiere / 207 teste, build, verificarea bindingurilor de producție și `cf:deploy:dry` au trecut. Home, `/cont` și `/personalizeaza` au fost verificate local la 1440 px și 390 px; consola browserului nu a raportat erori sau avertismente.
- Migrații și efecte externe: nicio migrare nouă; fără push, deploy, DNS, publicare sau configurări live.

## Handoff 2026-10-04 — pagini de produs tematice și compacte

- Pagina comună de produs păstrează aceeași structură și aceleași controale, dar fiecare slug primește o atmosferă cromatică proprie și fotografia sa în fundalul scenei.
- Galeria nu mai folosește înclinarea 3D la mouse; fotografia principală și miniaturile sunt afișate edge-to-edge, iar lightbox-ul păstrează navigarea prin swipe, săgeți și tastatură.
- „Despre cutiuță” a fost mutat sub galerie. Test drive-ul, selectorul de cantitate și CTA-ul pentru coș au fost compactate și redesenate, cu cantitatea explicit vizibilă.
- FAQ-ul are șase întrebări și comportament exclusiv: deschiderea unui răspuns nu mai întinde cardurile închise și închide răspunsul anterior.
- Formularul de recenzie permite alegerea cutiuței, deduce limba și țara din browser și nu mai afișează acele selectoare. Recenziile continuă să intre în moderare și să fie publicate numai după aprobare.
- Caruselul de recomandări este mai scund și avansează automat; se oprește la interacțiune și respectă `prefers-reduced-motion`.
- Verificare vizuală locală: produs disponibil la 390 px și 1440 px, două teme distincte, galerie, lightbox, cumpărare, FAQ, formular de recenzie și recomandări. Nicio eroare în consola browserului.
- Verificări automate: typecheck, lint, 33 fișiere / 207 teste, build de producție, verificarea bindingurilor și `cf:deploy:dry` au trecut. Wrangler a emis doar avertismentul local cunoscut pentru fișierul de log, fără să afecteze dry-run-ul.
- Migrații și efecte externe: nicio migrare nouă; fără push, deploy, DNS sau configurări live.

## Handoff 2026-10-04 — Magic Rewards pe activități

- Landing: secțiune compactă spre finalul paginii, cu invitație la cont și valorile esențiale: cont +5, recenzie aprobată +3, distribuire +1 cu maximum 5/zi și bonus aniversar +10.
- Conversie: regula publică și beneficiul real sunt aliniate la 5 Magic Stars = 5 lei; textele și pagina dedicată citesc configurația publică din D1.
- Cont client: activitățile eligibile, soldul, registrul, beneficiile și data aniversară sunt vizibile într-un singur centru. Pentru aniversare se păstrează numai ziua și luna, nu anul nașterii.
- Automatizare: contul, profilul de cadouri, primul moment din calendar, comenzile livrate, recenziile aprobate, distribuirile, recomandările, colecțiile și aniversarea acordă stele idempotent, cu limite pe perioadă. Cronul orar procesează și bonusurile aniversare.
- Dashboard intern: `/admin/rewards` are statistici pentru distribuiri și aniversări, plus catalog configurabil pentru activități, valori, limite și activare. Conversia administrativă este fixată la 1 stea = 1 leu pentru a evita promisiuni publice nealiniate.
- Migrare nouă, append-only: `0051_magic_rewards_activities.sql`; adaugă ziua/luna aniversării, catalogul activităților, evenimentele idempotente și integrarea lor în registrul append-only existent. Aplicată numai în D1 local.
- Confidențialitate și termeni: paginile legale descriu activitățile, limitele, registrul și utilizarea minimă a datei aniversare.
- Verificări automate: typecheck, lint, 33 fișiere / 208 teste, build, verificarea bindingurilor și `cf:deploy:dry` au trecut. Avertismentul local Wrangler privind scrierea logului nu a afectat rezultatele.
- Verificare vizuală locală: landing, pagina Magic Rewards, cont client autentificat și dashboard intern la 390 px și 1440 px; consola browserului nu a raportat erori sau avertismente.
- Activare live rămasă: migrarea `0051` trebuie aplicată remote înaintea codului, iar Google OAuth trebuie să aibă acreditările deja configurate. Nu s-au făcut push, deploy, migrare remote, DNS sau configurări live.

## Handoff 2026-10-04 — reorganizare și finalizare dashboard intern

- Navigația internă este grupată după flux: Principal, Comerț, Social Media Agent, Operațiuni, Clienți și creștere, respectiv Analiză și control. Pagina de intrare este „Prezentare generală”, cu indicatori D1, priorități, comenzi recente, canale și acțiuni rapide.
- Comenzile includ Magazin online, eMAG, Vinted, OLX, Okazii și Google Merchant. Formularul de adăugare creează o comandă D1 auditată, neplătită și neexpediată, folosind produsul și prețul real din catalog.
- Produsele sunt separate în disponibile și viitoare. Formularul de adăugare creează o ciornă D1 cu variantă, preț și inventar inițial, apoi deschide mini-dashboardul produsului pentru General, Media 01–06, documente, audio, 360°, animație, SEO, furnizori și sincronizare AVYRON.
- Social Media Agent reunește Agent Codex, Marketing și Postări și comunică explicit că agentul pregătește drafturi; publicarea externă rămâne în coada de aprobare și cere conector oficial verificat.
- Rutarea imbricată `/admin/products/:id` a fost reparată printr-un index separat, astfel încât mini-dashboardul nu mai este acoperit de lista de produse. Interogarea recenziilor din catalog folosește acum starea reală `approved`.
- Teste noi: creare produs cu variantă/preț/inventar și creare comandă manuală cu preț real, normalizare telefon și audit. Verificări automate trecute: typecheck, lint, 34 fișiere / 210 teste, build, `cf:types:check`, `git diff --check` și `cf:deploy:dry`.
- Verificare vizuală locală: toate cele 30 de rute din navigația admin au conținut, fără erori fatale sau depășire orizontală; prezentarea generală, comenzile, produsele, mini-dashboardul și Social Media Agent au fost reverificate la 390 px și desktop. Consola browserului nu a raportat erori sau avertismente.
- Migrații și efecte externe: nicio migrare nouă pentru această reorganizare; fără push, deploy, migrare remote, DNS, publicare socială sau activarea vreunui conector.

## Handoff 2026-10-04 — release final Cloudflare și indexare

- SEO public: toate cele 43 de URL-uri indexabile din sitemap au titlu și descriere unice, canonical exact, `index, follow`, Open Graph și Twitter Card. Toate cele 14 imagini de preview distincte răspund live cu tip de imagine valid.
- Indexare: `sitemap.xml` răspunde `200 application/xml`, conține 43 de URL-uri unice și exclude rutele private sau `noindex` (`/admin`, `/api`, `/auth`, `/cont`, `/comanda`, `/personalizeaza`). `robots.txt` și feedurile publice sunt servite separat.
- Identitate publică: faviconul a fost înlocuit cu simbolul Cutiuța Magică și este livrat în SVG, ICO, 16 px, 32 px, 180 px, 192 px și 512 px. Manifestul PWA public descrie magazinul, nu dashboardul administrativ.
- Verificări automate: typecheck, 35 fișiere / 212 teste, lint, build, `cf:types:check`, `git diff --check` și `cf:deploy:dry` au trecut.
- Baza de date: migrarea append-only `0051_magic_rewards_activities.sql` a fost aplicată în D1 production; lista remote confirmă că nu mai există migrări restante.
- Deploy production: Workerul `cutiuta-magica-store` a fost publicat pe domeniile configurate, versiunea `d23721c3-f14b-4940-877b-c681a8f3722e`. Paginile principale, produsul, Magic Rewards, personalizarea noindex, adminul noindex, sitemapul, robots, manifestul, faviconul și imaginea Open Graph au răspuns live cu 200.
- Verificare vizuală live: landingul și catalogul au fost verificate pe desktop și la 390 × 844 px; imaginile, navigarea, notificările, bara de progres și consimțământul se încarcă și se adaptează fără depășire vizibilă.
- GitHub: commitul local de release este pregătit, dar pushul către `AvyronTech/cutiutamagica` a fost oprit de verificarea de siguranță deoarece include 88 de fișiere și imaginile de campanie; este necesară confirmarea explicită a administratorului pentru acest payload și această destinație.

## Handoff 2026-10-12 — Metricool Web și monitorizarea agentului

- Identitate verificată în browser: Metricool brand `7230540`, proprietar `cutiutamagicaofficial@gmail.com`, fus `Europe/Bucharest`, Facebook Page Cutiuța Magică, Instagram `cutiutamagicaofficial` și TikTok personal `cutiua.magic`. Planul Free afișa 6 din 20 de postări folosite în luna curentă.
- Website: trackerul Metricool pentru `cutiutamagica.eu` este integrat în frontend numai după consimțământul existent pentru categoria „Experiență”; nu există un al doilea banner și nu se încarcă pe rutele administrative.
- Agent intern: `agent_marketing_orders` rămâne orchestratorul existent. Dashboardul afișează fluxul catalog → agent → aprobare → publicare → comandă, conectorii, GSC și prospețimea datelor.
- Monitorizare: cronul existent rulează o verificare internă fără apeluri externe, creează rulări auditate și notificări deduplicate pentru conectori neverificați, GSC neverificat/expirat și operațiuni eșuate.
- Migrare nouă, append-only: `0054_marketing_agent_connector_monitoring.sql`; adaugă referințe fără secrete pentru Metricool, Metricool Web, GSC și profilul Opera, păstrate `setup_required` până la verificarea backend/live repetabilă.
- Separare: Opera este executorul nativ pentru Cutiuța Magică; profilurile și filele AVYRON nu sunt fallback. AVYRON rămâne numai schimb asincron aprobat de statistici agregate și pachete de skill.
- Activare rămasă: după push/deploy și migrarea remote aprobate, se reia „Verify” în Metricool Web și se confirmă prima vizită. Tokenul GSC readonly trebuie salvat criptat în Seiful de conturi înaintea importului backend. Nu s-au făcut push, deploy sau migrare remote în acest handoff.

## Handoff 2026-10-17 — agent social nativ și marketplace-uri

- Ramură locală: `codex/marketplace-social-agent`, pornită din `codex/cutiuta-cloudflare-final`; nu s-au făcut push, pull request, deploy sau migrări remote.
- Skillul `cutiuta-magica-marketing-comenzi` include acum contracte distincte pentru producție nativă, previzualizare reală, limite Free, noutatea conținutului și operațiuni marketplace.
- Social: fiecare variantă trebuie generată și verificată în formatul destinației; elementele interactive există numai dacă sunt adăugate prin compositorul nativ și sunt funcționale. Metricool rămâne limitat la bugetul real al planului Free.
- Marketplace: eMAG folosește contractul API v4.5.1, Trendyol numai Product V2 și Order V2, iar Okazii este pregătit ca feed XML cu import manual auditat al comenzilor până la verificarea unui API oficial. Toate rămân `setup_required` până la verificarea sellerului și a conectorului.
- Vinted: listarea comercială este blocată în API și în dashboard; contul standard nu este folosit pentru produsele Cutiuța Magică, iar starea se reevaluează numai când Vinted Pro devine eligibil pentru o firmă înregistrată în România.
- Workers AI: bindingul `AI` este declarat, dar asistentul editorial rămâne neactivat, fără date personale, fără publicare automată și fără depășire plătită. Activarea cere verificarea limitei Free și aprobare administrativă separată.
- Migrare nouă, append-only: `0068_marketplace_social_agent_strategy.sql`; validată prin aplicarea integrală a migrărilor în D1 local. Schema locală este 68, cu eMAG/Trendyol/Okazii `setup_required`, Vinted `disabled` și Workers AI `setup_required`.
- Verificări: validatorul skillului, typecheck, 52 fișiere / 277 teste, lint, build, `cf:types:check`, `git diff --check` și `cf:deploy:dry` au trecut. Migrarea completă a fost aplicată numai în D1 local, iar o interogare read-only a confirmat schema 68 și stările conectorilor.
- Verificare vizuală: ruta locală `/admin/ai` redirecționează corect la autentificarea administrativă. Panoul autentificat nu a fost verificat vizual deoarece worktree-ul local nu are o sesiune sau acreditări admin; nu s-a copiat și nu s-a resetat nicio parolă.

## Handoff 2026-10-17 — retenție R2 și compactarea postărilor

- Migrare append-only: `0070_storage_retention.sql`; adaugă registrul și rulările de retenție, politica `storage.retention`, hashul de conținut și data compactării postărilor. Schema țintă este 70.
- Cron: jobul orar verifică aprobările deja finalizate și face inventarul eligibil cel mult o dată la 24 de ore. Nu listează și nu șterge obiecte R2 necunoscute; pornește numai din referințe D1 controlate.
- Retenție implicită: upload temporar la expirare, AI respins 7 zile, AI abandonat 14 zile, AI aprobat și nefolosit 90 de zile, copie socială publicată 30 de zile, copie socială arhivată 7 zile, payload complet al postării 90 de zile.
- Protecții: originalele de produs, vizualurile AI de tip `product_visual`, hero, audio, 360°, documentele, facturile, personalizările și backupurile nu intră în curățarea socială automată.
- Aprobare: fiecare lot are lista exactă, dimensiunile și `revisionHash`; ștergerea/compactarea este `critical` și cere cvorum Dashboard + Codex. Sursa este revalidată imediat înaintea execuției, iar eșecurile devin vizibile în monitorizarea agentului.
- După publicare: R2 poate fi eliminat după termen, dar D1 păstrează ID-ul extern, data, campania, produsul, platforma, plasamentul, UTM-ul, referințele media minime și SHA-256 al payloadului complet.
- Staging local: `.local-artifacts/` este ignorat de Git; noile randări intermediare trebuie create acolo sau în `/tmp`, iar repository-ul păstrează numai manifestul și sursele originale justificate.
- Verificări: typecheck, 54 fișiere / 285 teste, lint, build, `cf:types:check`, `git diff --check` și `cf:deploy:dry` trecute. Avertismentele de chunk Vite sunt preexistente și nu blochează buildul.
- Fără efecte externe: nu s-au șters obiecte din R2, nu s-a aplicat migrarea remote și nu s-au făcut push, deploy sau schimbări de lifecycle pe bucket.

## 5 decembrie 2026 · Scena din pagina Despre cutiuță

Pagina livrează prin SSR textele, capitolele și fotografia de rezervă. AssemblyStory încarcă Three.js când scena se apropie de zona vizibilă, grupează geometriile după material și limitează rezoluția în funcție de dispozitiv. Fotografiile de pe model provin din catalogul Pisicuță și Lună. Pentru verificare, derulează până la ultimul capitol, pornește manivela, apoi părăsește pagina. Cu mișcare redusă folosește butoanele de capitol.

Selecția implicită din GET /api/v1/story/scene folosește înregistrările publice aprobate, în ordinea Halloween, Pisicuță și Lună, You Are My Sunshine. Retragerea aprobării în catalog elimină înregistrarea din selecția publică. O înregistrare configurată explicit de administrator în setările scenei are prioritate.

Pagina principală descrie lista de produse prin ItemList. Datele Product și Offer complete apar pe paginile individuale. Verifică rezultatele comerciale și starea validării separat în Search Console. Publicarea folosește schema existentă 99, fără migrare. Atelierul de personalizare are un circuit de previzualizare separat.

## Bara de navigare și distribuirea paginilor

Meniul utilizatorului din Header reunește catalogul, prezentarea, configuratorul, coșul, livrarea, returul și accesul în cont. Preferința RO/EN se aplică navigării și se păstrează în browser. Coșul din meniu deschide același MiniCart ca butonul plutitor.

Paginile publice folosesc titlul, descrierea și imaginea din HTML-ul randat pe server. Cardurile editoriale din public/partajare au format JPEG 1200 × 630. Fiecare ghid nou necesită un card cadouri-{slug}.jpg. Pentru un produs, imaginea vine direct din catalog. Auditul SEO verifică și unicitatea imaginilor de distribuire pentru URL-urile canonice din sitemap.

## Pagini în engleză și audiții pe prima pagină

Pagina principală, catalogul, fișele de produs, configuratorul, prezentarea mecanismului, livrarea și returul folosesc aceleași componente în română și engleză. Perechile de URL-uri sunt în `src/lib/store-languages.ts`, iar traducerile în `src/i18n/en.json`. Pentru o pagină principală bilingvă verifică sitemapul, adresele canonical, alternativele reciproce și imaginea de distribuire din `public/partajare`. Fișa produsului folosește fotografia din catalog în ambele limbi. Contul și checkoutul sunt în română. Cele trei rute editoriale englezești retrase redirecționează permanent la paginile românești corespunzătoare.

În colecțiile de pe landing, fiecare card cu înregistrare publică permite audiția la cerere. Cardul citește asocierea media din aceeași sursă ca pagina produsului. Datele despre fișiere sunt solicitate când cardul se apropie de zona vizibilă, iar fișierul audio începe să se încarce la comandă.

Configurațiile noi primesc SKU-ul de familie CM-ATELIER-PERS și un cod individual CM-CFG derivat din ID-ul configurației. În fișa internă, fiecare serviciu suplimentar păstrează ID-ul serviciului și codul de facturare existent. Nu se atribuie GTIN pentru aceste coduri interne.

## Verificări pentru serviciile atelierului și returul voluntar

Registrul `policy_versions` furnizează textul aprobat pentru retur. Verifică textul în HTML-ul inițial al paginilor `/retur`, `/en/returns` și `/termeni-de-utilizare`, precum și în rezumatul configuratorului. Pentru checkoutul personalizat se folosește politica activă la înregistrarea configurației.

Catalogul public al atelierului oferă servicii cu status și preț active. Parfumul necesită și confirmarea de siguranță. Testul de integrare din `src/server/checkout.test.ts` acoperă aceste condiții. În testele de browser, scriptul `scripts/test-workshop-browser.mjs` verifică selecția modelului, capacul, perspectivele, fotografia, audiția și rezerva 2D; `scripts/test-workshop-gallery-returns.mjs` verifică galeria și formularul până la previzualizarea cererii.

## 11 decembrie 2026 · coș compact, EN și fluiditate

Lot local pe `codex/landing-layout-20261211`, fără push/deploy, peste `de5a91c` și baza remote `af94472`. Trei controale publice uniforme: coș, asistent, WhatsApp; eliminate notificările mari de coș. Traduceri inițializate înainte de SSR, linkuri EN în contextul corect, două fonturi hero preîncărcate pentru stabilitate. Caruselele și pollingul chat opresc lucrul inutil în fundal. Nu sunt migrații. Raport, rezultate și limite: `docs/qa/2026-12-11-storefront-controls-localization-performance.md`.

Suita completă a trecut (589 teste). GSC a acceptat retrimiterea sitemap.xml, dar fetchul reușit rămâne neconfirmat; auditul public nu a găsit probleme. Publicarea comună trebuie să reconcilieze și lotul local Workers `1cfe84e` / `908b4b9`, fără a pierde schimbările existente în worktree-ul inițial. Preview compilat local :8107 folosește numai fixtures de test.

## 11 decembrie 2026 · grafic operațional și reconcilierea refuzului

Ramură locală `codex/dashboard-order-status-20261211`, continuă lotul `0990c76`, fără push/deploy/migrare. Grafic compact sub cardul introductiv: 7/30/90 zile, sursă, număr/valoare, monede separate, animație reduced-motion, agregare D1 protejată cu `dashboard.read`.

Comanda cu sufix `F1987C60` a fost reconciliată LIVE, autorizat, după confirmarea refuzului în istoricul SmartShip/Cargus: cancelled/shipped, shipment exception, e-mailuri suspendate, fără restocare sau modificări financiare. Dashboardul live a fost verificat în Opera și arată Anulată. Nu se retrimit confirmări sau recenzii pentru această comandă. Codul permanent local sincronizează și orders, detectează refuzul chiar când awb_status este întârziat și păstrează distincția față de returul fizic. Raport și limite: `docs/qa/2026-12-11-dashboard-trend-shipment-refusal.md`.

La publicarea comună păstrează loturile anterioare și ramura Workers, nu reveni la checkoutul vechi din cwd inițial. Nu este necesară publicarea codului pentru a păstra corecția de date deja aplicată.

## 11 decembrie 2026 · cinci dosare de produs și modele 360° private

Ramură `codex/product-dossiers-360-20261211`, continuă `367ddc0`; fără push/deploy. Cinci GLB reale rectificate din fotografiile catalogului și zece documente specifice, fiecare PDF/DOCX: dosar revânzare/producție + cerere de drepturi nesemnată. Toate cele 25 de fișiere sunt deja în R2/D1 LIVE, dar private, draft, neaprobate; cinci configurații 360 dezactivate, schema live 112. Nu au fost trimise către branduri și nu justifică drepturi cleared.

Local: viewer GLB lazy/demand, aprobare vizuală separată de publicare/drepturi în Produse → 360°, model aprobat ca ultim element al galeriei, validare GLB la upload și în viewer. Migrarea 0113 adaugă numai informații verificate de utilizare/îngrijire și traduceri EN; aplicată local, NU remote. Identificatorii, EAN-urile, prețurile, stocurile și denumirea HP WB sunt păstrate. Fețele nefotografiate și conflictul dimensional HP sunt documentate; nu se prezintă GLB-urile ca matrițe sau CAD validate 1:1.

Raport, instrucțiuni, probe desktop/mobil și limite: `docs/qa/2026-12-11-five-product-dossiers-360.md`. Fișiere: `docs/partners/product-packets/2026-12-11`, manifeste: `docs/catalog/2026-12-11`. Typecheck/lint/build/dry trecute; suita completă 599 teste, apoi suita țintită 36 teste și 15 probe viewer + 7 probe în aplicație. Înainte de release reconciliază și loturile locale anterioare, inclusiv Workers `1cfe84e`/`908b4b9`; nu publica o bază veche.

## 11 decembrie 2026 · Google Business și Merchant Center

Configurări LIVE în Opera, fără deploy de site: descriere/nume/categorie cadouri, program online 08–20 luni–duminică, WhatsApp/sociale/plată, logo/copertă/două fotografii în Business Profile. Profilul rămâne neverificat și nevizibil. Nu s-a declarat magazin fizic: este în așteptare confirmarea situației reale, după vechea precizare „exclusiv online”. Nu inventa eligibilitatea prin curier sau firmă fictivă.

Merchant 5860088366: adresă corectată conform administratorului, suport și trei profiluri sociale salvate și reverificate; site verificat/revendicat, feed zilnic 5 produse fără erori de import. Feed limitat la România și listări gratuite online; retur existent verificat 14 zile. Etichetare automată activată. Asocierea GA4 567548605 pregătită dar neexecutată: confirmare de acces încă așteptată.

Contul Merchant rămâne respins pentru „Denaturarea adevărului”; reexaminarea cere identitate. Flux România/Organizație afișează document de înregistrare al firmei + act de identitate reprezentant + consimțământ; NU s-au trimis acte sau acceptat consimțământul. Se lasă pentru mai târziu conform cererii. Raport exact, limite și continuare: `docs/handoff/2026-12-11-google-business-merchant.md`. Nu declara Merchant sau GBP aprobate.

## 16 decembrie 2026 · Integrări comerciale și conturi Opera

- Merchant Center `5860088366` afișa cinci produse aprobate, zero limitate și zero neaprobate după eliminarea sursei duplicate `10804722593`, aprobată explicit de administrator. Sursa duplicată avea zero articole la ștergere. Sursa oficială `10783579723` a preluat din nou toate cele cinci articole din `/google-products.xml` la 00:33 EET, fără erori de fișier, și rămâne programată zilnic.
- Stripe Checkout în producție are portofelul Revolut Pay activ în configurația contului Cutiuța Magică. Disponibilitatea la plată depinde de eligibilitatea sesiunii Stripe. Integrarea directă Revolut Merchant necesită cheia proprie și validarea webhookului. Nu s-au efectuat plăți. Portalul SmartShip este accesibil și există două AWB-uri înregistrate. Verificarea read-only a cheii API în Livrare cere o sesiune admin.
- Portalurile eMAG Marketplace, OLX și Okazii au fost verificate în Opera. Conturile și profilurile comerciale sunt înregistrate în D1 cu metoda sesiunii de browser, unde este cazul. Sincronizarea API a acestor platforme nu a fost validată. Meta, Instagram, TikTok și Metricool au deschis conturile Benvora în sesiunea disponibilă. WhatsApp Web a cerut asocierea telefonului prin QR.
- D1 producție a primit o modificare auditată, limitată la dezactivarea Esteto și înregistrarea profilurilor și sesiunilor confirmate. Schema activă a rămas 127. Migrarea locală `0131_retire_esteto_channel.sql` păstrează decizia la actualizarea completă a schemei și conservă istoricul.
- Cod local în `codex/admin-overview-refinement`. Conturile comerciale folosesc înregistrările existente, cu legături între Platforme, Integrări și Conturi și dispozitive. Verificările API eMAG și Revolut Merchant sunt read-only la furnizor. Verificări locale în Chrome la lățimi 390, 768 și 1440 pentru cele trei ecrane. Capturi în `.local-artifacts/integrations-20261216`. Integrarea directă și orice mutație în platformele comerciale necesită verificarea contului și a permisiunilor. Fără push sau deploy în această rundă.

## 16 decembrie 2026 · Activitate în meniu, pagina Despre și alerte de stoc

- `/admin/about`, sub SEO și indexare, preia configurarea autorizată a melodiei și adaugă comutarea scenei interactive cu varianta ilustrată. Valorile din ultimele 30 de zile vin din agregatele existente, pentru cele două rute publice RO și EN. Audiția se numără la prima pornire reușită a secvenței, prin trackingul existent cu acord.
- Navigația afișează noutăți pentru Facturare, Livrare, Financiar, Comenzi, Chat clienți, Cutiuțe Personalizate, Recenzii, Stocuri și Clienți. Contoarele sunt calculate din datele operaționale vizibile rolului. Deschiderea secțiunii mută reperul D1 al administratorului curent. Istoricul de dinaintea migrării este exclus din reperul inițial.
- Workerul verifică orar stocul disponibil al fiecărui SKU urmărit din locațiile active, după rezervări și stocul de siguranță. La atingerea pragului 7 sau 3 trimite prin transportul de e-mail existent către adresa internă de notificări. Dacă ambele praguri sunt depășite între două verificări, se înregistrează pragul critic. Notificările și livrările sunt auditate și deduplicate. Alertele se rearmează după revenirea peste pragul respectiv.
- Migrarea `0132_admin_section_activity.sql` este aditivă și se aplică înaintea publicării codului. Testele au folosit date sintetice și transport de e-mail simulat. Chrome a verificat accesul, marcajele, salvarea setărilor și afișarea la 390, 768 și 1440 px. Capturi în `.local-artifacts/admin-activity-20261216`. Fără push, deploy, migrare remote sau e-mail de producție în acest lot.

## 16 decembrie 2026 · Lansare administrare, stocuri și conturi comerciale

- [PR #174](https://github.com/AvyronTech/cutiutamagica/pull/174), sursa runtime `c3ee549`, Worker `eb125f83-d8eb-4a10-b21a-602a499be6bd` la 100%, 01:03 EET. Integrează loturile de administrare din decembrie, inclusiv autorizarea pe secțiuni pentru marcajele din meniu. Modificările anterioare de storefront și SEO erau deja în baza verificată `ff9d130`.
- Migrațiile D1 0128–0132 au trecut pe copia de producție, apoi au fost aplicate în `cutiutamagica-db`. Schema live este 132, cu zero încălcări de chei străine. Backupul și reperul D1 de dinaintea migrării sunt locale, cu acces restricționat. Versiunea Worker anterioară este `adad30f5-d5d0-4dbf-989e-b06a8358c464`. Revenirea de Worker păstrează schema aditivă și comenzile noi.
- Verificare [CI](https://github.com/AvyronTech/cutiutamagica/actions/runs/49668369155), 819 teste locale, audit de dependențe fără vulnerabilități raportate, 19 rute admin la 390 și 1440 px, checkout și coș fără plasarea unei comenzi reale. Producție: 21 de redirecturi, 16 probe sitemap, 53 de URL-uri canonice, 5 produse Merchant, 0 pagini orfane și 0 probleme obligatorii. Pragul de transport gratuit este 300 lei, Easybox apare disponibil în configurație, iar Stripe este metoda online publicată.
- 70 de probe live de preț în RO și EN pentru carduri, oferte structurate, cantități 1/2/3/5 și coșuri salvate. Scriptul de audit recunoaște acum regulile Magic Duo și Trio și permite declararea unei promoții de volum configurate. Redarea „Ceas de poveste” a răspuns HTTP 200 după acționarea butonului de sunet. Scena Despre a returnat trei fragmente publice și 3D activ. API-ul administrativ a răspuns 401 fără sesiune.
- Alertele de stoc sunt incluse în cronul existent. Trimiterea s-a verificat cu date sintetice. Modelele 360 rămân private până la aprobare, iar accesul la conturile comerciale și validarea API rămân stări distincte.

## 16 decembrie 2026 · Afișare RON și controale publice

- Meniul păstrează limba și accesibilitatea. Preferințele vechi în EUR sunt ignorate la citire, iar afișarea folosește RON pe traseul comercial RO și EN. Storefrontul nu mai solicită cursul pentru afișare. Sumele comerciale și integrarea de plată folosesc fluxul existent.
- Panoul meniului folosește o suprafață translucidă cu estompare discretă și o variantă opacă pentru contrast ridicat și efecte reduse. Butonul audio are fundal transparent și pictograme pline. Pe desktop, bara laterală se retrage cât este necesar ca ambele controale să rămână accesibile.
- Au trecut 819 teste, verificarea TypeScript, buildul și dry-run-ul Cloudflare. Chrome și WebKit au verificat meniul, catalogul, coșul și checkoutul la lățimi între 320 și 1440 px. Capturile sunt în `.local-artifacts/ron-menu-glass/verified`, iar testul este `scripts/test-menu-preferences-browser.mjs`. Lot local pe `codex/storefront-ron-glass`, fără migrații sau configurare externă.

## 16 decembrie 2026 · Autentificare clienți și metode alternative

- `/auth` deschide formularul cu identificator și parolă. Identificatorul poate fi e-mail, telefon asociat sau nume de utilizator setat în Cont → Profil → Date de conectare. Pagina admin își păstrează ruta și fluxul propriu. Scena de atelier existentă este reutilizată la 3840 px pe ecranele potrivite, cu variante AVIF mai mici pentru mobil și ecrane standard.
- Migrarea aditivă `0133_customer_login_options.sql` precedă publicarea Workerului. Adaugă numele de utilizator unic, verificarea linkului în browser și asocierea Facebook. Același mesaj trimite linkul și codul de rezervă, valabile 10 minute. Confirmarea consumă provocarea atomic. Linkul deschis de pe alt dispozitiv solicită adresa folosită la cerere. Tokenurile sunt stocate sub formă de hash, iar linkul folosește un fragment și o confirmare POST.
- Google și e-mailul raportează disponibilitate în producție. Apple apare după configurarea existentă a ID-ului de serviciu și a cheilor Apple. Facebook apare după configurarea secretelor `CUSTOMER_FACEBOOK_APP_ID` și `CUSTOMER_FACEBOOK_APP_SECRET` și a callbackului HTTPS `/api/v1/reviewer/oauth/facebook/callback` în aplicația Meta a magazinului. Înainte de activarea publică, se verifică autorizarea aplicației Meta și un login real. Clientul își asociază Facebook din setările contului după autentificare. Asocierea folosește identificatorul validat la Meta, cu sesiunea magazinului verificată, fără asociere automată după e-mail. Opțiunea Instagram pentru profiluri profesionale rămâne în afara autentificării clienților.
- Validare locală cu 824 de teste, TypeScript, lint și dry-run Cloudflare. Chrome și WebKit au verificat formularul mobil și desktop, conectarea după nume și telefon, linkul deschis în alt browser și afișarea condiționată a furnizorilor. Migrarea a păstrat comenzile și conturile din setul local de verificare. Capturile sunt în `.local-artifacts/customer-login`. Lotul `codex/customer-login-refinement` include ajustările RON și de meniu anterioare. Configurările externe și publicarea rămân etape separate.

## 16 decembrie 2026 · Cont client, profil și avatare

- Contul păstrează rutele și secțiunile existente. Antetul afișează avatarul, legătura către profil și acțiunile către catalog, coș și checkout, după starea coșului. Navigarea afișează toate secțiunile disponibile pe rânduri adaptate ecranului. Profilul deschide întâi datele de contact și livrare, cu accesul și sesiunile în panouri separate.
- Migrarea aditivă `0134_customer_profile_details.sql` precedă Workerul. Telefonul de contact este separat de identificatorul folosit pentru conectare. Adresa de profil folosește infrastructura `customer_addresses`, legată de clientul autentificat. Checkoutul oferă aplicarea explicită a telefonului și adresei salvate pentru livrarea la adresă, fără a înlocui datele de destinatar pentru un cadou.
- API-ul de profil verifică sesiunea, originea mutațiilor și limitele de cereri. Fotografiile sunt pregătite local ca JPEG de 216 px și păstrate privat în R2. API-ul de redare este disponibil numai din sesiunea contului și exclude cache-ul. Schimbarea unui avatar nu modifică imaginea recenziilor sau comenzile istorice.
- [Avatarele atelierului](../public/brand/avatare) folosesc ImageGen integrat. Promptul comun cere ilustrații pătrate, centrate pentru decupaj circular, cu subiect distinct, lemn și alamă, lumină caldă, fundal întunecat și fără text. Cele zece subiecte sunt pisica în lună, cutiuța cu manivelă, bufnița, vulpea, steaua, cheița, cartea cu note, ciupercuța, felinarul și trandafirul sub clopot. Fișierele din magazin sunt JPEG de 216 px și se încarcă la deschiderea galeriei.
- Validarea a trecut cu 826 de teste, TypeScript, lint și dry-run Cloudflare. Chrome și WebKit au verificat secțiunile, salvarea și păstrarea datelor, alegerea și încărcarea avatarului, accesul privat și transferul adresei în checkout pe mobil. Capturile sunt în `.local-artifacts/customer-dashboard-profile`, iar migrarea a păstrat conturile, comenzile și adresele istorice pe copia de test. Lot local în `codex/customer-dashboard-profile`, peste loturile de autentificare și meniu.

## 16 decembrie 2026 · Studio 3D și reluarea personalizării din coș

- `/personalizeaza` folosește o cameră fixă pentru masa din sticlă și camera interactivă pentru cutiuță. Imaginea este mapată pe suprafața imprimabilă a profilului fără deformarea proporțiilor. Profilurile curente Bej și Negru definesc 55 × 41 mm pentru interior. Dimensiunile rămân cele din profil până la validarea fizică.
- Butonul „Salvează Personalizarea Cutiuței” salvează proiectul autentificat în registrul existent. Coșul, panoul coșului și checkoutul permit continuarea proiectului incomplet. Proiectul incomplet nu intră în totalul comenzii. O configurație validă folosește snapshotul și coșul existente. În admin, „Salvată în coș” diferențiază proiectele salvate explicit de cele salvate automat. Registrul afișează starea fotografiei și încadrarea, cu acces la imaginea privată limitat la fluxurile autorizate.
- Migrarea aditivă `0135_workshop_cart_intent.sql` precedă publicarea Workerului. Păstrează regula de un proiect editabil per cont și evidența separată a configurațiilor confirmate. Comenzile istorice și configurările expirate folosesc fluxurile existente. Pentru rollback se poate reveni la Workerul anterior păstrând coloanele aditive.
- Încărcarea folosește sesiunea clientului, verificarea originii, cote pe cont și IP, limita de 8 MiB și 6 megapixeli pentru rezultatul PNG. Serverul verifică semnătura, CRC, tipurile și ordinea secțiunilor, volumul datelor decomprimate și elimină metadatele. Fotografiile rămân în R2 privat. Acest control verifică structura fișierului. Un motor antivirus rămâne separat.
- Curierul preia estimarea configurată, iar lockerul afișează estimativ 11,99 lei înaintea pragului gratuit. Textul de retur provine din versiunea aprobată și activă. Modificările sunt locale pe `codex/workshop-stationary-cart`.
- Verificări locale cu 827 de teste și 145 de teste focalizate pe checkout, atelier și lista administrativă. Migrarea a păstrat conturile, comenzile și proiectele din baza de test, cu verificarea cheilor străine curată. Chrome desktop a confirmat că regiunea marginii mesei păstrează aceiași pixeli în timpul rotirii cutiuței. Chrome mobil și WebKit iPhone au executat salvarea, reluarea din coș și checkout, încărcarea și verificarea accesului la fotografie. Capturile sunt în `.local-artifacts/workshop-stationary-cart`.
## 16 decembrie 2026 · Hero Despre cutiuță și montaj pe piese

- Pagina folosește un prim-plan cinematic dedicat hero-ului, cu surse orizontală și verticală, AVIF responsive și fallback WebP. Decorul atelierului apare în secvența derulabilă. Dimensiunile modelului selectat sunt imediat după scenă.
- Montajul pornește cu baza, urmată de cele patru laturi, mecanism, capac și manivelă. Nivelul de detaliu se adaptează la dispozitiv, iar derularea înapoi inversează secvența. [Detalii și verificări](design/2026-12-16-about-cinematic-assembly.md).

## Handoff 2026-12-17 — jurnal editorial și eligibilitate Google Discover

- Patru articole originale în limba română, accesibile din Ghiduri și între ele prin legături interne. Fiecare are URL canonic propriu, titlu, descriere, Open Graph, copertă ilustrativă originală de 1600 × 900 px și variante responsive, 4:3 și 1:1, plus date structurate Article și BreadcrumbList. Conținutul este separat de prețurile catalogului. Copertele sunt ilustrații editoriale, fără referințe la Harry Potter.
- Surse: `src/data/editorial-articles.ts`, ruta `src/routes/articole.$slug.tsx`, componenta și CSS-ul editorial din `src/components/site`, imaginile `public/editorial`. Pentru un articol nou, adaugă un obiect în colecție și imaginile la dimensiunile existente, apoi rulează `npm run seo:guides` și verificările.
- Integrate în sitemapul principal, sitemap-guides.xml, sitemap.txt și llms.txt. Auditul SEO live verifică inclusiv Article și max-image-preview:large. Sitemapurile produselor, rutele canonice vechi și politica robots rămân valabile. Google Discover nu are o setare de activare: conținutul indexat poate deveni eligibil conform politicilor Google, iar afișările sunt raportate când există suficiente date.
- QA local pentru buildul de producție izolat: 4/4 articole HTTP 200, canonical și Article/BreadcrumbList SSR, 404 pentru slug necunoscut, coperte JPEG HTTP 200. Chrome 320, 390, 768 și 1440 px, WebKit 390 px, navigare din Ghiduri și între pagini, fără overflow sau excepții JavaScript. Capturi în `.local-artifacts/editorial-qa` (article-desktop.png, article-phone.png, guide-desktop.png, guide-phone.png). Typecheck, lint (un avertisment preexistent), build de producție, dry-run și cele 58 de teste țintite au trecut.
- Nicio migrare, integrare comercială sau configurare DNS necesară. După publicare verifică URL-urile live și notifică indexarea numai pentru articolele noi prin fluxul IndexNow și Search Console. Nu retrimite sitemapurile existente pentru acest lot.

## 17 decembrie 2026 · Moderare și afișare recenzii

- Ramură locală `codex/review-moderation-layout-20261217` de la `afe5a8a`. Dashboardul Recenzii are filtre directe cu numere reale și acțiuni contextuale Aprobă, Respinge, În așteptare, Retrage, Șterge și Restabilește. Nota privată și prioritatea în carusel se pot salva separat. Ora originală a trimiterii este afișată până la secundă în fusul Europe/Bucharest, inclusiv după moderare; pentru importuri se etichetează corect momentul importului.
- Migrarea aditivă `0137_review_archive.sql` păstrează recenzia și data originală, marchează ștergerea logică și menține integritatea stării. Recenziile șterse dispar din listele active și din evaluările publice; se pot restabili în așteptare prin același endpoint de moderare cu permisiuni, versiune și audit. Nu există ștergeri de recenzii reale în această rundă. Migrarea se aplică înaintea publicării Workerului, iar coloana aditivă poate rămâne la rollback.
- Landing pe mobil: media, steaua și numărul recenziilor publicate sunt centrate. Paginile produselor: număr de recenzii fără „aprobate”, săgeți centrate sub carusel și carduri mai compacte, cu textul original integral.
- Fișiere: `src/admin/pages/Reviews.tsx`, `src/server/api/reviews.ts`, `src/server/reviews.test.ts`, `src/components/site/ProductReviews.tsx`, `src/styles.css`, migrarea 0137. Typecheck, lint (avertismentul preexistent CarrierMark), build de producție, dry-run Cloudflare, 868/868 teste (120 fișiere), migrare locală și integritatea arhivei au trecut. Rularea completă locală utilizează maxWorkers=2 și testTimeout=15000 pentru resursele calculatorului.
- Preview izolat cu recenzii și cont QA sintetice: moderare completă și data nemodificată în Chrome desktop/mobil; landing și carusel verificate la 320, 390 și 1440 px, inclusiv eticheta EN. WebKit 390 px a trecut verificările în contexte separate pentru landing, produs și admin; navigarea rapidă într-un singur context WebKit a anulat o cerere chat existentă, fără legătură cu recenziile. Capturi: `.local-artifacts/review-qa/admin-desktop.png`, `admin-mobile.png`, `landing-phone.png`, `product-phone.png`, `admin-webkit-phone.png`. Nicio configurare externă necesară.

## 17 decembrie 2026 · Livrare în coș și eligibilitatea recenziilor

- În Magic Cart, componenta comună CheckoutDelivery nu mai repetă îndemnul privind datele de contact și adresa; rămâne mesajul de la finalul panoului. În checkout, îndemnul original și mecanismul de ofertare rămân active.
- Formularul public de recenzii enumeră modelele disponibile și epuizate; paginile modelelor viitoare afișează mesajul privind deschiderea recenziilor după lansare. API-ul refuză trimiterea pentru `coming_soon` și verifică atomic starea la inserare. Recenziile istorice și importurile administrative autentice sunt păstrate.
- Suita completă: 869/869 teste (120 fișiere). Teste dedicate: 35 trecute, incluzând refuzul produselor viitoare și acceptarea celor epuizate. Preview izolat cu catalog sintetic: Chrome desktop/mobil RO/EN și WebKit mobil, un singur îndemn în coș, opțiuni corecte în recenzii și zero erori JS. Checkout verificat separat. Capturi: `.local-artifacts/review-eligibility-qa/cart-phone.png` și `reviews-phone.png`. Nu s-au efectuat cotații reale sau comenzi. Typecheck, lint (avertismentul preexistent CarrierMark), build de producție și dry-run au trecut.
- Această completare nu adaugă migrare. Lotul precedent din aceeași ramură necesită migrarea 0137 înaintea deployului. Fără publicare sau configurări externe.

## 17 decembrie 2026 · Recenziile cutiuțelor personalizate

- În `/personalizeaza` și varianta EN `/en/personalised-music-box`, secțiunea „Păreri din atelier” se află imediat înainte de subsol. Refolosește formularul și caruselul evaluărilor existente, inclusiv stele, navigare prin săgeți și swipe, paginare, fotografii lazy-loaded, stare fără recenzii și suport reduced-motion. Sunt selectabile corpurile Bej și Negru configurate realmente în atelier. Fotografia este opțională pentru conturile autentificate, JPG/PNG/WebP cu maximum 5 MB; textul evaluării poate fi trimis și fără cont.
- Migrarea `0138_workshop_review_scope.sql` separă recenziile de atelier de cele ale produsului comercial, menținând datele vechi în categoria `product`. Aceeași bază D1, același R2, aceeași moderare și aceleași reguli Magic Stars. `GET /api/v1/reviews?scope=workshop` preia numai recenziile de atelier publicate; `POST /api/v1/reviews` acceptă `scope: workshop` și verifică existența corpului cu profil tehnic. Evaluările de atelier nu intră în ratingurile catalogului sau în datele structurate Product. În `admin/reviews`, filtrul de tip și previzualizarea autentificată a fotografiei (`GET /api/v1/admin/reviews/:id/photo`, private/no-store) permit verificarea înainte de aprobare. Fotografia publică existentă rămâne accesibilă doar pentru recenzia aprobată la momentul cererii.
- Fișiere: `src/routes/personalizeaza.tsx`, `src/components/site/ProductReviews.tsx`, `src/lib/reviews.ts`, `src/lib/reviews.functions.ts`, `src/server/api/reviews.ts`, `src/server/db/admin.repository.ts`, `src/admin/pages/Reviews.tsx`, `src/i18n/en.json`, `src/server/reviews.test.ts`, migrarea 0138. Evenimentul `review_submitted` utilizează proprietatea `scope`.
- Preview local izolat, cu date sintetice: formularul a încărcat o fotografie, endpointul public a refuzat accesul înainte de aprobare, administratorul a vizualizat-o și a aprobat recenzia, caruselul a afișat fotografia fără a afecta recenziile produsului standard. Chrome 320, 390 și 1440 px, WebKit 390 px (EN), fără overflow sau excepții JavaScript. Capturi în `.local-artifacts/workshop-review-qa` (`carousel-desktop.png`, `carousel-phone.png`, `carousel-webkit-en.png`, `admin-photo.png`). Typecheck, lint (avertismentul preexistent CarrierMark), build, dry-run Cloudflare, migrarea locală și 871/871 teste (120 fișiere) au trecut.
- Înainte de publicare se aplică 0137 și 0138, în ordine. Dacă există deja recenzii de atelier, orice rollback de cod trebuie să păstreze filtrul `review_scope='product'` în evaluările catalogului. Nu este necesară nicio integrare externă.

### Verificare înaintea publicării recenziilor atelierului

- Limita fotografiei folosește aceeași constantă de 5.000.000 octeți în formular și API. Fotografiile publicate trebuie revalidate la acces, astfel încât retragerea moderării să fie respectată; răspunsul de lipsă și previzualizarea administrativă nu se stochează în cache. Cele 31 de teste țintite au trecut, inclusiv limita din formular și retragerea fotografiei.
- Preflight D1: schema 136, migrări restante exact 0137–0138; ambele profiluri de atelier există. O copie privată a bazei de producție a trecut cele două migrări până la schema 138, cu 13 comenzi, 16 linii, 5 conturi și 12 recenzii păstrate integral, `integrity_check` și `foreign_key_check` curate. Verificarea agregată nu a identificat recenzii duplicate după e-mail și produs. Datele copiei rămân exclusiv locale și ignorate de Git.

## 17 decembrie 2026 · Costuri în fișa comenzii și Calculator Brut cu mai multe produse

- Fișa comenzii afișează pozițiile cu cantitate și valoare, suma produselor/serviciilor după reduceri, reducerile incluse, transportul clientului cu metoda salvată și totalul. Sumele provin din comandă; catalogul și tarifele de azi nu recalculează comenzile istorice. Costurile furnizorului de transport rămân distincte în registrul Livrare.
- Calculatorul existent din Financiar permite până la 20 de produse diferite cu cantități și prețuri proprii. Transportul se calculează per expediere, nu per produs; un plan nou pornește cu o expediere. Costurile avansate sunt în panouri extensibile, cu rezultat actualizat local. Planurile vechi își păstrează valorile per comandă și cantitățile, fără modificare automată în D1. Salvarea normalizează schema pentru reluarea idempotentă a cererilor.
- Avizul CMAV nu include transportul și serviciile fără marfă fizică. Fișa explică diferența între valoarea avizului și totalul comenzii/rambursului. Nu s-au modificat sau reemis documente existente.
- Nu este necesară migrare. Datele extinse folosesc JSON-ul din tabelul existent `admin_order_cost_plans`, cu autentificare, permisiuni și izolare pe administrator. [Administrare, formule și rollback](finance/2026-12-17-order-costs-calculator.md).
- Verificări: 907/907 teste în 126 de fișiere, inclusiv totaluri persistate, reduceri, transport zero, produse multiple, transport comun și planuri istorice; TypeScript, lint (numai avertismentul CarrierMark preexistent), build și dry-run Cloudflare trecute. Verificarea de securitate a surselor: 0 constatări. Preview local cu date sintetice, Chrome desktop 1440 px și WebKit iPhone 390 px: fișă comandă, calcule în timp real, salvare/redeschidere plan mixt, plan istoric și eliminarea unei poziții, fără overflow sau excepții JS. Capturi: `/tmp/cm-calculator-qa-screens/{order,calculator}-{desktop,iphone}.png`. Nu s-au făcut mutații externe pentru acest lot.

## 21 decembrie 2026 — consolidare SEO și operațiuni (PR #208)

- Referință runtime `de51899` / revizie testată `6eb7bbf`, Worker `56210750-6392-4e4f-b604-8792a9eb4008`, D1 155. Au intrat patchurile pentru catalog/Google Merchant și indexare, Melodii RO/EN, pregătire și recuperare Atelier, GA4 și încărcare mobilă, CTA-uri Jurnal, marjă/filtrul comenzilor, fișă de producție și notificări opționale după Vot Magic. Pragurile operaționale rămân NULL până la configurare, expedierea notificărilor necesită activare și aprobare administrativă.
- Cele două preview-uri vechi `lotr-rings`, `pirates` au fost arhivate prin 0155; rutele publice RO/EN sunt 404 corect. Nu reintroduce în catalog sau sitemap vechile modele; conceptele editoriale capitolul 04 și candidații capitolul 05 au identități distincte. Datele comerciale și istoricul sunt păstrate.
- Audit live: 83 URL-uri, șase produse, șase oferte Google, zero probleme obligatorii. Ambele GSC: cinci sitemapuri procesate cu succes, canonical `/en` confirmat la inspecție; Bing 83 descoperite, IndexNow 36 acceptate, Merchant 6 aprobate după refresh. GSC a atins cota manuală de indexare, iar Site Scan Bing nou a fost acceptat. [Raportul complet](qa/2026-12-21-seo-operations-consolidated-release.md).

## 22 decembrie 2026 — meniu vizitator și Vot Magic

- Meniul din Header are ordine proprie în `storefrontHeaderMenuKeys`: Arhiva între Livrare și Retur, Jurnalul imediat deasupra contului, Personalizează-ți cutiuța ultima după preferințe. Destinațiile contextuale și ordinea Footer rămân independente.
- Capitolele 04/05 folosesc un singur `ChapterBackdrop` în `landing-future-chapters`. Migrarea 0156 redenumește candidații activi Vot Magic cu păstrarea ID-urilor și a relațiilor. [Verificări și capturi](qa/2026-12-22-mobile-menu-vote-polish.md).

## 22 decembrie 2026 — rafinări storefront în lucru, nepublicate

- Ramura `codex/storefront-editorial-corporate-polish-20261222` pornește din merge-ul PR #210 (`8149ee5`). Include subsolul, hero-ul și navigarea Melodii, separarea Ghiduri/Jurnal și compactarea Atelierului pentru echipe Corporate. Fără migrare. Proprietarul a cerut publicare cumulativă după următoarele modificări; lotul rămâne local. [Raport](qa/2026-12-22-editorial-corporate-polish.md).

## 22 decembrie 2026 — rafinare Jurnal și navigare Corporate, lot local

- Același lot de design cumulativ în `codex/storefront-editorial-corporate-polish-20261222`. Corporate și paginile Jurnalului au butonul Înapoi integrat în hero. Jurnalul are scene editoriale distincte, carduri în paletă caldă, titluri de articol centrate, proză cu alineat, carusel manual de teme și subsol contextual. Articolul arhivat RO păstrează ruta sa și folosește partajarea și subsolul editorial.
- Partajarea utilizează URL-ul canonic localizat, linkuri de partajare Facebook/Threads/LinkedIn și opțiuni asistate de imagine/link pentru Instagram/TikTok. Nu se trimit postări și nu se schimbă conturi externe. Sitemapul, metadata și datele structurate folosesc imaginile editoriale noi; URL-urile sunt păstrate.
- Fără migrare D1. [Raportul și capturile de verificare](qa/2026-12-22-journal-editorial-refinement.md). Publicarea este amânată până la finalizarea lotului, conform cererii proprietarului.

## 22 decembrie 2026 — navigare și model universal cu detalii de înaltă rezoluție

- Lot cumulativ local `codex/storefront-editorial-corporate-polish-20261222`, peste `b2cc468`. Controlul comun Înapoi ocupă spațiu în fluxul conținutului, iar Jurnal, Corporate, Melodii, Despre cutiuță și Atelier folosesc rânduri integrate în hero. Verificări desktop și mobil, inclusiv 85 de adrese per profil.
- Scena universală și previzualizarea Atelier folosesc furnir fotografic, gravuri la rezoluție crescută, materiale și îmbinări rafinate și randare adaptivă a canvasului. Cinci etape și imaginile de rezervă sunt sincronizate cu modelul universal. Două carduri editoriale noi Pisicuță și Lună / You Are My Sunshine, cu imagini responsive, texte RO/EN și legături canonice. Sitemapul core actualizat. Fără modificări de stoc, preț, comandă, migrare sau configurare externă.
- [Raportul, lista verificărilor și capturile](qa/2026-12-22-back-navigation-assembly-detail.md). 1070 teste trecute; typecheck, lint, build și dry-run trecute. Publicarea rămâne pentru finalizarea lotului conform cererii proprietarului.

## 22 decembrie 2026 — Termeni și condiții

- Lot cumulativ local `codex/storefront-editorial-corporate-polish-20261222`, peste `0e6e06e`. Pagina oficială de termeni are cuprinsul la final, fără acțiunea rapidă de retur în hero. Actualizate condițiile pentru eMAG, Trendyol și Okazii, Atelier, cadouri, procesare și livrare, plată/facturare, experiențe digitale, felicitări și Vot Magic. Drepturile de retur și conformitate sunt păstrate, iar legătura către formular rămâne disponibilă în text.
- Ruta RO, noindex/follow și canonicalul existente se păstrează. Confidențialitatea nu își schimbă structura. Fără migrare, modificări ale tarifelor sau configurări externe. [Raport, referințe juridice și capturi](qa/2026-12-22-terms-and-conditions.md). Adresa geografică necesară informării juridice rămâne de validat conform handoffului anterior. Publicarea rămâne pentru lotul final.

## 22 decembrie 2026 — Magic Message Studio

- Lot cumulativ local `codex/storefront-editorial-corporate-polish-20261222`, peste `8fa8682`. Biblioteca RO/EN are căutare explicită, cu acțiuni Favorite/Creează/Filtre pe un singur rând, filtre pliate și grid de 2/3/6 coloane. Carduri calde nuc/auriu, rând utilitar și două CTA distincte pentru personalizare/felicitare. Transferul exact al mesajului, favoritele locale și corpusul existent sunt verificate.
- Fără migrare, modificări de catalog, SEO, furnizori sau publicare. [Raport și capturi](qa/2026-12-22-magic-message-studio.md). Build de producție, dry-run, typecheck, lint și cele 52 de teste țintite trecute; preview-ul și rutele au fost verificate pe Chrome/WebKit RO/EN, inclusiv 320, 390, 768, 1024 și 1440 px.
- Verificări finale: 1070/1070 teste în 146 fișiere. Smoke autentificare/dashboard/catalog/coș trecut pe desktop și WebKit mobil. Publicarea rămâne pentru lotul final.

## 22 decembrie 2026 — Despre noi și Cont

- Lot cumulativ local `codex/storefront-editorial-corporate-polish-20261222`, peste `82b3942`. Povestea atelierului are ierarhie centrată, cardurile valorilor sunt compactate, iar hero-ul contului și cardul de autentificare sunt centrați, cu beneficiile dedesubt.
- Rute EN reale pentru cele două pagini. `/en/about-us` are canonical independent, hreflang reciproc, preview social și includere în sitemapul core. `/en/account` folosește ruta privată existentă, cu aceleași reguli de autentificare, noindex, no-store și excluderi din cache/analytics. Pagina separată `/auth` rămâne în română; destinația EN este transmisă în fluxurile locale de logare. Fără migrare, integrare sau publicare externă.
- [Raport și capturi](qa/2026-12-22-about-account-refinement.md). Testele UI Chrome/WebKit RO/EN au verificat 320, 390, 768 și 1440 px, plus contul simulat. Publicarea rămâne pentru lotul final.
- Verificări: smoke Chrome/WebKit pentru autentificare/dashboard/catalog/coș trecut; build de producție și dry-run Cloudflare trecute. Suite completă 1073/1074, cu regresia GA4 remediată și verificată prin 108/108 teste țintite în revizia finală. Raportul detaliază rezultatele și limitele măsurătorilor de performanță.

## 22 decembrie 2026 — autentificare clienți

- Lot cumulativ local `codex/storefront-editorial-corporate-polish-20261222`, peste `b102057`. `/auth` are scenă de atelier responsive pe întreaga înălțime, variantă portret pe mobil, navigare sus, câmpuri de 52 px și acțiuni de 50–54 px. Google folosește etichetă RO, siglă și font oficiale locale. Accesul prin e-mail și înregistrarea au designuri distincte, iar Creează cont deschide starea proprie pe fluxul de e-mail existent. Eliminat linkul Cumpără fără cont din `/auth`.
- [Raport și capturi](qa/2026-12-22-customer-auth-refinement.md). Teste Chrome/WebKit la 320, 390, 768, 844 și 1440 px, fluxuri simulat verificate, smoke autentificare administrativă/dashboard/catalog/coș trecut. Typecheck, lint, build și dry-run trecute. Autentificarea cu furnizori reali și publicarea rămân pentru lotul final. Fără migrare sau integrare externă.
- Suite completă: 1074/1074 teste în 146 fișiere. Preview local disponibil în `http://127.0.0.1:8202/auth`; capturile afișează metode de conectare simulate pentru verificarea vizuală.

## 22 decembrie 2026 — lot cumulativ storefront și măsurare

- Lotul reunește rafinările descrise deasupra și corectează acoperirea RO/EN a navigării și conversiilor în GA4/raportul intern. Evenimentele noi transmit numai acțiunea confirmată, după consimțământ; schema 0157 păstrează agregatele existente. [Raport cumulativ](qa/2026-12-22-cumulative-storefront-release.md).
- Publicarea cumulativă este autorizată de proprietar. Verifică rezultatele CI și versiunea efectiv publicată înainte de a trata schimbările ca live.

### Confirmarea publicării lotului principal

- PR #211, merge `c759089`, Worker `c10e01ca-fe86-4383-8768-b2555a285ea9`, D1 157, 100% trafic. 1078 teste CI, 86 verificări responsive, 10 scenarii resurse critice și audit live 84 URL-uri/6 oferte fără probleme. GSC sitemap revizuit + text 84 procesate în ambele proprietăți; Bing IndexNow 31 acceptate și sitemap retrimis; Merchant sursa actualizată cu șase produse. [Dovezi și observații](qa/2026-12-22-cumulative-storefront-release.md).
- Verificarea suplimentară Bing a confirmat zero imagini cu atribut alt lipsă în HTML live. Titlurile de căutare ale Jurnalului au fost scurtate în patchul ulterior `codex/journal-search-snippets-20261222`, cu protejarea rutelor și a conținutului.

## 22 decembrie 2026 — rafinare Extra Magie și fișele produselor

- Ramură locală `codex/product-extra-magic-refinement-20261222`, bază `f545805`. Eliminată enumerarea de opțiuni deasupra playerului și eticheta melodiei de pe fotografie. Extra Magie folosește tipografie diferențiată, descrieri RO/EN și legătura către configuratorul de felicitări cu modelul selectat. Selectorul afișează Cutiuțe. Magic Express verificat pentru toate cele șase modele cumpărabile.
- Contul clientului și fișa comenzii admin citesc aceleași linii istorice, prețuri și selecții de exemplare. Migrarea aditivă 0158 adaugă rețetele celor două componente lipsă pentru Can’t Help Falling in Love; stocul separat din D1 așteaptă datele fizice confirmate ale administratorului, fără transfer automat din stocul cutiuțelor complete.
- [Raport și dovezi](qa/2026-12-22-product-extra-magic-refinement.md). Suite completă 1082/1082, typecheck, lint, build, dry-run, securitate și verificări RO/EN desktop/mobil trecute. Preview local cu inventar sintetic. Producția rămâne la versiunea publicată anterioară.

## 22 decembrie 2026 — capitolul 04 și moneda afișată

- Lot cumulativ local peste `16e8207`. Centrate pe axa caruselului toate textele introductive ale capitolului 04. RON/EUR restaurat în meniul utilizatorului și introdus în subsolul comun și în Jurnal, cu preferință manuală persistentă și alegere implicită după țara Cloudflare. Adapterul BCE folosește cursul oficial, cache orar și fallback RON. SSR, Merchant, checkout, plăți și documente rămân pe baza comercială RON.
- [Raport](qa/2026-12-22-currency-geolocation-and-chapter.md) cu 1090/1090 teste, probe de geografie în Workerul compilat, verificarea XML-ului oficial și capturi desktop/mobil. Fără migrare nouă sau publicare în producție; conectivitatea directă a Workerului public către BCE se verifică după publicare.

## 22 decembrie 2026 — Contul clientului, Magic Stars și livrare

- Lot cumulativ local după `89b414a`, pe `codex/product-extra-magic-refinement-20261222`. Migrare D1 aditivă 0159. Înapoi și deconectare integrate în cont, recomandări eligibile, dovezi private ale colecției cu moderare și 15 stele, carusel de recenzii, calendar cu planuri și Portofel și livrare cu adresă și preferințe independente SAMEDAY/FANbox. FANbox este preferință până la activarea expedierilor prin acest serviciu. [Handoff și verificări](qa/2026-12-22-customer-rewards-delivery.md). Publicarea este în așteptare.
