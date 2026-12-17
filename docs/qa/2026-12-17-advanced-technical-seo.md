# Audit și optimizare SEO tehnică avansată — 17 decembrie 2026

## 1. Referință și audit inițial

Ramura de lucru `codex/advanced-technical-seo-20261217` pornește din `0551a73` (`origin/codex/cutiuta-cloudflare-final`). Magazinul folosește React/TanStack Start cu SSR pe Cloudflare Workers, Assets, D1, R2, KV și coada comercială existentă. Documentele publice anonime au deja cache edge cu TTL scurt, iar paginile private au protecții de autentificare și cache. SSR este păstrat pentru limba română și engleză, inclusiv conținutul comercial, editorial și linkurile native. Nu a fost justificată introducerea unui al doilea renderer sau a unei regenerări complete de site la fiecare schimbare de preț.

Auditul live al versiunii de referință (`npm run release:verify-live`, schema 138) a verificat 21 de redirecturi, 16 probe sitemap, 57 adrese în sitemap, 7 produse publice, 5 produse în feed, 82 imagini și 8 iconuri. Toate cele 57 de pagini au metadate sociale, iar scriptul nu a detectat pagini orfane sau probleme obligatorii. URL-urile private și inexistente testate au răspuns conform așteptărilor. Rezultatul tehnic nu reprezintă un raport de indexare din partea Google.

Riscurile constatate au fost ofertele structurate pentru produse cu preț neafișat, codurile GTIN fără validarea cifrei de control, entitățile comerciale suprapuse pe pagina de livrare, cache-ul versiunii anonime fără o revizie legată de catalog, `lastmod` care nu reflecta toate mutațiile semnificative, normalizarea incompletă a variantelor URL și lipsa unui istoric tehnic persistent cu recontrol și severități. Auditul Google actual nu poate fi dedus din starea HTTP a documentelor.

## 2. Implementare

### SSR, Cloudflare și descoperire

- Se reutilizează SSR-ul existent, sitemapurile, cache-ul de documente anonime, infrastructura de active statice și încărcarea la cerere. Nu s-au introdus frameworkuri sau servicii noi. S-au redus calculele sincrone de geometrie pentru capitolele landing page care sunt în afara viewportului, păstrând efectele și designul.
- Cheile cache-ului de documente depind de versiunea release-ului și revizia comercială relevantă. Modificările de produs, variante, imagini, prețuri, disponibilitate, recenzii publicate aferente produsului și politici de livrare marchează revizii în aceeași tranzacție D1. Catalogul, pagina principală și ghidurile cu recomandări folosesc revizia agregată. Fișa unui produs folosește revizia produsului și politica de livrare; recomandările secundare din alte fișe au în continuare TTL-ul existent de 30 secunde. La eroare de citire a reviziei se evită cache-ul reutilizabil incorect.
- `listSeoCatalog` îmbogățește separat catalogul existent pentru documentele de descoperire, astfel încât repository-ul comercial, testele istorice și fluxurile checkout să rămână compatibile. Cache-ul sitemapului se actualizează la schimbarea reviziei în fereastra normală de 15 minute, cu fallback la ultimul document valid în caz de indisponibilitate. Sitemapul principal și cel de produse preiau `lastmod` din schimbările reale; sitemapurile statice de bază și ghiduri își păstrează membrii și datele editoriale existente. Feedul Merchant și LLMS au revalidare la 60 s. Mecanismele Cloudflare Crawler Hints și scriptul IndexNow existent sunt păstrate, fără un emițător automat duplicat în Worker. Livrarea notificărilor către motoare depinde de integrarea externă și de recrawl.
- Coșul, checkoutul, contul, adminul, autentificarea și configuratorul cu model/draft/resume rămân excluse din cache public. Rutele publice de configurare au fost scoase conservator din cache-ul HTML partajat.

### Date structurate și disponibilitate

`commerce-seo.ts` și `commerce-structured-data.ts` centralizează prețul public, GTIN-ul valid și schema `Product`/`Offer`. Entitățile `Organization`/`OnlineStore`, `Brand`, `WebSite`, `ContactPoint` și `MerchantReturnPolicy` au identificatori și relații stabile. Pagina de livrare include `ShippingService` în aceeași entitate comercială, pe baza politicii configurate. `OfferShippingDetails` publică tarif zero numai dacă prețul unei unități îndeplinește pragul activ de transport gratuit. Tarifele dependente de cotație sunt descrise conform politicii, fără sume sau termene inventate. Homepage-ul bilingv are `WebPage`; datele existente `BreadcrumbList`, listele de catalog, articolele, imaginile și videoclipurile relevante sunt păstrate.

