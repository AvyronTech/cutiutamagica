# GSC · diagnostic și remediere sitemap, 22 decembrie 2026

Ambele proprietăți Search Console (`sc-domain:cutiutamagica.eu` și `https://cutiutamagica.eu/`) arată la adresa exactă `/sitemap.xml` «Nu s-a putut prelua», ultima citire 22 decembrie. Sitemapul versionat `?revision=abd8bf4`, sitemapul text și cele trei componente sunt marcate Succes. Versiunea cu parametru și sitemapul text raportează fiecare 84 URL-uri, componentele 31, 12, 41. Eroarea adresei exacte fusese consemnată anterior PR #215. Probele HTTP de astăzi, inclusiv cu user-agent Googlebot, au răspuns 200 cu XML valid. Aceste probe nu reprezintă un fetch realizat de Google.

Raport GSC HTTPS Web, 23 noiembrie–20 decembrie: 906 afișări, 65 clicuri, CTR 7,2%, poziție 8,5. În 13–16 decembrie: 195 afișări și 14 clicuri; în 17–20 decembrie: 149 afișări și șase clicuri (-23,6% afișări). Raportul disponibil se încheie înainte de publicarea PR #215 din 22 decembrie. Nu există dovadă că acest PR a produs scăderea. Răspunsurile 503/1102 anterioare pot limita crawlul; legătura cauzală cu afișările raportate nu este demonstrată.

Raportul Crawl Stats (actualizat 21 decembrie) arată 2.550 cereri în 90 de zile, 98% HTTP 200, două 5XX documentate pe homepage la 2 și 3 decembrie. Toate fișierele robots.txt sunt valide în raportul GSC. Rubrica Indexare (18 decembrie) raportează 56 pagini indexate, 12 neindexate, iar unica adresă «accesată cu crawlere – nu este indexată» este favicon.ico. Fragmente de produse (21 decembrie): șapte valide, zero invalide. Nu apare un val recent de 5XX în acest raport, care precedă publicarea optimizării.

## Remediere propusă

Transformarea `/sitemap.xml` în index static generat la build, cu referințe la cele trei componente deja acceptate. Cloudflare Assets servește indexul fără invocare SSR sau acces D1/KV; fallback-ul Worker produce același index independent de D1. Cele trei componente rămân la URL-urile existente, cu produsele și articolele publice dinamice. Înainte de modificare am verificat că setul lor reunit este identic cu cele 84 URL-uri din sitemapul principal existent și din sitemapul text. Monitorul intern și auditul validează structura indexului și inventarul componentelor. Nu se modifică canonicalele, hreflang, datele comerciale sau Merchant XML și nu se schimbă planul Cloudflare.

[Google: sitemap index](https://developers.google.com/search/docs/crawling-indexing/sitemaps/large-sitemaps); [răspunsuri HTTP și crawling](https://developers.google.com/crawling/docs/troubleshooting/http-status-codes).

Starea de publicare și procesarea Google/Bing se consemnează după validări și aprobare.

## Validări locale

57 teste concentrate au trecut, typecheck, lint (un avertisment preexistent), build de producție și Wrangler dry-run. Indexul din artefactul client este identic cu fișierul generat. Workerd local cu stocare D1 neinițializată a servit GET și HEAD 200 pentru `/sitemap.xml`, varianta `?revision=abd8bf4` și `/sitemap-core.xml`, cu tip XML și fără utilizarea cache-ului de documente SSR. Suita completă locală a fost întreruptă după două teste Trendyol care au depășit limita de timp în rularea paralelă cu buildul; cele două au trecut izolat ulterior. CI complet pentru noul commit și publicarea așteaptă aprobarea administratorului. Nu s-au modificat conturi externe.
