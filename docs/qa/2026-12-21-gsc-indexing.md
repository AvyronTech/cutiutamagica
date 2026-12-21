# Audit de indexare · 21 decembrie 2026

## Starea confirmată în producție

Audit realizat pe proprietățile Google Search Console `sc-domain:cutiutamagica.eu` și `https://cutiutamagica.eu/`, cu versiunea publică `1415368`, Worker `721a8093-dfbb-4769-a674-8edaa04c1f17` și schema D1 143. Raportul Pagini are ultima actualizare la 18 decembrie. Lista integrală a celor 56 de adrese indexate a fost comparată cu setul comun al `/sitemap.xml` și `/sitemap.txt` live (57 URL-uri canonice distincte).

- **56 din 57 URL-uri publice sunt indexate (98,25%)**. Singura adresă lipsă din acest set este `https://cutiutamagica.eu/en`. Nu există adrese indexate în afara setului comparat. Toate celelalte URL-uri engleze, inclusiv `/en/delivery`, și cele patru articole sunt indexate.
- Proprietatea de domeniu raportează 12 excluderi, iar proprietatea HTTPS raportează 11. Diferența este varianta HTTP a homepage-ului, redirecționată corect către HTTPS.
- Toate cele cinci intrări din raportul Sitemapuri sunt la **Succes** în ambele proprietăți. Intrarea XML principală cu `?revision=f1f404e` a fost citită la 20 decembrie, cu 57 pagini descoperite. Raportul TXT din 16 decembrie arată 53; documentul TXT live are aceleași 57 URL-uri precum XML-ul. Sub-sitemapurile din raport au 16, 14 și 23 URL-uri la datele lor de citire. Nu s-au retrimis sitemapurile.
- Fragmente produse și înregistrări ale comerciantului: câte 8 elemente valide, 0 nevalide. Avertismentele precedente despre rating, recenzii, transport, retur, audience și descriere nu mai au elemente afectate. Căi de navigare: 19 valide. Fragmente de recenzii: 22 valide, 0 nevalide. Oportunități comerciale: 5 produse aprobate și vizibile, 0 respinse.
- Raport HTTPS: 30 pagini HTTPS, zero probleme non-HTTPS. În proprietatea HTTPS nu sunt raportate acțiuni manuale sau probleme de securitate. Datele de teren Core Web Vitals sunt insuficiente pentru un verdict la desktop și mobil.

## Excluderile și tratamentul lor

| Motiv GSC                            | URL-uri                                                                                                     | Tratament                                                                                                                                        |
| ------------------------------------ | ----------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dublură, Google a ales alt canonic   | `/en`                                                                                                       | Prioritate: verificare HTML, întărirea conținutului englez relevant și a diferențierii semnalelor.                                               |
| Nu a fost găsită (5)                 | `/en/music-box/`, `/produs-cutiuta-muzicala-`, `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&` | Corecția sursei URL-urilor incomplete; aliasul generic englez către catalogul în engleză. Cele patru adrese inexistente păstrează răspunsul 404. |
| Exclusă prin noindex (2)             | `/en/cart`, `/cont?mod=creare`                                                                              | Excluderi intenționate pentru coș și autentificare.                                                                                              |
| Pagină cu redirecționare (2)         | `http://cutiutamagica.eu/`, `/$`                                                                            | Excluderi ale unor aliasuri, destinațiile sunt accesibile; nu sunt pagini de indexat.                                                            |
| Canonic alternativ (1)               | `/produse?q={search_term_string}`                                                                           | Parametru istoric de căutare internă; păstrează canonical către catalog și noindex.                                                              |
| Accesată cu crawlere, neindexată (1) | `/favicon.ico`                                                                                              | Fișierul de icon, accesibil pentru utilizare de către browser și motoare.                                                                        |

