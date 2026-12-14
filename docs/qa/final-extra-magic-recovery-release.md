# Verificare și publicare consolidată — Extra Magie / Recovery / SEO

## Bază și reconciliere

Bază verificată: `a73dbe1`, Worker `e1f98b5d-7f78-4c51-a035-216f4cb253d9`, schema D1 117. Publicarea reunește `36e8261` (Extra Magie) și PR #162 / `61b2cdb` (Magic Cart Recovery), cu remedierile de integrare și SEO. Receipt-ul PR-ului final identifică separat commitul, Workerul și verificările după publicare.

Inventar read-only al celor 25 de worktree-uri și al PR-urilor deschise, salvat local în `.local-artifacts/final-release/worktree-ledger.json`. PR #162 era singurul PR deschis. Istoricul vechi nu este reintrodus prin înlocuirea ramurii canonice. Funcțiile notificărilor marketplace din vechiul `4fb14ea` sunt deja prezente în codul actual (comandă deschisă din notificare, endpoint protejat și migrarea 97). Ciornele locale de marketing/social și control agent din alte worktree-uri sunt păstrate, nepublicate; nu reprezintă un lot comercial complet și validat. Checkoutul inițial din Documents nu a fost resetat și nici folosit la deploy.

## Remedieri la combinarea loturilor

- Rezolvarea conflictelor păstrează ambele suite de teste, traducerile Bing/Magic Share, opțiunile Extra Magie și Recovery.
- Reluarea coșului păstrează opțiunile pe exemplar, parfumul și prețurile. E-mailurile de previzualizare includ opțiunile alese și totalul complet.
- Beneficiul individual este legat de selecția completă, inclusiv opțiuni/parfum. Validarea codului în coș și checkout transportă aceleași câmpuri; nu le elimină. Marja stimulentului se calculează pe produsele eligibile pentru reducere, fără a folosi taxele suplimentare ca marjă presupusă.
- Snapshoturile confirmate, stocurile, codurile existente și facturile istorice rămân intacte. Componentele se facturează ca bunuri, serviciile ca servicii. Nu sunt emise EAN-uri noi.

## SEO și indexabilitate

Păstrează URL-urile, canonical/hreflang RO/EN, fotografiile și oferta de bază din catalog. Datele Product descriu separat, prin PropertyValue, numai opțiunile active, compatibile și cu stoc fizic, fără a le aduna automat în prețul Offer. Nu sunt create variante sau pagini indexabile pentru fiecare combinație. Nu sunt fabricate recenzii sau aggregateRating.

Ghidurile au titlu/descriere și date CollectionPage despre destinatar, buget și emoție, corespunzătoare secțiunii vizibile. `llms.txt` include opțiunile comerciale și limitele de disponibilitate; nu promite comenzi personalizate active. Sitemapurile păstrează inventarul canonic comun; cheia cache este v8. Datele lastmod existente din ziua modificării nu sunt mutate artificial la o dată viitoare. Robots continuă excluderea API/admin și coșului; API-urile de recuperare folosesc no-store/noindex/no-referrer. Fișierele Bing și IndexNow sunt păstrate.

Control local SSR: RO/EN au ofertă de bază 119 RON în fixture și cinci opțiuni separate cu stoc QA; helperul de metadate exclude componentele cu stoc zero și opțiunile incompatibile. După publicare se verifică prețurile reale din D1 și se notifică numai paginile modificate. Primirea unei notificări IndexNow sau a sitemapului nu confirmă indexarea Google/Bing.

Surse consultate: [Google Product](https://developers.google.com/search/docs/appearance/structured-data/product), [Google sitemap](https://developers.google.com/search/docs/crawling-indexing/sitemaps/build-sitemap), [Wrangler](https://developers.cloudflare.com/workers/wrangler/commands/).

## Configurație comercială și migrare

- Backup D1 complet înainte de schimbare, local privat, permisiuni 0600; nu este inclus în Git. Foreign key check înainte de publicare: fără probleme.
- Migrare append-only **0118**, numai tabele/coloane pentru recuperare, fără înscriere automată a adreselor istorice. Workerul anterior poate ignora extensiile în caz de rollback.
- Configurația `cloudflare/d1/seed/0004_extra_magic.sql`: parfum 15 lei existent, ambalaj 20 lei, prioritate 25 lei o dată pe comandă. Corpul separat 45 lei și mecanismul separat 59 lei au stoc inițial zero; nu sunt active pentru cumpărare până la inventariere fizică.
- Recovery este explicit OFF și legalAcknowledged=false. Nu se modifică politica publică și nu se activează e-mailuri automate. Textele revizuite necesită validare, iar webhookul Resend semnat este neconfigurat în producție. Dashboardul și previzualizările sunt disponibile administratorilor autorizați. Statisticile folosesc numai înregistrări reale, fără cifre simulate introduse în producție.
- Personalizarea rămâne În curând. Nu se schimbă DNS, planuri sau furnizori. Nu se conectează magazinul suplimentar la AVYRON.

## Verificări

- `npm run typecheck`, `npm run lint`, `npm test`: **758 teste / 108 fișiere** trecute.
- Build normal/production și `cf:deploy:dry`: valide; pachetul production are 2227,25 KiB gzip conform Wrangler (resurse încărcate pe rute, nu toate în browser).
- `npm audit --audit-level=moderate`: zero vulnerabilități. Control sursă securitate: zero constatări.
- Browser Extra Magie: **5/5**, câte unul pentru fiecare model, Chromium 320/390/768/1440 și WebKit mobil EN. Cantități, totaluri, selecții individuale, mini-coș, checkout, persistență, ghiduri, fără erori JavaScript. Capturi în `.local-artifacts/product-extra-magic`.
- Browser Recovery: **7/7**, inclusiv admin desktop, previzualizările celor trei mesaje, intervale/statistici, acord, retenție, reluare și dezabonare. Capturi în `.local-artifacts/cart-recovery`. Testele folosesc D1 izolat schema 118 și sesiune owner sintetică. Nicio comandă, plată, factură, AWB sau trimitere reală de e-mail.
- Verificările suplimentare, CI pentru commitul exact, auditul SEO public și starea furnizorilor după deploy sunt consemnate în receipt. Nu se raportează testele software drept verificări fizice ale ambalajului, parfumului sau curierului; WebKit automat nu dovedește compatibilitate cu orice telefon fizic.

## Revenire

La incident: readucerea Workerului anterior; Recovery OFF; păstrarea schemei 118, a comenzilor, snapshoturilor și rezervărilor. Configurația ofertelor de dinainte este salvată pentru restaurare controlată. Nu se resetează D1, nu se șterg date și nu se suprascrie istoricul Git. Coșurile neconfirmate se revalidează; documentele comenzilor confirmate păstrează prețurile înregistrate.
