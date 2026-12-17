# GSC și cumpărături — verificare 17 decembrie 2026

## Surse și delimitare

Verificare directă în Opera, în cele două proprietăți autorizate: `sc-domain:cutiutamagica.eu` și `https://cutiutamagica.eu/`. Merchant Center verificat: Cutiuța Magică, `5860088366`. Starea indexării de mai jos provine din Google, distinct de verificările HTTP/HTML locale. Cele două proprietăți acoperă același site și nu reprezintă două indexuri separate.

## Indexare și sitemapuri

Ambele proprietăți afișează **51 pagini indexate**. Raportul Pagini este actualizat la 14 decembrie; inspecția unui URL poate avea date mai recente. Proprietatea de domeniu are 10 URL-uri excluse, iar cea HTTPS are 9, deoarece adresa HTTP nu intră în prefixul HTTPS.

Toate cele cinci intrări de sitemap sunt la **Succes**, în ambele proprietăți:

| Intrare | Ultima citire | Pagini descoperite |
| --- | --- | ---: |
| `/sitemap.xml?revision=f1f404e` | 17 decembrie | 57 |
| `/sitemap.txt` | 16 decembrie | 53 |
| `/sitemap-core.xml` | 14 decembrie | 16 |
| `/sitemap-products.xml` | 13 decembrie | 14 |
| `/sitemap-guides.xml` | 11 decembrie | 23 |

Nu s-a retrimis niciun sitemap. Diferența dintre 53 și 57 include cele patru articole noi din `/articole/`; data raportării diferă. Nu se declară indexate doar pentru că sunt în sitemap.

Inspecția individuală ulterioară confirmă că **toate cele patru articole sunt deja indexate cu propriul canonic ales de Google**: `cum-alegi-un-cadou-mic-cu-insemnatate` (17 decembrie 07:00:55), `o-melodie-pentru-o-pauza-fara-ecrane` (07:06:02), `cum-prinde-viata-melodia-intr-o-cutiuta-muzicala` (07:11:11) și `cum-alegi-fotografia-pentru-o-cutiuta-personalizata` (07:16:17). Prin urmare sunt confirmate **55 din cele 57 URL-uri din sitemap**, deși raportul agregat rămâne la 51. La două articole câmpul de descoperire „Sitemaps” afișează „Eroare temporară de procesare”, în timp ce indexarea, preluarea și canonicul sunt confirmate, iar raportul Sitemaps este la Succes. Nu se confundă acest câmp intern Google cu o eroare HTTP demonstrată a site-ului.

### URL-uri excluse identificate efectiv

| URL / categorie | Evaluare |
| --- | --- |
| `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&` — 404 | Șabloane/adrese inexistente. Excludere corectă; nu se fac redirecturi artificiale către homepage. |
| `http://cutiutamagica.eu/` — redirect | Redirect legitim la HTTPS. |
| `/$` — redirect | Rută veche invalidă, nu este o pagină de promovat în index. |
| `/cont?mod=creare` — noindex | Flux privat, păstrat exclus. |
| `/produse?q={search_term_string}` — canonical alternativ | Căutare internă, nu pagină SEO independentă. |
| `/favicon.ico` — accesată, neindexată | Fișier icon, nu pagină publică de indexat. |
| `/en` — Google alege `/` | Necesită urmărire; validare începută pe 17 decembrie. |
| `/en/delivery` — descoperită, neindexată | Nu are încă accesare în raport; validare începută pe 16 decembrie. |

Pentru `/en`, Google indică ultima accesare la **16 decembrie, 23:29:35**. Canonicul declarat este `/en`, cel ales încă `/`. Testul live din 17 decembrie, 21:31, confirmă acces permis, pagină indexabilă, HTML în engleză și canonical `/en`, inclusiv după randarea Google. Hreflang RO/EN/x-default este corect. HTML-ul inițial RO și EN diferă; legăturile comerciale din EN duc către EN. Nu există dovadă a unui blocaj robots sau a unui canonical greșit servit la testul actual. Nu se atribuie arbitrar cauza unei erori de cache ori limbă și nu se schimbă URL-urile deja indexate. Decizia Google rămâne în curs de reevaluare.

## Cumpărături și îmbunătățiri

