# Magic Gift Mode și Magic Vote

Bază: ramura canonică Cloudflare `08df887`. Lot: `codex/magic-gift-vote`. Fără schimbări de preț, produse sau stocuri. Migrare append-only **0119_magic_gift_vote.sql**, numai în mediul local în acest lot. Starea publicării se verifică separat în receipt; documentul nu dovedește deploy.

## Cadou: operare

În `/cos` / `/en/cart`, bifa nebifată inițial „Această comandă este un cadou” deschide opțiunile. Aceeași componentă compactă este disponibilă în checkoutul existent; coșul complet rămâne opțional. Nu se introduc accesorii sau tarife noi.

Cumpărătorul completează în checkout propriile date de facturare. Dacă alege livrare directă, completează separat numele/telefonul destinatarului în modul cadou și, pentru curier, adresa lui. Pentru easybox nu se cere adresa de acasă a destinatarului. Curierul ori easybox-ul se selectează în fluxul actual. NETOPIA primește separat billing (cumpărător) și shipping (destinatar); comenzile istorice fără adresă billing păstrează fallbackul anterior. La ramburs, destinatarul plătește coletul, iar valoarea rămâne pe documentul curierului; interfața explică acest lucru. Etichetele obligatorii de siguranță/trasabilitate nu se elimină.

Parfumul folosește selecțiile existente pe fiecare exemplar, 15 lei/cutiuță, fără bifare automată. Ambalajul premium nu este adăugat automat de modul cadou.

Dashboard → Comenzi → deschide comanda: panoul Magic Gift Mode arată destinatarul, instrucțiunile fără prețuri comerciale/fără factură în colet, selecția parfumului din liniile comenzii, dedicația/QR-ul și starea transmiterii facturii. Eliminarea fizică a etichetelor este o operațiune a atelierului, nu o verificare software pretinsă.

## Documente și dedicație

Factura este emisă exclusiv prin operațiunea fiscală Oblio existentă. Modul cadou nu emite facturi înainte de această operațiune. După emitere, trimite către e-mailul cumpărătorului din snapshotul facturii un link verificat oficial Oblio. Numele/adresa destinatarului nu înlocuiesc datele cumpărătorului. Setarea generală de e-mailuri tranzacționale este respectată. Nu este o campanie comercială și nu înscrie pe nimeni la marketing.

Livrarea facturii are claim atomic, cheie de idempotency în transportul existent și stări pending/sending/sent/needs_review. Cronul orar existent preia maximum 20 de documente în așteptare. Trimiterile incerte/întrerupte nu se repetă automat; sunt marcate pentru reconciliere și semnalate administratorului. Nu se emite o nouă factură pentru a reîncerca livrarea. Documentele fiscale rămân în arhiva existentă, cu retenția ei.

Dedicația este text simplu, opțional, maximum 800 de caractere, salvat AES-GCM cu contextul ID-ului comenzii. Linkul `/dar/<token>` folosește 256 biți aleatorii; în D1 indexul public este SHA-256, tokenul original rămâne numai în payloadul criptat. Snapshotul comenzii este independent de modificările coșului. Pentru plata online dedicația devine accesibilă după confirmarea plății; comenzile anulate nu o expun.

Cumpărătorul primește linkul/QR-ul în confirmare și îl poate transmite digital destinatarului. Nu se creează obligatoriu niciun card fizic nou. Pagina conține numai dedicația, identitatea brandului și QR-ul ei, fără comandă, prețuri, client, adresă, telefon sau fotografii. Mesajele sunt randate ca text React; nu se interpretează HTML. Cine primește linkul îl poate deschide: acest lucru este explicat înainte de completarea mesajului.

Dedicațiile expiră după 90 de zile de la comandă și sunt eliminate prin întreținerea orară existentă. Progresul neconfirmat folosește cart-session criptat, cookie HttpOnly și retenția curentă a coșului. Numele, adresa și textul dedicației nu sunt puse în localStorage/sessionStorage, URL-uri de checkout ori analytics. Reluarea Recovery într-un browser nou păstrează regula de securitate existentă: nu transferă identitatea și datele private ale altei sesiuni.

## Magic Vote: operare

Landing RO/EN: **04 Magia care urmează → 05 Decide Magia → Personalizare**. Secțiunea este compactă, cu trei poziții într-un singur carusel, mișcare discretă din dreapta. Oprește avansarea când nu este vizibilă, pagina este ascunsă ori utilizatorul interacționează; respectă reduced motion și profilurile de efecte reduse. Nu încarcă motorul 3D și nu adaugă servicii externe.

Dashboard → Produse → **Magic Vote · Decide Magia**:

1. Încarcă fotografia autorizată prin biblioteca media existentă și copiază calea publică, de exemplu `/media/<id>` sau o imagine locală `/products/...webp`.
2. Completează titlul și descrierea în RO și EN pentru fiecare poziție, ordinea și imaginea.
3. Schimbă „În pregătire” în „Votare deschisă”. Imaginea universală și descrierile goale nu permit activarea.
4. Urmărește numărul real al voturilor. Închide votarea când ai decis importul; voturile nu creează automat stoc, produse sau precomenzi.

