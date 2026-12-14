# PageSpeed, Bing și stabilitate — 15 decembrie 2026

## Scop și baseline

Bază canonică `550dfaa`, ramură `codex/pagespeed-bing-20261215`. Raportul PageSpeed deschis în Opera, 15 decembrie 00:46: mobil **80 / 100 / 100 / 100**, FCP 3,5 s, LCP 3,6 s, TBT 180 ms, CLS 0,004; desktop **95 / 100 / 100 / 100**, FCP/LCP 0,7 s, TBT 160 ms, CLS 0,018. Sunt rezultate de laborator, nu date CrUX. Bing Site Scan: scanare istorică 52 pagini, **0 erori**, 52 avertismente ALT și 4 titluri lungi. Inventarul actual are 53 URL-uri publice; o nouă scanare după publicare este distinctă de corecțiile locale.

## Remedieri și lucruri păstrate

- Alegerea automată existentă RO/EN este făcută devreme în head, înaintea hidratării. Preferințele manuale, URL-urile EN, query/hash, navigarea internă și crawlerele rămân protejate. Politica este comparată cu funcția existentă prin teste executate într-un context JS izolat. Headerul păstrează fallbackul său.
- Homepage: stilurile exclusiv pentru alte pagini nu mai intră în foaia home. Selectori de capitole mutați într-o foaie neblocantă; sunt aplicabili și la navigare client, fără dependență de executarea unui al doilea inline script. Fără JavaScript, `noscript` încarcă aceeași foaie normal. Headerul, hero, loadingul cinematic și controalele păstrează CSS critic.
- CSS home blocant: **88.752 → aproximativ 72.300 octeți gzip**; foaia separată are aproximativ 8.450 octeți. Foaia completă a paginilor individuale rămâne disponibilă la navigare.
- Fallbackurile locale ale capitolelor nu mai descarcă o a doua imagine când lumea comună deține deja textura. Variantele fără JS, reduced-motion și Save-Data păstrează scene statice lazy, cu observator eliberat la demontare. Nu există un render loop nou.
- Derivate AVIF din aceleași imagini: Library mobile **39.010 → 29.222 octeți**, Catalog atelier mobile **76.264 → 63.282 octeți**. Originalele WebP și masterele nu sunt schimbate. Derivatele au nume hash și politica de cache existentă pentru `/assets/`.
- Pe mobil tactil reflexia aurie folosește un puls de opacitate; pe desktop rămâne reflexia originală care traversează textul. Scânteile, povestea, decorul, scenele 3D și loadingul sunt păstrate.
- Apariția CTA-ului de sub hero este pornită o singură dată de clasa de vizibilitate. Resize-urile caruselelor sunt grupate și aplicate în următorul frame, în afara callbackului ResizeObserver. Se păstrează guardurile autoplay, selecția cantității și pauza la interacțiune.
- Brandingul, fotografia de atelier din footer și fotografiile de produs au alternative descriptive. Fundalurile pur decorative continuă să aibă `alt=""` și `aria-hidden`, conform WAI; nu se inventează descrieri publicitare pentru a forța dispariția unui avertisment automat. Auditul verifică separat lipsa atributului și alternativele decorative legitime.
- Titlurile SEO pentru hubul Cadouri, Ghiduri și Fani fantasy sunt mai scurte. H1-urile și URL-urile nu se schimbă. **Titlurile RO/EN ale paginilor de personalizare rămân exact cele existente**, inclusiv avertismentul de lungime acceptat de administrator.
- Fără JavaScript, overlayul cinematic nu mai blochează permanent site-ul. Regula este numai în `noscript`; prima scenă cinematică RO și EN este încă prezentă în HTML și rămâne funcțională cu JavaScript.

Nu există migrare, schimbare comercială, activare externă cu cost sau modificare DNS/WAF. Personalizarea rămâne **În curând**; acest lot nu activează comenzile ei. Originalele foto, audio, modelele și mecanismele 3D nu sunt înlocuite. Checkoutul, datele private și paginile admin nu primesc cache public.

## QA și dovezi

`node scripts/test-pagespeed-bing-browser.mjs` folosește numai Worker/D1/R2 locale izolate. Acoperă desktop 1440, mobil 390 și WebKit 390: RO/EN home, catalog, produs, personalizare RO/EN, Despre, Livrare, Ghiduri, coș, checkout, autentificare și dashboard autentificat; întoarcere client către home, resize, încărcarea foilor deferred, lipsă overflow/erori JS, preferința EN înaintea aplicației, scenă enhanced fără fotografii fallback duplicate și fallback fără JS. Capturi și rezultate: `.local-artifacts/pagespeed-bing/`.

Prima matrice a evidențiat un caz intermitent WebKit la resize, reprodus și pe bază. Citirea `getBoundingClientRect()` în callbackul observatorului activa subarbori `content-visibility`; se folosesc acum dimensiunile deja furnizate de observație, iar reinițializarea rămâne în frame-ul următor. Patru porniri WebKit separate: **0/4 cu avertisment după remediere**, față de **2/4 pe bază**, fără filtrarea erorilor. Matricea finală: **44 scenarii trecute**, inclusiv no-JS fără overlay blocant. O rulare intermediară a expirat așteptând imaginea statică EN; reproducerea RO/EN izolată și matricea completă următoare au trecut. Verificarea suplimentară locală a configuratorului a generat canvasul 3D, a închis/deschis capacul și a păstrat decorul; zero erori JS. Captură: `model-3d-desktop.png`.

Verificări locale: typecheck, lint, build, deploy dry-run și security source check (**0 findings**). Suita completă a avut 787/788 trecute, cu un timeout de 5 secunde în testul de proiecție backup, pe calculator încărcat de build/QA. Rularea izolată a aceluiași fișier a trecut 5/5 fără modificarea testului ori a timeoutului. CI pe commitul final stabilește separat rezultatul complet; nu se ascunde această rulare locală nereușită.