| Stare comercială | HTML / indexare | Schema și feed |
| --- | --- | --- |
| Disponibil, cu preț | 200, canonical propriu | `InStock`, prețul public RON, SKU/GTIN verificat, feed comercial |
| Temporar indisponibil | 200, URL și conținut păstrate | `OutOfStock`, fără preț ascuns inventat; feedul actual exclude produsul |
| Viitor | Pagina informativă existentă unde este publicată | Fără ofertă sau precomandă fictivă; exclus din feed |
| Arhivat / inexistent | 404 pe rutele necunoscute sau arhivate | Fără ofertă; redirect numai pentru alias identificabil |

Păstrarea unui produs temporar indisponibil în feed este limitată de faptul că magazinul existent ascunde prețul în pagina lui. Google Merchant cere preț compatibil cu landing page, de aceea nu se livrează un preț ocult numai crawlerului. Dacă se dorește menținerea acestor produse în Merchant Center, trebuie stabilit un preț public disponibil și pentru starea fără stoc, într-o etapă comercială separată. Schema `Offer` de indisponibilitate fără preț poate fi incompletă pentru rich results; avertismentul este preferabil unui preț fictiv. Recenziile și ratingurile provin doar din recenziile publice autentice. Nu se introduc GTIN fictive, `ProductGroup` artificial, precomenzi sau certificări noi. Produsele retrase definitiv se evaluează individual după valoarea paginii, datele organice și un eventual înlocuitor real.

### Canonical și integritate URL

- Variantele redundante ale rutelor publice cunoscute, inclusiv uppercase și trailing slash, au 301 către ruta stabilă. Parametrii UTM și parametrii reali se păstrează. Aliasurile de produs identificabile și rutele EN retrase conduc la destinația existentă; URL necunoscut rămâne 404. Slugurile noi valide sunt păstrate integral, iar slugurile rezervate sunt respinse la administrare.
- Căutarea internă și filtrele de catalog au `noindex, follow`. Adresele de configurare temporare au `noindex` și `no-store`. Sitemapurile includ numai adresele canonice publice. /en are în continuare propriul canonical și alternativa hreflang, inclusiv în HTML-ul fără JavaScript. Regulile de domeniu și redirecturile HTTP/www existente sunt reutilizate; DNS nu este schimbat.

### SEO Health Monitor

Integrat în `/admin/seo`, cu permisiuni `reports.read` pentru vizualizare și `content.write` pentru solicitarea unui audit. Intrările sunt deduplicate după rută și cod de problemă; severitățile Critical, High, Medium și Low includ explicație, impact, remediere, prima și ultima detectare, stare și ultima verificare. Rezolvarea se înregistrează numai pe baza probei curente. Recontrolul individual și auditul manual folosesc aceeași coadă și aceleași limite.

Registrul pornește din sitemap, catalog și probe fixe pentru documente, zone private, filtre, aliasuri și imagini same-origin. Verifică statusuri, redirecturi și destinații, canonical, noindex, metadate, H1, HTML SSR, sintaxa JSON-LD, stoc/preț/SKU/GTIN, sitemap și feed, legături interne defecte și pagini orfane, titluri/descrieri duplicate, precum și răspunsul HEAD pentru imagini din registru. Păstrează numai metadate și constatări, cu istoric brut 30 zile și probleme active păstrate. Imaginile de pe alte origini și validarea semantică exhaustivă a tuturor vocabularilor nu sunt scanate automat.

Monitorul valorifică datele Search Console deja importate în `traffic_daily_metrics` pentru proprietatea configurată (impresii, clicuri, CTR și poziție medie ponderată unde sursa o furnizează). Nu deduce indexarea, cuvintele cheie, starea Merchant/Bing sau validările GSC din probele locale; prezintă explicit indisponibilitatea acestor date și accesul la instrumentele originale. Nu adaugă interogări Google URL Inspection și nu folosește Google Indexing API pentru e-commerce. Nu se activează alte conturi, abonamente ori permisiuni.

## 3. Fișiere și migrare

