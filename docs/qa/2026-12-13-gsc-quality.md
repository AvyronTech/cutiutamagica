# GSC, canonicalizare și QA · 13 decembrie 2026

Bază `e018eec`, ramură `codex/gsc-quality-20261213`. Magazinul și datele sale rămân independente de AVYRON. Nu există migrare, prețuri/stocuri modificate sau mesaje/comenzi/plăți trimise prin QA.

## Constatări reale în conturile Google

| Raport                                               | Stare citită în Opera                                                  | Acțiune / interpretare                                                                                                                                                                                                                                                                                                                                                                                                                            |
| ---------------------------------------------------- | ---------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Proprietatea domeniului `sc-domain:cutiutamagica.eu` | 39 pagini indexate, 8 neindexate; raport 7 decembrie                   | Vedere agregată pentru protocoale și subdomenii. Este reperul principal, nu un al doilea magazin.                                                                                                                                                                                                                                                                                                                                                 |
| Prefix `https://cutiutamagica.eu/`                   | 39 indexate, 7 neindexate                                              | Submulțime HTTPS. Nu se însumează statisticile celor două proprietăți. Se păstrează proprietățile și verificările; eliminarea uneia nu transferă istoric.                                                                                                                                                                                                                                                                                         |
| Fragmente de produse                                 | 0 nevalide / 1 valid; 11 decembrie                                     | Două avertismente opționale `aggregateRating` / `review`, pentru Pisicuță și Lună, crawl 2 decembrie. Produsul are acum 0 recenzii publicate: nu se inventează evaluări pentru a ascunde avertismentul.                                                                                                                                                                                                                                           |
| Înregistrările comercianților                        | 0 nevalide / 1 valid                                                   | Cele patru constatări istorice return policy, shippingDetails, audience și description au `A reușit`, 0 elemente afectate.                                                                                                                                                                                                                                                                                                                        |
| Căi de navigare                                      | 0 nevalide / 4 valide                                                  | Fără probleme detectate în ultimele 90 de zile.                                                                                                                                                                                                                                                                                                                                                                                                   |
| Fragmente de recenzii                                | 0 nevalide                                                             | Fără probleme detectate în ultimele 90 de zile.                                                                                                                                                                                                                                                                                                                                                                                                   |
| HTTPS                                                | 0 non-HTTPS / 11 HTTPS                                                 | Fără probleme critice în raportul Google.                                                                                                                                                                                                                                                                                                                                                                                                         |
| Core Web Vitals                                      | Date insuficiente, mobil și desktop                                    | Se măsoară separat în laborator; nu există un scor de teren de declarat.                                                                                                                                                                                                                                                                                                                                                                          |
| Sitemapuri copil și text                             | `Succes`: produse 14, core 8, ghiduri 23, text 52                      | Sunt numerele descoperite de Google la citirile sale anterioare, nu inventarul actual al site-ului.                                                                                                                                                                                                                                                                                                                                               |
| `/sitemap.xml`                                       | `Nu s-a putut prelua`, tip necunoscut, ultimul raport 11 decembrie     | Testul LIVE Google din 13 decembrie ~02:11 EET: `Adresa URL este disponibilă pentru Google`. Retrimiterea indexului în proprietatea HTTPS a primit `Sitemapul a fost trimis`; data s-a reflectat și în proprietatea de domeniu. Sitemapul core actual a fost retrimis din proprietatea de domeniu și este acum **Succes**, citit la 13 decembrie, **15 pagini descoperite** (inițial 8). Confirmarea trimiterii nu înseamnă procesare finalizată. |
| Merchant Center `5860088366`                         | 5 produse, toate neaprobate, problemă de cont `Denaturarea adevărului` | Examinare deja în curs din 12 decembrie; nu se trimite o contestație duplicată. Feedul oficial RO, sursa `10783579723`, are `Produsele sunt actualizate`, toate atributele recunoscute, fără probleme în fișier.                                                                                                                                                                                                                                  |

Datele de contact și identitatea comerciantului din Merchant au fost verificate fără modificări: brandul corect, domeniul magazinului, contact@ și telefonul public. Nu s-au copiat adrese private în site sau în raport. Feedul activ este destinat României; două țări istorice afișează câte un element, fără schimbarea țărilor sau ștergerea surselor în această rundă.

Exemplele de neindexare sunt explicabile și nu justifică redirecționări globale către homepage:

