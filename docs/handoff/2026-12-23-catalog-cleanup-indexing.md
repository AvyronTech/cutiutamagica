# Curățare catalog și indexare · 23 decembrie 2026

Bază verificată `3c854a5` din `codex/cutiuta-cloudflare-final`, ramură dedicată `codex/catalog-redundancy-indexing-20261223`.

## Scop și inventar

Auditul Search Console din 23 decembrie: raportul agregat din 18 decembrie avea 56 URL-uri indexate, inclusiv cele patru pagini RO/EN retrase. Inspecția individuală a celorlalte 32 de URL-uri canonice confirmase 20 indexate și 12 în așteptare. `/en` era deja indexată cu canonical propriu. Cele 84 URL-uri canonice, șase modele comerciale, șase oferte Merchant, zero orfani și semnalele SSR au trecut auditul public anterior. Cele 12 URL-uri de inspecție sunt produsul Can’t Help Falling in Love RO, Cadouri din străinătate RO și versiunile RO/EN ale poveștilor Pisicuță și Lună, You Are My Sunshine, Atelier, easybox și dimensiuni.

- Eliminare a 59 module fără acces din rutele, Workerul, preview-ul, testele sau scripturile existente, inclusiv integrarea Supabase neutilizată, componente UI și scenele înlocuite. 33 dependențe directe redundante eliminate. CSS aferent componentelor retrase eliminat după verificarea selectorilor. Configurația preview Cloudflare și componentele utilizate sunt păstrate.
- Datele publice sunt în D1. Catalogul static utilizat exclusiv în teste a devenit fixture separat, fără modelele retrase. Recomandările, traducerile specifice, aliasurile, fallback-urile media și temele vizuale One Ring/Pirații Furtuna au fost curățate. Au fost retrase 10 fișiere imagine din repo, inclusiv partajările. Noile ilustrații pentru capitolele 04 și 05 sunt independente și rămân intacte.
- Migrare append-only `0161_archive_replaced_preview_media.sql`: numai imaginile aparținând celor două produse deja arhivate sunt retrase din accesul public, marcate în arhivă și dezactivate pentru marketing. Metadatele de proveniență și integritatea datelor comerciale istorice sunt păstrate. Test pe copia privată a bazei 160: schema 161, patru media retrase, zero media active pentru cele două modele, numărul de produse, variante, stocuri, comenzi, linii și media identic, zero încălcări FK.
- Legături HTML SSR contextuale, RO/EN, din produs, Atelier, Livrare și Despre cutiuță către articolele Jurnalului, din Livrare către cadourile trimise din străinătate și din ghidul de alegere către Can’t Help Falling in Love. Hreflang și canonicele existente rămân stabile. `lastmod` reflectă numai sursele actualizate. Auditul verifică toate cele 14 legături nou introduse și absența paginilor și imaginilor retrase.

## Verificări și lansare

Publicarea a fost autorizată explicit. Se consemnează rezultatele finale ale testelor, CI, migrării, versiunii active, auditului live și inspecțiilor GSC după lansare. Indexarea efectivă rămâne determinată de Google.

### Validări înainte de lansare

- 1.111/1.111 teste în 147 fișiere, typecheck, lint (un avertisment preexistent), build normal, build producție și Wrangler dry-run. Security check fără constatări și npm audit fără vulnerabilități.
- Worker local cu date sintetice, Chromium desktop și WebKit mobil: 54 cazuri de rută, zero erori finale. Coșul și reconfirmarea datelor private: șapte viewporturi RO/EN, persistență criptată testată cu cheie exclusiv locală și comanda reală blocată. Testul recomandărilor citește acum disponibilitatea din catalogul de test în locul numărului învechit de cinci modele. Tranziția de stoc/preț, cache și Merchant, sitemap, hreflang, FAQ au trecut în staging.
- Auditul pe artefactul de release cu copia anonimizată la răspuns (runtime local, date private în fișier protejat, fără cookie-uri sau trafic extern): 84 URL-uri, șase oferte, 126 imagini, 22 căi de indisponibilitate, zero orfani și zero probleme. Cele două atenționări de recenzii opționale rămân justificate. Pregătite 42 snapshoturi publice, 759 referințe la resurse și verificare a absenței identificatorilor privați în HTML.

### Producție și verificări finale

- [PR #220](https://github.com/AvyronTech/cutiutamagica/pull/220), commit de integrare `ff1e1ab7ab21a64253ea11d084f4118802d5296f` (arbore identic cu patch-ul testat). CI [PR](https://github.com/AvyronTech/cutiutamagica/actions/runs/51454992342) și [ramură de referință](https://github.com/AvyronTech/cutiutamagica/actions/runs/51455714082) finalizate cu succes.
- Worker `c1286473-a062-42b2-9a1c-742e869aa186` la 100%, deployment `ba420c18-bf78-4c0c-9e61-dc964c7132ad`, 23 decembrie 2026, 22:43:32 UTC. Plan Workers Free păstrat. Backup privat înainte de migrare. Schema D1 161 aplicată, zero încălcări FK; patru înregistrări media arhivate și fără acces public sau marketing.
- Auditul live integral `npm run release:verify-live`: 21 redirecturi, 16 verificări sitemap, 10 verificări de domeniu, 84 pagini canonice cu metadate sociale, șase oferte Merchant, 126 imagini, zero orfani, 10 pagini excluse conform regulilor, 22 rute inexistente/retrase, zero probleme. Acces API admin neautentificat 401. Cele două atenționări opționale de review pentru produsul Falling in Love RO/EN sunt justificate de lipsa unei evaluări publicate.
- Cele patru rute de produs pentru cele două modele vechi, patru căi de imagini statice vechi și două căi media răspund HTTP 404. Datele istorice rămân private și legăturile comerciale din D1 sunt intacte. Verificarea suplimentară locală a consolei autentificate: opt cazuri desktop/mobil (dashboard, produse, comenzi, financiar), fără erori de pagină.

### Google Search Console · după lansare

- Ambele proprietăți (domeniu și prefix HTTPS): sitemap versionat existent cu 84 URL-uri, 12 produse + 41 ghiduri/jurnal + 31 pagini de bază, precum și sitemap.txt cu 84 URL-uri, toate cu statut Succes. Sitemapul stabil `https://cutiutamagica.eu/sitemap.xml`, verificat în auditul public, a fost retrimis în ambele proprietăți și trimiterea a fost confirmată în interfața GSC. Rândul URL stabil afișa încă «Nu s-a putut prelua» fără o dată nouă de citire; actualizarea raportului Google rămâne în așteptare. Nu s-au creat variante suplimentare de sitemap.
- GSC a confirmat solicitarea prioritară individuală pentru 11 dintre cele 12 URL-uri: produsul Falling in Love RO, diaspora RO și nouă dintre cele zece articole RO/EN inspectate. A douăsprezecea pagină `/en/journal/how-small-is-a-music-box-really` a primit «Cotă depășită»; este eligibilă conform auditului și inclusă în sitemap. Solicitarea individuală rămâne de repetat după resetarea cotei zilnice. Acceptarea solicitării nu confirmă indexarea efectivă.
- Cele două modele vechi sunt excluse intenționat din sitemap și răspund cu 404; starea lor veche din rapoartele GSC se poate actualiza numai după recrawl. Celelalte excluderi legitime (rute private, redirecționări și duplicate canonice) nu au devenit pagini indexabile.