Inspecția `/en` arată ultima accesare la 16 decembrie, 23:29:35 (Googlebot smartphone), accesare și indexare permise, preluare reușită, canonic declarat `/en`, canonic ales `/`. Validarea este în curs. HTML-ul live include conținutul principal în engleză, `lang=en`, canonical propriu, hreflang reciproc ro/en/x-default, identificatori separați `WebPage` și `ItemList`, și legături către produse în limba paginii. Alegerea veche a Google precedă verificarea de astăzi; cauza internă exactă a consolidării nu este observabilă în raport. Ghidurile oficiale [versiuni localizate](https://developers.google.com/search/docs/specialty/international/localized-versions) și [canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls) explică semnalele utilizate.

Inspecțiile `/en/music-box/` și `/produs-cutiuta-muzicala-` indică `/en/gift-guides` ca pagină de referință, accesare 16 decembrie. În HTML-ul live al ghidului există chiar cele două adrese ca literali incompleți în scriptul de alegere automată a limbii. Nu sunt linkuri HTML navigabile; apariția lor în script este o sursă posibilă de descoperire accidentală. Mecanismul este comun paginilor publice. Verificarea a identificat o corecție concretă la sursă, fără a presupune cum interpretează Google intern scriptul.

`npm run release:verify-live` pe versiunea publicată a trecut: 21 verificări redirecționare, 16 sitemap, 10 recuperare domeniu, administrator neautorizat 401, 57 pagini, 7 produse inclusiv cele viitoare, 5 produse în feed, 82 imagini, 8 iconuri, 57 seturi de metadate sociale, zero pagini orfane, zero probleme în auditul existent.

## Remedieri pregătite local

- `src/lib/language-bootstrap.ts`: construiește adresa completă din slug-ul valid, fără cele două șiruri URL incomplete din HTML. Politica existentă de limbă, preferințele, parametrii de tracking și fragmentul sunt păstrate.
- `src/lib/store-languages.ts`: redirecționare permanentă de la `/en/music-box` și varianta cu slash către `/en/music-boxes`, cu parametrii inițiali; URL-urile produselor reale și ale celor inexistente rămân independente.
- `src/i18n/en.json` și `src/routes/index.tsx`: metadate în engleză și formulări naturale pentru livrarea cadourilor în România și plata online din străinătate, în structura și componentele actuale. Canonical, hreflang și URL-urile indexate sunt păstrate. Textul și aspectul paginii românești rămân aceleași; nu se schimbă stocurile, prețurile sau mecanismele comerciale.
- `src/lib/language-bootstrap.test.ts`, `src/lib/seo-url-integrity.test.ts`, `scripts/test-store-languages-browser.mjs`: regresii pentru alegerea limbii, URL-uri incomplete, aliasuri, schema și conținutul EN.
- `scripts/audit-seo-live.mjs`: verificări suplimentare ale aliasului, conservării parametrilor, URL-urilor 404 istorice, excluderilor intenționate, scriptului de limbă și identificatorilor/perechii de limbi a homepage-urilor.

Nu există migrare D1, serviciu nou, cost suplimentar, modificare DNS, schimbare sitemap sau schimbare de design. Remedierile sunt pregătite pentru livrarea comună cu rafinările Lovable.

## Rezultatele verificărilor locale

- 955 teste Vitest, 132 fișiere (rularea completă); 42 teste în cele șase fișiere dedicate SEO și limbii (reverificate după corecția scriptului).
- TypeScript și lint: trecute; avertismentul Fast Refresh din `CarrierMark.tsx` este preexistent.
- Build de producție și `npm run cf:deploy:dry`: reușite; validarea bindingurilor de producție a trecut, fără publicare. Buildul păstrează avertismentele cunoscute privind dimensiunea chunkurilor și comentariile unei dependențe.
- Worker local, cu D1/KV/R2 de test, fără date comerciale reale: homepage RO, homepage EN și ghid EN răspund HTTP 200, cu propriile canonice; scriptul nu conține literalii adresei incomplete. Aliasul EN răspunde 301 către catalog inclusiv cu parametri. Cele patru adrese inexistente ajung la 404; ghidul cu `$ocazie` trece prin normalizarea URL-ului. Coșul EN și crearea contului au noindex.
- Chrome desktop și WebKit cu profil iPhone 13: ambele homepage-uri evaluate fără JavaScript, H1 unic, JSON-LD asociat cu pagina și hreflang corect, respectiv redirecționare automată a paginii de produs către versiunea EN cu query și fragment păstrate. Testele au rulat pe buildul local, fără solicitări de comandă sau plată.

## Verificări și urmărire după publicarea comună

După publicare, rulează `npm run release:verify-live` și inspectează HTML-ul inițial al `/en` și `/en/gift-guides`. Verifică redirecționarea catalogului generic englez și răspunsurile 404 intenționate. Solicită inspecția/reindexarea numai pentru `/en`, odată cu verificarea live a versiunii noi. Urmărește data noii accesări și canonical-ul ales de Google, plus validarea adreselor inexistente după recrawl. Compară din nou toate paginile indexate cu sitemapul; nu retrimite sitemapurile funcționale și nu elimina URL-uri canonice din index. Deciziile de indexare și timpul de recrawl rămân la Google.
