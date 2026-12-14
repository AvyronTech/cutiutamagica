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
