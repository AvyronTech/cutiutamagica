# SAMEDAY status-sync și denumirea melodiei Pisicuță și Lună

## Cauza și sursele verificate

Accesul API live a fost comunicat în tichetul SAMEDAY pe 18 decembrie, dar secretul Workerului nu era configurat. Adaptorul pregătit folosea vechiul endpoint `/api/client/awb/{awb}/status`, pe care răspunsul suportului îl declară retras. Documentația oficială v3.6 indică `/api/client/status-sync`, cu intervale de maximum două ore, `startTimestamp`, `endTimestamp`, `page` și `countPerPage`.

Citirea notei de unică folosință și păstrarea securizată au fost aprobate explicit. Accesul a fost testat numai prin autentificare și citire de evenimente; nu se emit sau modifică AWB-uri. Credențialele nu sunt în Git, D1, loguri sau browserul public. Nota a fost capturată criptat temporar înaintea închiderii și se transferă în secretul Cloudflare `SAMEDAY_API_CREDENTIALS`.

API-ul confirmă două livrări din 19 decembrie 2026: 15:19:33 și 17:23:26, ora României. Momentele sunt păstrate în UTC. Suma de ramburs declarată și decontarea bancară nu se deduc dintr-o livrare. `status-sync` nu furnizează dovada încasării și nu modifică automat `paid_bani`.

## Implementare și protecții

- Cursor unic în `operational_settings`, cheia `sameday.status_sync`; blocare temporară, reluare din pagina/intervalul confirmat, suprapunere de cinci minute și deduplicare stabilă.
- Cronul și acțiunea administrativă folosesc același adaptor. Maximum patru pagini de câte 100 evenimente pe execuție, timeout de opt secunde pe solicitare, un singur token pe lot și fără repetarea citirii mai devreme de un minut când cursorul este la zi. O restanță poate continua în lotul următor fără a aștepta o oră.
- Se păstrează exclusiv evenimentele AWB-urilor deja asociate magazinului, cu potrivirea exactă a numărului de colet. Nu se importă automat expedieri necunoscute și nu se dublează comenzile marketplace. Lotul de evenimente este scris printr-o singură instrucțiune SQL, nu printr-o interogare pentru fiecare rând.
- Evenimentele și cursorul avansează în aceeași tranzacție. O eroare nu sare peste pagini; se păstrează codul și apare notificare administrativă. O eroare SAMEDAY nu oprește programarea SmartShip.
- Statusul 9 și descrierea explicită, în sensul de livrare către client, confirmă primirea. Toate coletele așteptate trebuie confirmate. Un colet livrat pe retur nu confirmă primirea inițială.
- În istoricul Easyway verificat, statusul 145 corespunde depunerii expeditorului în locker; eticheta generică API poate spune „ridicat de curier”. Nu declanșează preluarea. Primul scan ulterior real în rețea este folosit pentru preluare.
- `shipping-insights.ts` păstrează reconcilierea tranzacțională, datele reale, protecția împotriva regresiei, stocurile, e-mailul de recenzie la +48 ore, Magic Stars și facturarea existentă. Documentele deja emise se reutilizează. Nu se trimit retroactiv mesaje de expediere pentru colete deja livrate.
- Nu se creează o tabelă, coadă, infrastructură sau abonament nou. Limitele curente sunt 500 AWB-uri locale per lot și 1.000 evenimente consultate per AWB; pentru depășirea lor este necesară extinderea controlată a paginării interne.

## Corecția produsului

Migrarea append-only `0143_kitten_melody_display.sql` corectează numai eticheta melodiei și textele actuale ale `product_kitten`: „You Are My Sunshine”. Fișierul audio, referința media, mecanismul, SKU, prețurile, stocul și URL-ul rămân intacte. Titlul produsului rămâne fără melodie. Nu se rescriu comenzile, configurațiile confirmate sau documentele fiscale istorice.

Catalogul și comenzile viitoare, inclusiv personalizările, citesc aceeași denumire per produs din `product_audio_config`. Sunt aliniate fallbackul, traducerile EN, enciclopedia, llms și scripturile pentru viitoarele documente. Datele locale noi primesc eticheta prin seedul curent; nu se rescrie migrarea istorică.

