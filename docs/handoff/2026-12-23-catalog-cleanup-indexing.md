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
