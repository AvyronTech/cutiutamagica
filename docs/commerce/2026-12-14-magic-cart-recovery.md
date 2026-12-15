# Magic Cart Recovery / Intelligence

Stare: implementare locală pe `codex/magic-cart-recovery`, din `d44c5b1`. Migrarea 118 nu este aplicată în producție. Automatizarea este oprită implicit, iar textele juridice reformulate sunt în [ciornă pentru validare](../legal-drafts/2026-12-14-cart-recovery-privacy.md). Nu s-au trimis e-mailuri reale în verificări. Ultima cerere a administratorului solicită formulări mai prietenoase; nu este o aprobare a variantei reformulate.

## Arhitectura reutilizată

Același `carts`, `cart_items`, ShopProvider, checkout, cookie HttpOnly, AES-GCM și debounce de 1,6 s din Magic Cart. Setările/versionarea/auditul folosesc `operational_settings` și `business_activity`; livrarea folosește Queue/cron existente, `sendEmail`, `provider_operations`, Resend și limitele globale ale centrului E-mail. Reducerile folosesc `promotions`, `promotion_codes`, `promotion_redemptions` și validarea existentă din checkout/facturare. Fără un alt sistem de clienți/coșuri, abonament nou sau modificări la Magic Rewards.

`0118_magic_cart_recovery.sql` este append-only: metadate de acord și etapă în carts; registru de livrări, observații anonime, legături pentru cupoane private și suprimări temporare. Nu înscrie e-mailuri istorice. Niciun rând demonstrativ în migrare. SKU-urile și prețurile catalogului nu sunt schimbate.

## Reguli de recuperare

- Abandonul statistic: produse reale, checkout început, o oră de inactivitate. Coșul doar adăugat fără checkout nu este numărat ca abandon. Un coș este observat o dată; revenirea semnată nu generează o observație duplicată.
- Seria are maximum trei etape, la 1/24/72 ore de la ultima activitate relevantă. Nu este o garanție de expediere la secundă: indisponibilitatea, cotele și programarea pot amâna. Queue suportă întârzieri de maximum 12h; etapele mai îndepărtate se reprogramează eficient. Cronul orar repară programările lipsă.
- După o etapă întârziată, următoarea păstrează intervalul minim (23h, respectiv 48h) față de trimiterea efectivă. Nu se trimit trei mesaje restante deodată. Același coș nu recreează etape la editare. O selecție mai nouă cu aceeași adresă înlocuiește seria veche; maximum trei mesaje/adresă în șapte zile, cât timp sesiunile eligibile există.
- E-mail 1 fără stimulent nou; prețul reflectă Duo/Trio, parfumarea și un cod deja eligibil. Un cod expirat nu este promis. E-mail 2 prezintă numai beneficii reale, audiții și recenzii publicate, fără promovarea personalizării indisponibile.
- E-mail 3 oprit implicit. Numai reducere individuală fixă, dacă administratorul confirmă costurile și rezerva operațională, toate costurile variantelor există și marja rămasă respectă ambele praguri. Implicit: minimum 30 lei / 20%, rezervă 15 lei; acestea sunt praguri configurabile, nu costuri declarate ca măsurate. Suma stimulentului este inițial zero. Lipsa costurilor nu produce o ofertă fictivă.
- Cupoanele sunt de unică folosință, cu expirarea coșului, legate de hashul adresei și de modelele/cantitățile exacte. Checkoutul revalidează costurile și marja la utilizare. Nu se cumulează cu alt cod; Duo/Trio este deja inclus în baza verificată. Costul parfumului nu subvenționează marja stimulentului. Documentele comerciale existente primesc reducerea prin același flux.
- O comandă plasată după începerea coșului, inclusiv de pe alt dispozitiv cu aceeași adresă, oprește mesajele. Dezabonarea, bounce și complaint opresc seriile asociate și scurtează retenția datelor private la intervalul obișnuit fără acord (implicit 72h), fără să prelungească un termen mai scurt existent; opozițiile din newsletter sunt respectate. O trimitere cu rezultat incert rămâne pentru reconciliere umană în furnizor, fără retry orb.
- Limite proprii implicite 20 mesaje/zi, 300/lună, maxime configurabile 50/500, în interiorul cotelor globale existente. Claim atomic pentru aceeași livrare și limitele globale ale recuperării; conținutul se amprentează înainte de prima încercare. Dacă se schimbă la retry, trimiterea se blochează pentru verificare.

## Acord, date private, linkuri