- 404: `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&`: URL-uri de șablon invalide, fără produs comercial echivalent.
- `noindex`: `/cont?mod=creare`, pagină de cont intenționat neindexabilă.
- alternativă canonică: `/produse?q={search_term_string}`, cu `/produse` drept canonical.
- accesată, neindexată: `/favicon.ico`, o iconiță, nu o pagină comercială.
- redirecționare: `/$`; domeniul agregat include și varianta HTTP istorică. Paginile finale canonice sunt cele de indexat.

## Remedieri

### Date structurate RO/EN

Localizarea `storeSchema` rescria referința Offer la politica de retur în `/en/returns`, în timp ce entitatea globală `OnlineStore` o definea cu `@id` `/retur`. Identitatea globală este păstrată acum; linkurile destinate vizitatorului și URL-urile produsului sunt în continuare traduse. Legăturile serviciilor de livrare continuă spre serviciile efectiv definite în pagina RO/EN de livrare.

Descrierea Product era construită din două fragmente RO înainte de traducere, deși interfața le traducea separat. Fragmentele sunt traduse individual înainte de compunerea JSON-LD; auditul detectează acum și vocabularul RO rămas în aceste descrieri EN.

Auditul SEO existent verifică acum rezolvarea politicii globale pe toate produsele, descrierea/SKU și plauzibilitatea evaluărilor. Absența unei evaluări este raportată distinct drept informare opțională, fără generare de recenzii.

### Canonicalizare în Cloudflare

Regula Worker existentă redirecționa HTML-ul, dar cererile servite direct ca assets o ocoleau. A fost activată o regulă Single Redirect la edge, în zona **cutiutamagica.eu**, fără schimbări DNS, plan ori infrastructură:

- ID: `aaaa5e3ce8d14e65b69436fb68dce2cd`.
- Nume: `Cutiuța Magică · HTTPS canonic fără www`.
- Expresie: `((http.host eq "www.cutiutamagica.eu") or (http.host eq "cutiutamagica.eu" and not ssl)) and http.request.uri.path ne "/robots.txt"`.
- Țintă dinamică: `concat("https://cutiutamagica.eu", http.request.uri.path)`.
- Status **308**, query string păstrat; alte domenii și subdomeniile API/admin nu intră în această regulă.

Excepția `/robots.txt` este deliberată: Managed robots de la Cloudflare transforma răspunsul de redirect într-un 200 cu corpul redirectului. Excluderea păstrează documentul robots real și declarațiile sitemap accesibile pe fiecare origine. Protecțiile pentru boți și regulile WAF nu sunt dezactivate. Pentru pagini, sitemapuri și imagini, variantele HTTP/www redirecționează într-un singur pas către HTTPS fără www. Acțiunea se execută înainte de Worker, fără invocare de aplicație suplimentară.

Rollback operațional: dezactivați numai această regulă după ID, fără ștergerea ei ori a regulilor de securitate. Workerul păstrează fallbackul anterior pentru HTML.

### Performanță și accesibilitate

- BrandMark primește derivate AVIF reale 80/160/320/512/800, din același master existent, la quality 75 / effort 6. WebP rămâne fallback. Fișierele originale și cele pentru imprimare sunt intacte; nu se inventează rezoluție suplimentară.
- Varianta 800 scade de la 159.048 la 95.928 bytes (~40%). Selecția responsive permite imagini mai mici pentru logo-uri și previzualizarea de 180 px, în loc de descărcarea necondiționată a masterului.
- Sursele AVIF sunt în assets cu nume fingerprint și cache immutable. Nu există procesare de imagini la runtime ori serviciu facturabil.
- Eticheta vizibilă a coșului precede contorul în DOM, conform numelui accesibil; poziția vizuală rămâne aceeași. Remediază constatarea Lighthouse `label-content-name-mismatch`.
- Loading screens, animațiile, configuratorul, scena Despre și politica de activare 3D la cerere sunt păstrate.

## QA reproductibil și probe