- `cloudflare/d1/migrations/0139_seo_health_and_catalog_revisions.sql`: revizii și tabele pentru ținte, istoric, probleme și controlul monitorului; trigger-e aditive, fără rescrierea datelor istorice.
- `src/lib/{commerce-seo,commerce-structured-data,google-merchant-feed,seo-url-integrity,seo-visibility,product-url,seo-sitemap,seo-sitemap-cache,seo-health,seo-audit,shipping-policy.functions,seo-audit.functions,admin.functions}.ts`, teste unitare asociate: reguli și contracte partajate.
- `src/server.ts`, `src/server/{public-discovery,storefront-document-cache,seo-document-revisions}.ts`, `src/server/services/{seo-health-monitor,traffic-integrations}.ts`, `src/server/queue/{commerce-consumer,seo-check-message}.ts`: integrare Worker, cache, revizii, coadă și import metrici.
- `src/routes/__root.tsx`, `src/routes/index.tsx`, `src/routes/livrare.tsx`, `src/routes/produse.tsx`, rutele de produs, configurator și feedul XML: randare și metadate.
- `src/admin/pages/{SeoAuditPage,SeoHealthMonitor}.tsx`: integrarea monitorului; auditul comercial existent rămâne. `src/components/site/useLandingInteractions.ts`: eficiența observării scenei. `scripts/audit-seo-live.mjs`: verificarea stării produsului și a feedului.

Migrarea a fost testată pe o copie privată a bazei, de la schema 136 prin 137/138/139, cu verificarea integrității și a cheilor externe. Au fost păstrate 13 comenzi, 16 linii de comandă, 5 conturi, 12 recenzii și 10 produse. Scrierea fără schimbare de preț nu a incrementat reviziile; actualizarea reală a prețului și stocului a incrementat revizia individuală și agregată.

## 4. Resurse, securitate și programare

- Se reutilizează cronul orar și coada comercială existentă. Cel mult 8 ținte pe execuție, maximum 160 în registru, scadență normală 24 h. La capacitate maximă transportul obișnuit este de circa 160 probe/zi plus câte o probă suplimentară de destinație pentru redirecturile testate. Limita manuală este un lot/minut, cu maximum 8 ținte. Modificările semnificative reprogramează incremental țintele afectate, fără scanare integrală sincronă.
- Timeout strict de 6 secunde pe solicitare, maximum 768 KiB pentru corp, redirect urmărit numai către destinația canonică admisă. Origin fix, fără URL arbitrar din interfața admin, fără acces la hosturi arbitrare sau private. Coada validează mesajele și folosește lease pentru a evita prelucrarea simultană; la expirarea lease-ului o țintă poate fi reluată în lotul următor. Datele de cont nu sunt persistate în rezultate.
- Istoric brut orientativ de maximum 4.800 observații la 160 probe zilnice pe 30 zile, plus reverificările incrementale/manuale. Stocarea efectivă este dependentă de volumul de evenimente. Reviziile comerciale scriu numai când se schimbă valorile urmărite, de regulă două rânduri per mutație individuală, plus costul citirii reviziei înainte de cache. Nu sunt necesare alte bindinguri sau resurse facturabile. Costurile și cotele reale Workers/D1/Queue trebuie urmărite după publicare în dashboardul Cloudflare.

## 5. Rezultate de performanță și verificări

Referință Lighthouse 13.9, Chrome, profil mobil simulat, pe producția existentă, câte o rulare. Valorile sunt de laborator, nu date CrUX. Trace desktop ne-throttled pe `/en`: LCP 703 ms, CLS 0,02 și TTFB 135 ms. Lipsesc datele de teren CrUX pentru INP.

| Pagină | Performance | SEO | LCP | TBT | CLS | TTFB |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| `/en` live, referință | 69 | 100 | 2,87 s | 1475 ms | 0,0001 | 195 ms |
| `/en/music-box/pisicuta-si-luna` live, referință | 67 | 100 | 2,96 s | 1519 ms | 0 | 312 ms |


Comparație locală orientativă Lighthouse, cu aceeași mașină și profil mobil simulat, între buildul de referință din previzualizarea 8190 și buildul candidat 8192. Datele locale sunt sintetice și mașina executa concomitent teste; TTFB și TBT au variat considerabil. Scorul SEO 69 al ambelor previzualizări include penalizarea intenționată pentru staging `noindex`. Nu se compară direct cu valorile live.

| Pagină | Performance înainte → după | LCP înainte → după | TBT înainte → după | CLS înainte → după | TTFB înainte → după |
| --- | ---: | ---: | ---: | ---: | ---: |
| `/en` | 53 → 61 | 2,90 → 2,26 s | 2762 → 3348 ms | 0 → 0 | 2407 → 2721 ms |
| `/en/music-box/pisicuta-si-luna` | 44 → 50 | 4,60 → 5,18 s | 2564 → 1797 ms | 0 → 0 | 3661 → 317 ms |

Ținta Performance 95 nu este demonstrată. LCP-ul fișei a fost mai lent în această probă locală, iar TBT a scăzut. Profilarea și repetarea în condiții echivalente pe Workerul public sunt necesare pentru o concluzie de performanță; nu există măsurare field INP după implementare.