Checkbox separat, nebifat, afișat numai dacă masterul și validarea juridică sunt active. Adresa validă este necesară pentru bifare. Schimbarea adresei anulează dovada acordului; checkboxul din draft nu înlocuiește dovada serverului. Acordul include versiune, dată, hashul adresei și revizia coșului. Nu este creat automat un abonat la newsletter.

Datele de contact/adresă rămân AES-GCM în coș; nu se pun în URL, dashboardul statistic sau loguri. Coș fără acord: implicit 72h de inactivitate, configurabil maximum 7 zile. Coș eligibil: implicit 14 zile, configurabil 4–30 zile, astfel încât etapa 72h să aibă timp de procesare; indiferent de editări, aceeași dovadă de acord nu prelungește păstrarea peste 30 zile de la acord. Refuz imediat după expirare, ștergere fizică la următorul cron. Observațiile fără identitate și registrul de livrare sunt curățate după 31 zile; hashurile pentru opoziții maximum 30 zile. Comenzile/facturile au retenția lor distinctă.

Linkul de reluare este semnat HMAC, cu scop și expirare, în fragmentul URL. Fragmentul este eliminat imediat din bară și nu este trimis serverului prin GET/referrer. Este necesară o apăsare explicită, pentru ca scanerele de e-mail să nu înregistreze recuperări. Restaurează numai produsele/parfumarea/codul eligibil, niciodată numele, telefonul sau adresa din alt dispozitiv. Coșul existent este înlocuit transparent la confirmare. Accesul la datele checkoutului rămâne protejat de sesiunea comercială existentă.

Dezabonare: GET afișează confirmarea, POST semnat oprește mesajele. Antete `List-Unsubscribe` și `List-Unsubscribe-Post` pentru dezabonare directă. Nu există pixel de deschidere; clickul este acțiunea verificată de reluare, nu simpla încărcare a paginii.

## Operare în limba română

1. Intră în **Magic Recovery Cart → Raport** (`/admin/cart-recovery`). Alege 7/14/30 zile. Valorile sunt zero dacă nu există observații; exemplele din mandat nu sunt încărcate.
2. Verifică produsele, etapa abandonului, activitatea, istoricul și motivele omiterii. Comenzile sunt atribuite numai după un click de reluare verificat; comenzile anulate/returnate, rambursările integrale și plățile online neconfirmate nu intră în rezultatele recuperate. Rambursările parțiale reduc valoarea raportată. Pentru ramburs este valoarea comenzii, nu încasare garantată. Stimulentele costă în raport doar când sunt rezervate/consumate de o comandă eligibilă.
3. În **Configurare**, editează subiectul și mesajul fiecărei etape. Sunt permise numai `first_name`, `product_names`, `selection_total`, `benefit`. Tot conținutul este escaparat HTML; nu se execută cod. Există variante EN native, opțional editabile, și preview fără trimitere. Previzualizarea folosește un produs disponibil real și este etichetată demonstrativ, fără a altera statisticile.
4. Confirmă juridic textul efectiv publicat și setează retenția/cotele. Salvările concurente sunt protejate de versiune. Permisiuni existente `integrations.read/write`, aceeași origine, audit în business_activity.
5. Pentru etapa 3, verifică valorile reale `product_variants.cost_bani`, toate costurile operaționale/taxe și regula de marjă. Activează explicit etapa și suma numai după acest control. Nu bifa costuri verificate pe baza exemplelor QA.
6. Configurează și probează webhookul Resend înainte de master. Indicatorul „cheie configurată” nu dovedește că endpointul există în portal.
7. Pentru oprire, debifează masterul. Pentru rezultat incert, verifică provider_operations și furnizorul după cheia `cart-recovery/<delivery-id>`; nu șterge registrul și nu genera o cheie nouă pentru aceeași încercare.

## API și integrare Resend

- `GET /api/v1/cart/recovery/config`: eligibilitatea afișării acordului, versiune/text, fără date personale.
- `GET/PUT /api/v1/admin/cart-recovery`: raport/setări; PUT cere `expectedVersion`.
- `POST /api/v1/admin/cart-recovery`: preview local HTML/text/subiect, fără expediere.
- `POST /api/v1/cart/recovery/resume`: token semnat și Origin identic; produse revalidate server-side.
- `GET/POST /api/v1/cart/recovery/unsubscribe`: confirmare / oprire fără cont.
- `POST /api/v1/webhooks/resend`: verifică antetele Svix și corpul brut (max.64KiB), toleranță 5 minute. Evenimente: `email.delivered`, `email.bounced`, `email.complained`. Potrivire exclusiv pe ID-ul exact emis de furnizor; replay idempotent. Datele brute nu sunt persistate.

