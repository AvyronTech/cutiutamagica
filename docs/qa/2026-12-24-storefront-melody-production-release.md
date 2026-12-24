# Publicare storefront, melodii și Atelier · 24 decembrie 2026

[PR #224](https://github.com/AvyronTech/cutiutamagica/pull/224) a integrat toate cele opt commituri acumulate după [PR #223](https://github.com/AvyronTech/cutiutamagica/pull/223). Merge-ul `cddca19de7821992b120f656f83be9864f5c53bd` are același arbore Git ca `fa9a8209678232fccf3bf0920c87ecc0b583aaaa`, sursa artefactului verificat.

- `527788b` și `fa9a820` — Magic Digital Experiences la Informații pe subsolul complet, subsol editorial cu selector de limbă și subsoluri compacte pe rutele contextuale.
- `548c127` și `e63d3ae` — mesaj de transport localizat, titluri centrate și legăturile Livrare/Retur imediat după „Dincolo de capac”.
- `2d172eb` — „You Are My Sunshine - Refren” pentru Pisicuță și Lună, „You Are My Sunshine - Chorus” în EN, grup separat și eliminarea legăturii „Aceeași melodie, alt model”. Cele două modele își păstrează înregistrările proprii.
- `917e608` — La Vie en Rose în Atelier, trei mecanisme împărțite de ambele finisaje, Halloween ultima opțiune.
- `6667a3e` — trei fragmente din edițiile trecute și audiția aprobată reutilizată pentru Harry Potter Turcoaz. Melodiile și Arhiva refolosesc același player fără preîncărcarea fragmentelor.
- `2ae43c1` — test de regresie pentru conservarea ofertelor existente în fixture-ul dropshipping.

## Teste înainte de lansare

- [Quality gates PR](https://github.com/AvyronTech/cutiutamagica/actions/runs/51516537354) a trecut toate cele 1.133 de teste (148 fișiere), typecheck, lint, build și Wrangler dry-run. Verificarea de securitate nu a raportat probleme, iar npm audit a raportat zero vulnerabilități. Lint păstrează avertismentul preexistent din `CarrierMark.tsx`.
- În rularea locală paralelă cu browserele, inițializarea fixture-urilor SQLite a depășit limita de zece secunde în două fișiere. Reluarea izolată a trecut toate cele 189 de teste selectate, inclusiv cele 11 cazuri afectate. Cele două migrații au fost aplicate de două ori pe copia izolată D1, cu chei străine valide și conservarea comenzilor, stocurilor celorlalte articole, referințelor audio și listărilor.
- În preview, 101 randări ale subsolurilor la 320, 390 și 1440 px, 44 de legături interne cu HTTP 200, șase scenarii de tranziție între landing și produs, șapte probe de coș și checkout cu date fictive, opt probe admin și patru combinații RO/EN pentru arhivă și melodii. Audiția din Atelier a trecut în WebKit mobil și Chrome desktop. Configurațiile ambelor finisaje au fost salvate pe fixture.
- Capturi în `.local-artifacts/cumulative-release-20261224/`, `.local-artifacts/contextual-footer-20261224/`, `.local-artifacts/archive-melodies-20261224/` și `.local-artifacts/atelier-la-vie-en-rose-20261224/`. Mobil verificat prin emulare WebKit/Chromium.

## Producție

Workerul `5d34ad33-7319-4004-81a6-382c5ee71701` servește 100% din trafic din 24 decembrie 2026, 05:24:06 UTC, deployment `e967b260-4f5d-4803-97ca-a4998ce4196d`. Planul Workers Free este păstrat. Înainte de comutare au fost confirmate 42 de snapshoturi publice anonime în KV pentru această versiune, 761 de referințe de resurse și un contor de 88 din 200 scrieri alocat snapshoturilor publice. Mediul de încălzire a blocat cererile externe.

D1 163 a aplicat aditiv `0162` și `0163`, fără migrații restante și fără încălcări FK. Sunt confirmate trei mecanisme Atelier, zero rezervate la verificare, compatibilitatea cu ambele corpuri și zero listări comerciale ale mecanismului ca produs separat.

28 de probe browser live RO/EN au verificat homepage, Jurnal, Melodii, Arhivă, Atelier și cele două fișe distincte, în WebKit 390 și Chromium 1440. Cele patru fragmente din materialele încărcate corespund artefactului și răspund HTTP 200, 206 și 416 în cazurile corespunzătoare. Înregistrarea refolosită este verificată prin identitatea referinței publice, fără o audiție de test în producție.

Auditul public include 21 redirecturi, 16 verificări de sitemap, 10 verificări de domeniu, 84 URL-uri canonice, 84 previzualizări sociale, 126 imagini, șase oferte Merchant, zero pagini orfane și zero probleme obligatorii. Auditul a fost aliniat subsolurilor contextuale după prima rulare, care cerea vechile legături Livrare și Retur pe fiecare pagină. El verifică în continuare legăturile comerciale din subsolul complet și validează separat legăturile legale și selectorul editorial. Cele două atenționări opționale de review pentru Falling in Love RO/EN sunt justificate de lipsa unei evaluări agregate publicate. Verificarea HTTP a sitemapurilor descrie ce servește site-ul, iar rapoartele GSC/Bing se actualizează separat.
