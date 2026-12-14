# QA — Referral, urmărire securizată, PWA administrativă și SEO

## Stare

Lot local `codex/rewards-seo-release`, din baza canonică `08df887`. Include prin merge commitul Gift/Vote `0d002b0` (PR #165), fără a elimina modificări anterioare. Probele au folosit D1 local izolat, iar publicarea ulterioară este confirmată în [receipt](gsc-referral-production-release.md). Migrările 119–121 sunt aplicate remote, schema 121 și zero erori FK, cu backup privat. Administratorul a aprobat informarea Gift/Vote și înlocuirea voucherului recomandantului cu 30 de stele; textele și snapshoturile sunt implementate. Publicarea efectivă este confirmată separat prin receipt.

## Verificări executate

- `npm run typecheck`, `npm run lint`, `git diff --check`: trecute.
- `npm test -- --maxWorkers=2`: **786 teste / 111 fișiere**, trecute. Include modul nou stars, voucherul legacy fără dublare, snapshotul imuabil la modificarea activității și contul creat ulterior. CI pe commitul final confirmă separat inventarul exact.
- `npm run build`, `npm run cf:deploy:dry`: trecute; build production cu bindingurile Cutiuța, fără manifest administrativ în assets publice. Avertismentele upstream Rollup despre comentariile Zod/sourcemap nu sunt erori de build.
- `npm run security:check`: **1598 fișiere, 111 funcții server, zero constatări** la rularea de referință. Nu s-au schimbat dependențele sau serviciile cu plată.
- Schema locală 121: migrări append-only aplicate în fixture izolat, **zero erori foreign key**. Nu există ștergeri sau modificări de comenzi istorice în migrare.
- Referral: recompensa de **30 de stele** apare o singură dată în registrul activităților și la crearea contului ulterior; autorecomandările sunt respinse. Nu se modifică retroactiv stelele acordate anterior. Calificarea verifică anularea, rambursarea și retururile deschise; nu se mai generează voucher pentru snapshoturile noi stars; modul legacy păstrează promisiunile istorice fără recompensă dublă.
- Token tracking: determinist la retry, HMAC distinct de plată/recuperare, expiră la 180 de zile, respinge modificarea semnăturii/cheii/tokenului comenzii. Proiecția API nu conține e-mail, telefon, adresă, nume client sau token de plată.
- **3 scenarii browser**: Chromium 1440/390 px și WebKit 390 px, persistență/restabilire/resetare filtre, căutări nesalvate, fără overflow, fără manifest public ori meta de instalare, manifest administrativ autentic privat, tracking securizat, preț OG real și fără VideoObject inventat.
- **4 scenarii Gift/Vote**: RO 390/1440, EN 320 și WebKit EN 390; ordinea 04 → 05 → personalizare, vot real numai în fixture, anti-dublare, cadou cu destinatar separat până la checkout și persistență privată.
- Administrare Gift/Vote desktop/mobil și QR privat: trecute. Sesiune owner sintetică, fără acces nou în producție; dedicația nu activează analytics și nu expune datele cumpărătorului.
- Capturi în `.local-artifacts/referral-seo` și `.local-artifacts/gift-vote`, ignorate Git; previzualizare `http://127.0.0.1:8091/`. Poate fi oprită odată cu procesul local; nu este staging public.

Testele nu au creat comenzi reale, plăți, facturi, AWB-uri, mesaje către clienți sau voturi în producție. Comenzile sintetice de urmărire și dedicație au fost eliminate numai din fixture-ul QA autorizat. WebKit automat nu dovedește testarea tuturor dispozitivelor fizice.

## Protecția suplimentară a telemetriei

Revizia finală exclude paginile private de tracking atât în trackerul intern din browser, cât și la agregarea backend, pe lângă GA4/Metricool. Testul browser activează explicit acordul de analiză și verifică zero beacons pe pagina privată; tokenul nu intră nici în sessionStorage-ul telemetriei.

## Remediere a mediului QA

Snapshotul local copia noile fișiere peste o versiune veche și păstra assets eliminate, inclusiv manifestul public anterior. `security-stage.mjs` golește acum numai destinația temporară validată `/tmp/cutiuta-security-built-*` înainte de copiere. Baza QA este într-un director separat și se păstrează; fixture-ul aplică incremental migrările lipsă. Proba finală a confirmat manifest anonim 401 și autentificat 200. Buildul de producție are o verificare suplimentară care respinge un manifest administrativ public accidental.

## SEO și GSC observate

Auditul read-only al producției existente a verificat paginile din sitemap și metadatele reale. Singura problemă obligatorie raportată de noul auditor este manifestul public al versiunii vechi, remediat în lotul local; acesta nu este un deploy final. Avertismentele opționale de review/aggregateRating sunt documentate fără recenzii fabricate.

GSC, proprietatea domeniu `cutiutamagica.eu`: sitemapurile core/products/guides apar **Succes**; indexul principal încă afișează „Nu s-a putut prelua”. Inspecția LIVE a `sitemap.xml`, observată în Opera la 14.12.2026 07:18:22, confirmă **Google smartphone, acces permis, Preluarea paginii: Reușit**. XML live răspunde 200 și conține exact cele trei sitemapuri componente. Inspecția live reușită nu echivalează cu procesarea indexului de sitemap. Nu se solicită indexarea XML-ului ca pagină de conținut. Retrimiterea finală și rezultatul procesării se consemnează după publicarea autorizată a documentelor actualizate.

Paginile publice păstrează URL/canonical/hreflang; tracking, dedicații, coș, cont și administrare nu intră în sitemap. ShippingService cu prag din D1 este publicat pe Livrare, conform [documentației Google](https://developers.google.com/search/docs/appearance/structured-data/shipping-policy). VideoObject numai pentru fișiere reale aprobate, cu dată/poster real; nu există animații publicate pentru cele cinci produse la baseline. [Cerințele video](https://developers.google.com/search/docs/appearance/structured-data/video) nu garantează rezultate video pentru o pagină de produs.

Nu s-a rulat o nouă măsurătoare Lighthouse în această rundă; nu se atribuie scoruri de performanță neobservate. Nicio bibliotecă nouă, randare continuă, model 3D global ori integrare externă nu este introdusă de aceste funcții.

## Înainte de publicare

1. Deciziile administratorului sunt aprobate și integrate: informare Gift/Vote și 30 de stele în locul voucherului; reducerea prietenului rămâne neschimbată.
2. CI pe commitul final, reconciliere Git/canonică/PR #165, backup privat D1 proaspăt.
3. Migrări remote 119–121 și verificare integritate, deploy exact în infrastructura Cutiuța, fără DNS/planuri/AVYRON.
4. Audit live cu manifest privat, date reale și documente actualizate; retrimitere sitemap în GSC și notificarea URL-urilor publice modificate prin IndexNow existent. Nu se notifică linkuri private.
5. Receipt cu commit/Worker/schema și starea Google real observată. Rollback de cod la versiunea Worker anterioară; schema și istoricul se păstrează.