## Operare și rollback

În Comenzi, asociază AWB-ul emis în contul SAMEDAY corect, apoi folosește Actualizează trackingul. Predarea la locker, ridicarea curierului, primirea clientului și decontarea rambursului sunt etape distincte. Starea de plată se confirmă prin fluxul de ramburs existent, pe baza dovezii transportatorului/borderoului. Nu folosi suma declarată pe AWB drept dovadă de plată.

Rollbackul codului se face către versiunea verificată anterior; înainte de revenirea la adaptorul retras se dezactivează secretul SAMEDAY. Cursorul și evenimentele persistente pot rămâne pentru reluare. Migrarea de text este nedistructivă; o eventuală corecție ulterioară se face printr-o migrare nouă, fără ștergerea istoricului.

## Validare și publicare

Rezultatele finale ale testelor, PR-ul, schema și versiunea live sunt consemnate în receipt-ul publicării. Verificarea read-only API confirmă livrările; o simplă probă locală nu este prezentată drept confirmare a deploymentului sau a încasării.

### Compatibilitate Worker verificată live

Proba administrativă după PR #198 a identificat `Invalid redirect value`: data de compatibilitate a Workerului nu acceptă `redirect: error` fără un flag suplimentar. [Documentația Cloudflare Request](https://developers.cloudflare.com/workers/runtime-apis/request/) confirmă limitarea. Cele două cereri SAMEDAY folosesc `redirect: manual` și resping orice răspuns ne-2xx, fără urmărirea redirecționării și fără transmiterea credențialelor către altă destinație. Nu se modifică global data de compatibilitate sau alte integrări. Testul nou verifică explicit 302, lipsa unui al doilea apel și modul manual. Nu considera configurarea secretului drept probă a sincronizării: se verifică obligatoriu acțiunea administrativă în Workerul live.

### Facturarea avizului cu transport separat

La prima confirmare live a livrării, Oblio a respins factura care combina `referenceDocument` și `products`, cu mesajul exact „Nu puteti adauga produse pentru facturare prin referinta”. Avizul conține numai marfa; conversia lui fără linii suplimentare ar pierde transportul facturabil.

Conform [API-ului oficial Oblio](https://www.oblio.eu/api), factura completă a comenzii păstrează `noticeNumber` (BT-16), cu toate liniile de produs/serviciu și transport. Nu se cere conversia `referenceDocument` și nu se emite o a doua factură pentru transport. `useStock=0`, seria CM, protecțiile de TVA, SPV și verificarea totalului rămân cele existente. Legătura cu avizul este numărul BT-16 și registrul comenzii; nu se pretinde schimbarea automată a statusului de conversie din portalul Oblio.

Reluarea este permisă numai pentru respingerea deterministă exactă, fără identificator fiscal extern, fără factură locală și cu aviz emis, pe lângă vechile erori de configurare. Timeout-urile și răspunsurile incerte continuă să ceară reconciliere. Înainte de orice emitere se verifică în Oblio firma, seria CM și următorul număr, care trebuie să coincidă cu registrul local. Testele verifică 189,00 + 11,99 = 200,99 lei, referința BT-16, lipsa conversiei incompatibile, blocarea unei erori incerte și emiterea unică la reluare.

### Data livrării și corecția documentului CM-0012

Verificarea PDF a identificat că emiterea folosea `orders.completed_at` (momentul sincronizării) drept dată de livrare. Pentru expedierile confirmate, factura folosește acum cea mai recentă dată reală `shipments.delivered_at`; data internă rămâne fallback pentru fluxurile istorice fără expediere. Testul acoperă livrarea din 19 decembrie sincronizată pe 20 decembrie.

CM-0012 a fost corectată în aceeași înregistrare Oblio, înainte de transmiterea SPV: emisă 20.12.2026, livrare 19.12.2026, total 200,99 lei, referință CMAV 0002. Nu s-au schimbat numărul, sumele, clientul sau starea de încasare. Revizia PDF corectată se păstrează distinct, iar prima copie se arhivează; nu se trimite un al doilea e-mail de factură pentru aceeași comandă. Receipt-ul final confirmă separat arhivarea și starea SPV.