Prima măsurătoare Lighthouse locală efectuată în timpul buildului a avut TBT dominat de încărcarea calculatorului; nu este comparată cu raportul public PSI și nu este prezentată ca performanță reală a magazinului. Comparațiile controlate și verificarea publicată se consemnează în receipt-ul PR-ului; scorurile de laborator variază și nu certifică toate dispozitivele fizice.

## Livrare și revenire

PR-ul către `codex/cutiuta-cloudflare-final` păstrează commitul exact verificat, CI, rezultatele înainte/după și, dacă este publicat, versiunea Worker și verificarea live. Nu deduceți un deploy din existența acestei note. Revenire: release la Workerul anterior și revert Git al lotului; nu există operații D1 de inversat. Nu eliminați loadingul, no-JS fallbackul sau efectele 3D pentru a obține un scor artificial.

Surse: [optimizarea LCP](https://web.dev/articles/optimize-lcp), [animații performante](https://web.dev/articles/animations-guide), [alternative pentru imagini decorative](https://www.w3.org/WAI/tutorials/images/decorative/).


## Receipt verificat în producție

Publicat prin [PR #168](https://github.com/AvyronTech/cutiutamagica/pull/168). Head verificat `66069e71fd04f4ae511984160d2aea99a6d03307`; merge canonic `0d68f7eeccf052279fd2b68c81dff19966daec5d`, arbori identici. CI [49419029469](https://github.com/AvyronTech/cutiutamagica/actions/runs/49419029469): **788/788 teste, 112 fișiere**, plus security, audit, typecheck, lint, build și binding verification trecute.

Worker **`c3f5699b-8f65-4818-b472-a67c7d97026e`**, trafic 100%, 15 decembrie 01:29 EET, deployment cu `--keep-vars`. Fără migrare, schema 121 păstrată. Aceleași domenii, cron, cozi și servicii. Worker anterior pentru rollback: `ef0cd5f2-46b5-4093-8b9b-b34a6a7707b3`.

| Raport PSI public | Mobil | Desktop | LCP mobil | TBT mobil | CLS mobil |
| --- | ---: | ---: | ---: | ---: | ---: |
| Baseline 00:46, acces inițial | 80 | 95 | 3,6 s | 180 ms | 0,004 |
| [Acces inițial, 01:30](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/0ekgdx1jurpoffygafgl0s?hl=ro&form_factor=mobile) | 98 | 99 | 1,7 s | 70 ms | 0,003 |
| [EN direct, 01:31](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/drv5ktypwb89rk8xpq9lbw?hl=ro&form_factor=mobile) | 99 | 100 | 1,9 s | 50 ms | 0,002 |

Celelalte trei categorii rămân **100** în ambele rapoarte noi. Desktop acces inițial: LCP 0,5 s/TBT 40 ms/CLS 0,001; EN direct: LCP 0,4 s/TBT 30 ms/CLS 0,001. PSI semnalează alegerea client-side a limbii la accesul inițial; ruta directă recomandată a fost testată separat. Sunt măsurători Lighthouse 13.8/Moto G Power simulat, fără date CrUX, nu validări pe toate telefoanele fizice.

Comparație locală secvențială, același calculator/configurație, fără build sau teste paralele: performanță 67 → 71, FCP 1,63 → 1,44 s, LCP 2,59 → 2,19 s, TBT 2474 → 1759 ms, CLS 0 → 0,0014. TBT local este mult peste mediul PSI, de aceea nu se amestecă cele două serii. CSS home blocant gzip **88.752 → 72.313 octeți (-18,5%)**, deferred **8.449 octeți**.

Verificări suplimentare:

- 15 încadrări locale la 320/768/1024 px, fără overflow sau erori JS. Traseu local produs → catalog → mini-coș → coș complet → checkout → reload trecut, fără comandă trimisă și fără emailuri/plăți.
- Audit live: **53 URL-uri sitemap/metadata, 75 imagini, 8 iconuri, zero probleme obligatorii, zero orfani**. Cele trei rute inexistente sunt probe deliberate de 404, nu erori din sitemap. Schema de recenzii rămâne absentă unde nu există recenzii reale publicate.
- Live desktop/Chromium mobil/WebKit mobil: home RO/EN, catalog, personalizare și coș verificate. Navigarea foarte rapidă între documente WebKit a raportat anularea unor cereri din pagina anterioară; coșul WebKit a trecut separat într-un context nou, până la network idle, fără erori. Nu s-au relaxat CORS sau protecțiile API.
- Testul de scroll a fost sincronizat cu efectul de hidratare existent (`body.dataset.storeWidgetMode`), înainte de scroll; altfel restaurarea poziției de către router poate readuce testul la început, în afara pragului lazy. Nu se introduc întârzieri arbitrare și nu se ascund erori.
- Capturile și rapoartele locale rămân în `.local-artifacts/pagespeed-bing/`; pagina locală de previzualizare este disponibilă la `http://127.0.0.1:8094/` cât timp procesul local rulează.

Bing: scanarea nouă „Cutiuța Magică — verificare după optimizări 15.12.2026”, sitemap public și limită 53 pagini, este lansată fără notificări email. La ultima citire este **Queued** în coada Bing. Starea furnizorului și eventualul rezultat ulterior se găsesc în receipt-ul PR #168; nu se deduc din deploy. Avertismentul privind titlurile personalizării este păstrat intenționat, conform cererii. Imaginile decorative rămân cu alternative goale legitime WAI; nu se garantează zero avertismente automate Bing.
