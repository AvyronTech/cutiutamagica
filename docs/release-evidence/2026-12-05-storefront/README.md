# Verificarea magazinului public, 5 decembrie 2026

## Structura finală a magazinului

`/livrare` prezintă transportul la adresă și la easybox. `/retur` conține condițiile de retur, garanția și formularul. `/retragere` răspunde cu HTTP 301 către `/retur#formular-retur`. Ambele pagini canonice apar în navigarea publică, sitemapul principal și directorul `/llms.txt`, alături de configuratorul comercial `/personalizeaza`.

La verificarea din 5 decembrie, Search Console afișa succes pentru cele trei sitemapuri XML individuale și pentru lista text. Raportul de indexare era actualizat la 30 noiembrie. Fotografiile și măsurătorile din secțiunile anterioare de livrare sunt istorice.


Versiunea publică pornește din `bccb4d1`, cu schema D1 99. [PR 109](https://github.com/AvyronTech/cutiutamagica/pull/109) conține schimbările de magazin. Previzualizarea atelierului rulează la http://127.0.0.1:8098/personalizeaza cu schema locală 111. Această livrare nu necesită migrații.

## Indexare și căutare

În Search Console, raportul disponibil la verificare era actualizat la 30 noiembrie. Google indica 38 de pagini indexate și opt excluderi. Cele trei răspunsuri 404 raportate corespundeau unor URL-uri nevalide. Alte două URL-uri redirecționau, unul avea noindex, unul avea altă canonică, iar cel accesat fără indexare era favicon.ico.

Auditul public al sitemapurilor și al paginilor a raportat 39 de URL-uri, șapte pagini de produs, cinci articole în feedul Merchant, zero pagini orfane și zero probleme detectate. Sitemapurile listează paginile pe care magazinul le propune pentru indexare. Confirmarea indexării fiecărui URL vine separat din Search Console.

Catalogul descrie cutiuțele muzicale din lemn cu manivelă. Ghidul principal leagă ocaziile de paginile dedicate aniversărilor de cuplu și Secret Santa. Datele de modificare sunt actualizate pentru paginile editate. Termenii și legăturile interne urmează conținutul disponibil și structura colecțiilor. [Documentația Google pentru magazine](https://developers.google.com/search/docs/specialty/ecommerce/help-google-understand-your-ecommerce-site-structure) și [actualizările Google Search](https://developers.google.com/search/updates).

## Măsurarea cumpărărilor

Fluxul web Google Analytics 4 al magazinului este G-SPE00VWPQ7. Vizitele și evenimentele view_item, add_to_cart, begin_checkout și purchase depind de acordul pentru experiență și analiză. Eticheta folosește o listă de rute permise, omite parametrii URL și folosește domeniul sursă pentru recomandările externe. Setările interzic personalizarea publicitară. Evenimentul de cumpărare folosește confirmarea comenzii. Testarea în producție a vizat vizualizarea catalogului. Testele comerciale automate folosesc mediul de test.

## Subsol și dispozitive

Siglele Stripe și NETOPIA se încarcă de pe domeniul magazinului. ANPC păstrează legătura spre soluționarea alternativă a litigiilor. Testele cu Chromium și WebKit au verificat încărcarea imaginilor și încadrarea pe ecrane de 320, 768 și 1440 px. Capturi ale subsolului: [telefon](footer-320.jpg), [tabletă](footer-768.jpg), [desktop](footer-1440.jpg).

Imaginea de catalog livrată în AVIF are aproximativ 14 KiB pe mobil și 50 KiB pe desktop. Versiunile WebP de rezervă au aproximativ 74 și 204 KiB. Pe dispozitivele cu resurse reduse introducerea este omisă, iar caruselele de produse pot fi derulate manual.

## Procedură de revenire

În istoricul Workerului cutiuta-magica-store, versiunea anterioară întregii livrări este 5c436769-0fbc-47ea-a601-7615e062f8ff (commit bccb4d1). În cazul unei regresii, revine administratorului decizia de a redirecționa traficul către acea versiune. După revenire se verifică endpointul de sănătate, schema 99, catalogul și checkoutul.

## Verificarea după publicare

Commitul `0df4c6b` a primit 100% din traficul Workerului în versiunea `bbf37dc4-595f-496c-8ec8-855246c78e7c`. Pe domeniul public, în Chromium, înaintea acordului s-au înregistrat zero solicitări către Google Analytics și Google Tag Manager. După acord, o încărcare a catalogului a generat o singură solicitare page_view pentru G-SPE00VWPQ7, acceptată de Google cu HTTP 204. Măsurarea îmbunătățită automată a fost dezactivată în setările fluxului pentru a elimina evenimentele cadrului tehnic. Vizitele și evenimentele comerciale sunt trimise explicit de magazin. Raportarea agregată GA4 și evoluția traficului organic necesită date ulterioare.

Verificările de producție au trecut pentru TypeScript, ESLint, build, verificarea bindingurilor de producție, simularea Wrangler și 567 de teste. În atelier, din 574 de teste, două inițializări ale bazei SQLite de test au depășit limita de 10 secunde în execuția paralelă. Ambele scenarii au trecut la repetarea izolată. Verificarea interactivă a galeriei și formularului unificat de retur a trecut pe desktop și pe mobil WebKit la repetare. Pagina locală răspunde cu X-Robots-Tag noindex, nofollow.

## Viteza înainte și după publicare

LCP în secunde, câte o navigare cu cache rece pe pagină și configurație. Chromium mobil la 360 px, CPU încetinit de patru ori, memorie declarată 2 GB, aproximativ 1,92 Mbit/s și latență simulată de 80 ms. WebKit desktop la 1440 px, fără limitare artificială. Rețeaua publică și încărcarea calculatorului variază. Search Console nu dispunea de un eșantion Core Web Vitals pentru domeniu la data verificării.

| Pagină | Mobil înainte | Mobil după | Desktop înainte | Desktop după |
|---|---:|---:|---:|---:|
| Pagina principală | 4,61 | 3,32 | 3,24 | 2,62 |
| Catalog | 3,98 | 3,28 | 1,88 | 2,12 |
| Personalizare publică (pagina de prezentare) | 3,17 | 2,49 | 0,64 | 0,49 |
| Livrare | 3,48 | 3,96 | 1,67 | 1,26 |
| Pisicuța și Luna | 4,13 | 3,94 | 2,56 | 2,16 |

La toate cele zece navigări finale, conținutul a încăput în lățimea ferestrei. Livrarea a fost mai lentă în proba finală mobilă, iar catalogul puțin mai lent în proba desktop. Valorile sunt probe de laborator. Evoluția experienței clienților și efectul comercial se verifică în timp.