În contul Resend **al Cutiuței Magice**, configurează endpointul `https://cutiutamagica.eu/api/v1/webhooks/resend` cu cele trei evenimente, după publicarea endpointului. Secretul semnăturii se păstrează exclusiv în Cloudflare secret `RESEND_WEBHOOK_SECRET`. API key existentă este reutilizată; expeditor/contact/reply-to prin mecanismul de corespondență existent, nu prin contul AVYRON. Nu trimite cheile în chat.

Control read-only al connectorului Resend în această sesiune: are numai domeniul `avyron.ro`, fără webhookuri. **Nu este probă despre contul magazinului și nu a fost modificat.** Configurarea reală și un eveniment semnat din contul Cutiuței rămân de verificat. Masterul refuză activarea fără credential Resend și secret de webhook, dar existența endpointului în portal se verifică separat.

Reguli de referință: [Legea 506/2004, art.12](https://www.ancom.ro/wp-content/uploads/ancom/articles/file/lege%20506_2004.pdf), [fereastra Resend pentru idempotency](https://resend.com/blog/engineering-idempotency-keys). Nu se deduce acord comercial din simpla completare a e-mailului pentru comandă.

## QA, limitări și rollback

Testele software folosesc SQLite izolat, timp controlat unde este necesar și fetch Resend simulat. Nu dovedesc livrarea reală într-o căsuță. Preview local fără cron, chei sau trimiteri live; probele desktop/mobile sunt în `.local-artifacts/cart-recovery` (ignorate Git). Rezultatele finale se adaugă după rulare.

Înainte de activare: aprobarea textelor juridice efective, publicarea lor, aplicarea migrației 118 după backup, buildul compatibil și webhookul semnat din contul corect. Primul test real necesită un destinatar controlat și verificare distinctă de livrare/click/oprire la comandă. Nicio campanie istorică sau stimulent nevalidat.

Rollback operațional: master OFF; păstrează migrarea și registrele append-only. Revenirea la buildul anterior nu șterge datele și nu trimite mesaje, dar nu mai execută curățarea specifică recuperării; dacă rollbackul durează, trebuie menținută curățarea retenției. Coada cu mesaje v7 este sigur ignorată de consumatorul anterior, însă se verifică DLQ. Nu elimina schema 118 sau cupoanele folosite de comenzi. Nu face reset de DB, force-push sau ștergere a istoricelor.

### Rezultate verificate în această rundă

- `npm test`: **734 teste / 106 fișiere**, toate trecute. Include 11 scenarii server dedicate recuperării și validarea contractelor; fără date clienți și fără trimitere reală.
- Browser: **7 scenarii trecute**, Chromium desktop/tabletă/320/390 px, preferință EN și WebKit mobil. Acord inițial nebifat, adresă validă înainte de bifare, dovadă server la revenire, anulare la schimbarea adresei, lipsa datelor private din stocarea browserului și reluare semnată fără identitatea originală. Fără erori JavaScript sau overflow în scenariile verificate. Trei e-mailuri previzualizate la desktop și mobil.
- Typecheck, lint, build și dry-run Cloudflare au trecut; verificarea sursei de securitate nu a identificat secrete sau funcții privilegiate neprotejate. Se reexecută verificările finale după orice schimbare ulterioară.
- Verificare read-only a secretelor Workerului de producție: secretul de criptare există; `RESEND_WEBHOOK_SECRET` lipsește. Resend poate fi configurat prin credențialele criptate existente, nu este demonstrat de absența unei chei API în lista Cloudflare. Nicio cheie nu a fost extrasă/publicată.
- Canonicalul a fost reverificat prin fetch: baza `d44c5b1` nu a fost depășită pe `origin/codex/cutiuta-cloudflare-final`. `main` este mai vechi; nu înlocuiește baza Cloudflare. Migrarea 118 este validată numai local, fără modificarea datelor istorice remote.

Capturi locale: `admin-desktop.png`, `admin-phone.png`, `checkout-*.png`, `resume-phone.png`, `email-{1,2,3}-{desktop,phone}.png`. Fișierele HTML/text ale e-mailurilor se află în același director ignorat `.local-artifacts/cart-recovery`. Script reproductibil: `node scripts/test-magic-cart-recovery-browser.mjs`, cu `RECOVERY_QA_CONFIG` către fișierul privat al unei baze de test temporare, niciodată către producție. Nu folosi rezultatele browserului drept probă de livrare în Gmail/Outlook sau de activare live.
