# Optimizarea consumului CPU pe Workers Free · 22 decembrie 2026

Ramură `codex/worker-free-cpu-optimization-20261222`, bază `f3ecd46`. Administratorul a confirmat păstrarea planului Free și publicarea după verificări. Migrarea aditivă 0160 pregătește invalidarea snapshoturilor publice și bugetul comun KV. Nu schimbă inventarul, comenzile, plățile sau regulile de indexare.

## Diagnostic și implementare

- În producție, revizia anterioară a răspuns intermitent HTTP 503 cu `1102` și `exceededCpu` la aproximativ 10 ms. Randarea HTML React pentru paginile publice era mult mai costisitoare decât citirea unui document existent. Profilurile locale sunt orientative și nu echivalează cu metrica CPU a Cloudflare din producție.
- Cache-ul public păstrează separarea exactă RO/EN și a reviziilor de release. Pentru homepage, catalog, produse, Melodii, Jurnal, unele pagini editoriale statice și documentele de descoperire se reutilizează HTML/XML complet din cache-ul edge sau KV comun, fără a reexecuta randarea pentru fiecare locație. HTML-ul este generat numai din cererea anonimă canonică, cu parametrii de atribuire eliminați din cheia internă, dar păstrați în navigare. Cookie-urile de sesiune, căutările și filtrele, solicitările private, coșul, checkout-ul și erorile nu intră în snapshoturile partajate.
- Cheia se verifică prin citirea actuală a reviziilor D1 înainte de servire. Ea include catalogul complet, disponibilitatea, datele suplimentare, transportul, modificările recenziilor și aprobării media, precum și ferestrele active de preț/promovare. Modificările din Vot Magic, muzica de fundal și Magic Stars invalidează distinct homepage-ul. Un snapshot incomplet sau un URL de sitemap servit din fallback expirat nu este persistent. Verificarea reviziei se repetă înainte de scrierea în KV.
- Snapshoturile au maximum șase ore de retenție în KV, cu adresare imuabilă prin release și revizie. O mutație schimbă cheia imediat, inclusiv în timpul retenției. Edge cache de scurtă durată rămâne pentru celelalte pagini eligibile. Bugetul suplimentar are maximum 200 de încercări de scriere UTC/zi, verificat atomic în D1; în caz de indisponibilitate sau epuizare a cotei, rămân randarea autoritativă și cache-ul edge. Nu consumă necontrolat limita gratuită de 1.000 scrieri KV/zi. Nu a fost activat Workers Caching la nivelul întregului cont, ceea ce ar modifica numărarea cererilor de assets statice.
- Routerul API încarcă dinamic doar familia relevantă de handleri, păstrând verificările de rută, metodă, autentificare și autorizare. Crearea comenzii a fost extrasă cu aceeași implementare. Citirile publice de recenzii, muzică și candidați sunt separate de administrare și uploaduri. Formatarea monetară reutilizează cele patru formatatoare Intl, căutarea perechilor RO/EN folosește un index, iar interogarea existentă a catalogului D1 păstrează compatibilitatea cu schemele istorice.

## Măsurători locale controlate (prima revizie de validare)

Același runtime Workerd, aceeași bază de date de test izolată, cinci cereri consecutive per scenariu, cu `Cache-Control: max-age=0` după încălzirea paginii. Timpul din tabel este mediana duratei totale locale în milisecunde; aceasta este diferită de timpul CPU facturat. Toate cererile de reîncărcare din lotul optimizat au răspuns `HIT`. CI a identificat o incompatibilitate a unei optimizări secundare (proiecția explicită SQL pe schema istorică). Interogarea existentă a catalogului a fost restaurată; mecanismul de cache și dispecerizarea au rămas la fel.

| Rută | Înainte | După |
| --- | ---: | ---: |
| Homepage RO | 214 ms | 13 ms |
| Homepage EN | 260 ms | 11 ms |
| Catalog | 122 ms | 11 ms |
| Pisicuță și Lună RO | 197 ms | 32 ms |
| Kitten and Moon EN | 139 ms | 11 ms |
| Melodii | 39 ms | 11 ms |

Profilarea prin inspector a înregistrat o reducere clară a eșantioanelor active la reîncărcările care anterior executau SSR, de la 21–32 la aproximativ 0,6–1,4 eșantioane active medii pe cerere pentru homepage, catalog și produs. Eșantionarea este locală, intervalul cerut a fost 1 ms, iar încărcarea mașinii a variat. Limita exactă de 10 ms se verifică separat prin telemetria Workerului în producție. Rutele care impun randare rece (`no-store`, sesiune privată, prima revizie nevăzută) pot continua să depășească bugetul Free; nu se declară eliminarea garantată a 1102 în toate situațiile.

## Verificări

- Comparație locală producție-simulată pe două copii izolate ale aceleiași baze: **84/84 URL-uri canonice** cu titlu, heading, canonical, hreflang, Open Graph, robots și JSON-LD identice înainte/după. Sitemapul și XML Google Merchant au rămas identice la nivel de octeți. Cele șase rute private verificate au `noindex, nofollow` și `private, no-store`.
- **63 rute API** verificate prin intrarea normală, inclusiv catalog, Merchant, recenzii, Vot Magic, checkout, curieri, cont, Atelier și administrare; statusul și tipul de răspuns sunt identice cu baseline-ul. Probele administrative au folosit acces anonim și configurație de test, astfel că nu reprezintă execuții reale ale integrărilor. 22 probe desktop/mobil pe Chromium și WebKit au trecut.
- Testele de regresie acoperă reutilizarea snapshotului între cache-uri edge, schimbarea reviziilor, stoc/price/recenzii, ferestre active de preț, expirarea unei cote KV, fallback XML și răspunsuri private. Migrare 159 → 160 pe copie sintetică și pe backupul privat de producție: cele 16 comenzi, 19 linii, 11 poziții de inventar, 6 conturi, 8 intrări de stele, 12 recenzii și 12 materiale păstrate, zero FK. Un cache edge gol a reutilizat `SHARED` homepage, catalog, produs și sitemap. După încălzirea snapshotului modelului Falling in Love, tranziția sintetică 1 → 0 → 1 și 119 → 117 → 119 RON a produs două `MISS`, cu HTML/JSON-LD și Merchant sincronizate la fiecare stare. Controlul securității a raportat zero constatări pe 2.436 fișiere și 152 funcții server.

## Limitele planului gratuit

10 ms de CPU activ/cere HTTP și invocare cron, 100.000 invocări Workers/zi pe cont, 128 MB memorie per isolate, 50 subcereri per invocare în planul Free. Timpul petrecut așteptând I/O D1/KV/R2 sau HTTP nu este CPU activ. Randarea, serializarea/parsingul JSON și calculele criptografice pot consuma CPU. `waitUntil` prelungește durata disponibilă, dar nu acordă un nou buget CPU pentru aceeași invocare. Cache-ul comun este efemer și limitat ca scrieri. [Workers limits](https://developers.cloudflare.com/workers/platform/limits/), [KV limits](https://developers.cloudflare.com/kv/platform/limits/).

Starea de publicare și măsurătorile din producție se completează în evidența separată a release-ului după CI, migrare și verificare live.