- Fragmente de produse: **14 valide / 0 nevalide**, în ambele proprietăți. Avertismente opționale istorice: 10 fără `review`, 10 fără `aggregateRating`. Auditul live găsește evaluările autentice publicate pentru produsele cu oferte; nu se inventează recenzii pentru a elimina avertismentele.
- Înregistrările comercianților: **14 valide / 0 nevalide**, în ambele proprietăți; 9 avertismente pentru `shippingDetails`. Celelalte probleme raportate anterior au 0 elemente afectate.
- Căi de navigare: **19 valide / 0 nevalide** în ambele proprietăți.
- Fragmente de recenzii: **10 valide / 0 nevalide** în ambele proprietăți.
- Merchant Center: **5 aprobate, 0 limitate, 0 neaprobate, 0 în examinare**.
- Catalogul oficial RO: 5 produse, actualizare 17 decembrie, 00:00 EET; sursa Merchant API are 0 produse. Nu există o a doua sursă care publică aceleași cinci articole.
- Politica Easybox verificată: punct de colectare, **11,99 RON**, gratuit de la **300 RON**. Nicio modificare a tarifului.
- Retur Merchant Center: politică **verificată**, 14 zile, cost de retur în responsabilitatea clientului, aplicată celor 5 produse.
- HTTPS: 0 URL-uri non-HTTPS problematice; fără probleme în raport.
- Acțiuni manuale și securitate: Google nu raportează probleme în niciuna dintre cele două proprietăți.
- Core Web Vitals: date de utilizare insuficiente pentru mobil și desktop. Acesta nu reprezintă un rezultat măsurat de performanță.

## Remediere implementată

`productOffer()` omitea `shippingDetails` pentru produsele sub pragul gratuit. Ofertele trimit acum la politicile `ShippingService` deja publicate în `/livrare`, prin `OfferShippingDetails.hasShippingService.@id`, forma documentată de Google. Nu se copiază un tarif de locker în locul tarifului curierului; nu se publică estimarea curierului drept preț fix și nu se declară transport gratuit sub prag. Condițiile sunt în continuare citite din sursa comercială existentă.

Auditul live verifică prezența referințelor și rezolvarea lor în politica globală, inclusiv din paginile EN. Testele acoperă pragul de 300 RON, tariful lockerului 11,99 RON, locker dezactivat și politică absentă. Nicio migrare, dependență, schimbare vizuală, abonament ori setare DNS nouă.

O a doua neconcordanță a fost confirmată în HTML-ul live pentru modelele viitoare One Ring și Pirații din Caraibe: `Product` fără `offers`, `review` sau `aggregateRating`. Paginile sunt avanpremiere, nu oferte comerciale. Acestea primesc acum marcaj `WebPage`, cu numele, imaginea, descrierea și identificatorul real. Păstrează HTTP 200, canonical propriu, legături interne și indexabilitate. Monitorul existent verifică această diferență față de produsele efectiv disponibile, iar auditul respinge un Product incomplet. Nu se inventează precomenzi, prețuri sau recenzii.

Fișiere SEO modificate: `src/lib/commerce-structured-data.ts`, `src/lib/seo-health.ts`, testele asociate și `scripts/audit-seo-live.mjs`. Release-ul include și cele două commituri locale anterioare pentru detalierea sumelor comenzilor și Calculator Brut, documentate în `docs/finance/2026-12-17-order-costs-calculator.md`.

Referință: [Google Merchant listing — referințe la politica globală de transport](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing#offer).

## Validare și publicare

Verificări locale: TypeScript, lint (0 erori, avertismentul existent CarrierMark), build de producție și `cf:deploy:dry` reușite; 10 teste dedicate structurii comerciale și monitorului reușite; verificarea sursei de securitate: 1847 fișiere, 135 funcții server, 0 constatări. Probele administrative au trecut în Chromium desktop și WebKit iPhone pentru fișa sumelor și Calculator Brut, inclusiv planuri salvate și planuri istorice.

Suita integrală locală a trecut **126 fișiere / 910 teste**, în 460,43 s, cu doi executori și limite de 60 s; rularea inițială cu build/browser simultan atinsese limitele de timp în teste existente de securitate. Nu s-au modificat testele ori aserțiunile de securitate pentru a ascunde erori. CI a trecut și în configurația standard pe revizia de cod `9da29d3`, inclusiv auditul dependențelor, tipuri, teste, lint și dry-run. Rezultatele probelor publice finale și versiunea publicată se consemnează în [PR #192](https://github.com/AvyronTech/cutiutamagica/pull/192). Nu este necesară migrare; rollbackul de cod este compatibil cu schema 142 existentă. Avertismentele Google pot rămâne până la recrawl; validarea pornită sau testul live reușit nu echivalează cu indexare finalizată.