Probele locale inițiale fără JavaScript au verificat 10 rute: ambele homepage-uri, catalog, produs curent, produs fără stoc, produs viitor, ghid, articol, livrare și retur. Verificările au inclus HTTP 200, H1, canonical, description și JSON-LD. În previzualizarea locală, monitorul a înregistrat 81 ținte, a prelucrat un lot de 8 probe și a eliberat lease-urile. Antetul `noindex` obligatoriu pentru staging a generat șase constatări de indexare în acel mediu; nu sunt constatări live. Raportul Google Rich Results Test pentru un fragment de date structurate a fost solicitat în instrumentul oficial, care a răspuns „Something went wrong / Log in and try again”. Nu există un rezultat oficial al testului final; validarea de structură locală și conformitatea cu documentația sunt verificări distincte.


Verificarea locală a artefactului compilat a fost reluată după corecțiile finale. În Chromium desktop au trecut homepage, catalog, fișa produsului, coș, checkout și autentificare; în WebKit iPhone au trecut homepage EN, catalog EN, fișa EN și coșul EN. S-au verificat dispariția loadingului, hidratarea, lipsa depășirilor orizontale și lipsa excepțiilor JavaScript în probe. Administrarea a programat cu succes încă 8 verificări, cu capturi desktop/mobil și date locale. Probele HTTP separate au confirmat 301 pentru `/PRODUSE/?utm_source=qa`, `/produs/kitten?utm_source=qa` și `/retragere` (ancora formularului), 404 pentru produs inexistent, 401 pentru API-ul administrativ și `private, no-store` pentru coș și configurarea parametrizată. Feedul local nepopulat nu reprezintă feedul de producție; testele unitare verifică produsele cu media și preț eligibil, iar auditul live inițial a confirmat cinci articole reale.

TypeScript, buildul de producție și `cf:deploy:dry` au trecut. Lint a raportat zero erori și un avertisment existent în `CarrierMark.tsx`. Verificarea sursei de securitate a evaluat 1824 fișiere și 126 funcții server cu zero constatări; auditul dependențelor a raportat zero vulnerabilități. Rularea țintită a regresiilor de compatibilitate catalog/SSR/monitor/feed a trecut 46/46.


Suita integrală Vitest a rulat 124 fișiere și 890 teste: 885 au trecut în rularea comună, iar cele cinci teste din checkout/Trendyol s-au oprit în `beforeEach` la limita implicită de 10 s pentru setup-ul D1. Reluarea izolată a exact celor cinci cu `--hookTimeout=60000 --testTimeout=60000` a trecut 5/5. Toate cele 890 de teste au, astfel, o execuție reușită, însă rularea comună nu a fost integral verde. Nu s-au modificat testele comerciale sau limitele globale ale suitei pentru a masca timeouturile.

## 6. Publicare și recuperare

Ramura de implementare este locală. Previzualizarea artefactului final (date sintetice) este disponibilă la `http://127.0.0.1:8193/`. Ultima verificare a monitorului a confirmat selectorul individual funcțional în viewport de 390 px, cu o lățime de 300 px, și în desktop. Capturile sunt în `.local-artifacts/technical-seo-20261217/`. Înainte de publicare se verifică din nou referința Git și compatibilitatea migrațiilor, se aprobă explicit publicarea, se testează migrarea pe ultima copie și se aplică schema 139 înaintea codului dependent de ea. Se folosește pipeline-ul existent, fără schimbări DNS, retrimiterea sitemapului sau solicitări nejustificate de reindexare. După publicare se rulează `npm run release:verify-live`, se verifică HTML-ul și XML-ul pe producție, se rulează Lighthouse în condiții echivalente cu referința și se urmăresc cotele. Rollback-ul codului anterior este compatibil cu migrarea aditivă; nu se șterg tabelele sau istoricul deja creat. Pentru verificarea indexării efective, se folosesc rapoartele autorizate ale Google și Bing.

Referințe oficiale consultate:

- [Google: date structurate Product](https://developers.google.com/search/docs/appearance/structured-data/product), [Merchant listing](https://developers.google.com/search/docs/appearance/structured-data/merchant-listing), [Shipping policy](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy)
- [Google: canonical](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls), [sitemap și lastmod](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [domeniul de aplicare Indexing API](https://developers.google.com/search/apis/indexing-api/v3/quickstart)
- [Google Merchant: availability](https://support.google.com/merchants/answer/6324448), [price și landing page](https://support.google.com/merchants/answer/4752265)
- [Cloudflare Cache](https://developers.cloudflare.com/workers/reference/how-the-cache-works/), [Cloudflare Custom Domains](https://developers.cloudflare.com/workers/configuration/routing/custom-domains/), [IndexNow](https://www.indexnow.org/documentation)