Cele trei poziții inițiale sunt **draft**, cu imagine universală și fără promisiuni despre modele neimportate. Nu se fabrică produse ori statistici. După primul vot, titlul/imaginea care identifică propunerea nu pot fi înlocuite; verificarea și actualizarea protejează concurența tranzacțional. Descrierea și starea rămân editabile. Nu există resetare a voturilor din această interfață; o viitoare campanie distinctă trebuie să păstreze istoricul, nu să schimbe sensul voturilor existente.

Votarea nu cere cont. La prima interacțiune este emis un cookie host-only HttpOnly, SameSite=Lax, Secure în HTTPS, semnat HMAC. Sunt verificate Origin, formatul/volumul cererii, honeypot, starea propunerii și limite D1 atomice. Unicitatea pe propunere/vizitator și propunere/conexiune oprește dublarea inclusiv după ștergerea cookieului pe aceeași rețea. Nu se salvează IP-uri în clar sau adrese de e-mail. Limitarea pe rețea poate include mai multe persoane de pe aceeași conexiune; nu poate demonstra identitatea unei persoane și nu elimină toate abuzurile de pe rețele distribuite.

Cookieul și amprentele individuale au orizont de 90 de zile. Întreținerea arhivează numai totalurile, apoi elimină voturile/amprentele expirate, fără să piardă ori să dubleze numărătoarea. Răspunsul public listează numai propunerile și totalurile, cu cache de browser 30s; nu personalizează HTML-ul homepageului cu date din cookie. Datele administrative rămân no-store, protejate prin catalog.read/catalog.write și audit. Actualizările au versiune și resping suprascrierile concurente.

## API și integrare

- `GET /api/v1/magic-vote`: trei propuneri și numărătoarea agregată.
- `POST /api/v1/magic-vote/session`: emite/validează cookieul semnat, întoarce voturile deja făcute de acel browser.
- `POST /api/v1/magic-vote`: candidat + honeypot, fără cont/date de contact.
- `GET/PATCH /api/v1/admin/magic-vote`: permisiuni catalog + Origin + versiune + audit.
- `GET /api/v1/gift/<token>`: numai dedicație validă; privat/no-store/noindex/no-referrer și rate limit.
- `GET /api/v1/admin/orders/<id>/gift`: permisiunea orders.read, datele operative și QR, niciodată public.
- `checkout.gift` extinde schema existentă de cart-session; `gift` extinde schema existentă a comenzii și cotării transportului. `order_addresses` păstrează adresele shipping/billing; nu există un al doilea coș sau checkout.

## SEO, confidențialitate și publicare

Homepageul și coșul RO/EN reutilizează paginile și canonicalele existente. Magic Vote nu creează URL-uri indexabile per candidat. Dedicațiile nu sunt incluse în sitemap și au noindex/no-store/no-referrer; PWA le exclude, iar GA4, Metricool și growth tracking nu primesc URL-urile lor. `llms.txt` descrie numai funcțiile reale, fără a indexa dedicații sau a promite stoc pentru propuneri.

Actualizarea juridică pregătită este în [ciornă](../legal-drafts/magic-gift-vote-privacy.md); documentele juridice publice nu au fost modificate automat. La publicare trebuie validat textul, aplicată migrarea 119 înaintea Workerului și păstrate secretele existente. Nu se activează servicii plătite sau DNS. Nu există schimbări în infrastructura AVYRON.

Rollback: Workerul anterior ignoră tabelele aditive. Păstrează comenzile, facturile și schema 119; închide votarea prin starea closed, fără ștergerea rezultatelor. Nu reseta baze și nu înlocui istoricul Git.

## QA

Rezultatele exacte sunt consemnate în raportul local/receipt. Suita completă înaintea ultimei verificări țintite: 770 teste / 108 fișiere. Testele suplimentare acoperă recipientul până în payloadul AWB mock, fără a comanda un curier real. Browserul verifică RO/EN, 320/390/1440 și WebKit, persistența și absența datelor private din stocarea persistentă; nicio comandă sau trimitere reală de e-mail. Testele software nu confirmă eliminarea fizică a etichetelor, scanarea pe o imprimare ori livrarea efectivă prin curier.

### Reproducerea verificării locale

Cu Node compatibil cu `node:sqlite`, într-un build local, fără secrete sau transporturi reale:

```bash
npm run build
node scripts/security-stage.mjs --output=/tmp/cutiuta-security-built-gift-vote
node scripts/setup-gift-vote-qa.mjs
node node_modules/wrangler/bin/wrangler.js dev --config=/tmp/cutiuta-security-built-gift-vote/server/wrangler.json --local --persist-to=/tmp/cutiuta-security-gift-vote/state --port=8091
# În alt terminal:
node scripts/test-gift-vote-browser.mjs
node scripts/test-gift-vote-admin-qr.mjs
```

Fixturele și cookieul owner sunt numai locale, în directorul temporar nominalizat, cu fișier privat 0600. Scripturile resping originile de producție. Nu folosi starea QA drept copie a bazei reale. Nu există verificări fizice sau mesaje reale în aceste scripturi. Nu rula repetat setup peste coșuri QA pe care dorești să le păstrezi: cheia generată este nouă; pornește un mediu temporar separat pentru sesiunea de verificare.