- `scripts/test-public-pages.mjs`: inventar din sitemap.txt, desktop 1440 px, Chromium 320 px și WebKit 390 px, fiecare pagină; un H1, title/description/canonical/lang/footer, imagini încărcate, overflow la început/mijloc/final, excepții JS. `QA_ORIGIN`, `QA_SITEMAP_ORIGIN`, `QA_OUTPUT`, `QA_DEVICES`, `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`, `PLAYWRIGHT_WEBKIT_EXECUTABLE_PATH` permit rularea în preview/public.
- Baseline public: **52 pagini × 3 configurații = 156 probe, 0 eșecuri**. Capturi și rezultate: `.local-artifacts/gsc-quality-20261213/before/`.
- Audit SEO extins înainte de fix: reproduce exact **7 referințe EN nepotrivite** ale politicii globale. Inventarul public rămâne 52 URL-uri, 7 produse, 5 produse Merchant.
- Redirecturi: 18 combinații HTML/sitemap/imagine/query au 308 cu destinația exactă; cele 3 variante robots păstrează 200 cu documentul corect. GET/HEAD cu User-Agent normal și Googlebot au 200/XML; aceasta nu este o dovadă de verificare a identității unui bot, dovada Google este testul LIVE separat.
- Lighthouse mobil înainte: Accessibility/Best Practices/SEO 100; avertisment manual coș. Chrome trace fără throttling: LCP 593 ms, CLS 0,03. Proba Slow 4G/CPU ×4: LCP 7.400 ms, CLS aproximativ 0. Aceste măsurători sunt de laborator, nu CrUX; proba severă justifică optimizarea imaginilor și nu este declarată remediată printr-un scor presupus.
- Rezultatele finale de test/build/deploy și verificarea publică sunt identificate în receipt-ul PR-ului. Nu se declară teste pe dispozitive fizice, aprobarea Merchant sau procesarea GSC doar pentru că un build a trecut.

## Surse și limite

- [Google: tipurile proprietăților](https://support.google.com/webmasters/answer/34592): proprietatea de domeniu agregă protocoale/subdomenii; nu trebuie însumate două rapoarte suprapuse.
- [Google: Product snippets](https://developers.google.com/search/docs/appearance/structured-data/product-snippet), [recenzii](https://developers.google.com/search/docs/appearance/structured-data/review-snippet/): fără recenzii inventate sau evaluări agregate de pe alte site-uri pentru a elimina avertismente.
- [Google: Merchant listings](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [politici de livrare](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy): referințele globale `hasShippingService` sunt acceptate; nu se inventează un tarif fix pentru livrarea cotată dinamic.
- [Cloudflare: redirecturi](https://developers.cloudflare.com/rules/url-forwarding/): regula canonică este o configurație de zonă, distinctă de deployul aplicației.

Nu există mecanism în cod care să garanteze indexarea, clasarea sau ridicarea unei restricții de cont Google. Reprocesarea rapoartelor și examinarea Merchant rămân operațiuni Google; păstrați această distincție în handoffurile următoare.

## Verificare publică după primul deploy și corecția etichetei

Prima publicare a lotului: PR #136, merge `5c1baab`, Worker `393cab71-3f9f-4c41-a209-663191feff9d`, schema 115. Auditul public extins trece cele 52 URL-uri și cele 14 oferte RO/EN fără probleme, inclusiv identitatea politicii și descrierile Product EN. Cele 13 pagini EN trec verificarea de text, metadata și limbă. CSS-urile comune/home și dicționarul EN corespund byte-for-byte buildului verificat. Sitemapul de produse a fost retrimis după publicare și este acum **Succes**, citit la 13 decembrie, **14 pagini descoperite**.

Proba publică Slow 4G/CPU ×4 după publicare: LCP 7.080 ms, CLS 0,05, față de proba inițială 7.400 ms / aproximativ 0. Diferența mică nu se prezintă drept atingerea țintei mobile; rămâne un cost important de încărcare pe acest profil sever. Testul controlat de reducere a priorității modulelor a fost exclus: prima pereche a variat 6.164 → 5.568 ms, dar perechea cu măsurarea hidratării a arătat LCP 4.612 → 6.044 ms și hidratare 7.770 → 10.171 ms. Nu se livrează o modificare care întârzie interactivitatea pentru un câștig nedovedit.

Lighthouse păstrează Accessibility/Best Practices/SEO la 100, însă auditul suplimentar `label-content-name-mismatch` cere potrivirea exactă a textului coșului: simpla reordonare în DOM nu a eliminat diferența dintre contorul vizibil `1` și numele cu paranteze `(1)`. Follow-upul elimină parantezele din aria-label, folosește același contor plafonat `99+` și păstrează totalul real în anunțul live existent. Se verifică din nou în producție; nu declarați acest avertisment închis din primul receipt.
