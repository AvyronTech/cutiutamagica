# Lot în lucru: paginile Lovable și Jurnalul Cutiuței

## Decizia administratorului — 20 decembrie 2026

Identificăm lucrul Lovable separat, îl prezentăm pentru evaluare, apoi rafinăm și integrăm incremental în magazinul existent. Vor urma mai multe cerințe. Păstrăm evidența cumulativă; push/merge/deploy rămân pentru finalul lotului, după modificări și verificări. Nu aplicăm automat aprobările de publicare din lotul anterior acestui lot nou.

## Baza verificată

- Repository: AvyronTech/cutiutamagica.
- Referință actualizată prin fetch: `origin/codex/cutiuta-cloudflare-final`, `1415368f4c3708c2060e1f07f63841b06a2415d1`.
- Worktree dedicat: `/Users/niss/.codex/worktrees/lovable-refinement-20261220/Cutiuta Magica`.
- Branch local: `codex/lovable-refinement-20261220`.
- Workspace-ul inițial are modificări de marketing fără legătură; au rămas neatinse.

## Ramuri și commituri Lovable identificate

- `origin/thr_gqe231irextm`, `b621e4e`, 20.12.2026 00:59 UTC. Autor gpt-engineer-app[bot], coautor benvoragrup. Singurul commit care nu este deja în referința actuală adaugă 14 rânduri în `roadmap.md`. Nu este implementarea instrumentelor.
- `origin/thr_9lrdo6oeliyf` și `origin/main`, ambele `1c82e6e`, 06.12.2026: bază veche; nu conțin implementarea nouă cerută și nu se integrează integral peste producția actuală.
- Planuri Lovable deja păstrate în referință: `d535a90` (instrumente digitale), `5006467` (trei pagini editoriale), `3fed262` (Jurnal). Implementările nu sunt prezente în `src/features/magic`, `src/features/journal` sau în rutele noi propuse din această referință.
- Nu există PR deschis pentru ramura Lovable recentă la momentul verificării.

## Inventar de prezentat și rafinat

| Lot propus | Pagină | RO | EN |
| --- | --- | --- | --- |
| Magic Digital Experiences | Magic Gift Finder | /asistent-cadouri | /en/gift-finder |
| Magic Digital Experiences | Magic Message | /generator-mesaje | /en/message-generator |
| Magic Digital Experiences | Magic Cards | /felicitari-personalizate | /en/greeting-card-maker |
| Magic Digital Experiences | Biblioteca de mesaje | /biblioteca-mesaje | /en/message-library |
| Pagini editoriale premium | Cadou de departe | /cadouri-din-strainatate | /en/send-a-gift-to-romania |
| Pagini editoriale premium | Cadouri pentru echipe și evenimente | /cadouri-corporate | /en/corporate-gifts |
| Pagini editoriale premium | Arhiva Cutiuței Magice | /arhiva-colectiilor | /en/collection-archive |
| Jurnalul Cutiuței | Blog și articole | /jurnal și /jurnal/<slug> | /en/journal și /en/journal/<slug> |

Acestea sunt adrese propuse în planuri, nu pagini funcționale confirmate. Jurnalul propune șase articole complete bilingve și șapte ciorne editoriale, fără mutarea articolelor existente.

## Sursele originale

Planurile complete sunt în `.lovable/plan/` în această bază. Versiuni istorice lizibile:

- `git show 0423e7c:.lovable/plan.md` — Magic Digital Experiences.
- `git show 2f5f1fd:.lovable/plan.md` — Pagini editoriale premium.
- `git show 125604f:.lovable/plan.md` — Jurnalul Cutiuței.

## Blocaj verificat pentru previzualizări

Proiectul real, consemnat anterior în documentația repository-ului, este Cutiuța Magică Shop `cb4273cc-000c-434a-b541-ff8d5a6ddff8`, workspace Avyron Development. Conectorul Lovable disponibil în această sesiune este pe alt workspace; get_project pentru ID-ul exact răspunde project_not_found / acces indisponibil. Nu se creează un proiect înlocuitor și nu se modifică alt cont.

În Opera nu exista un tab Lovable în inventarul inițial. Deschiderea editorului a expirat, apoi conexiunea browserului a devenit indisponibilă. Nu putem confirma în această rundă existența sau conținutul drafturilor private din editor. Nu declarăm că s-au pierdut; accesul lor rămâne de verificat când conexiunea revine ori printr-un PR/export al drafturilor originale.

## Puncte pentru integrarea ulterioară

- Preluăm întâi sursa reală a drafturilor; evităm recrearea unei implementări deja existente dar nevizibile.
- Reconciliem cu baza actuală SAMEDAY/facturare și păstrăm fluxurile comerciale.
- Planul Jurnalului mai numește melodia Pisicuță și Lună La Vie en Rose. Denumirea actuală a produsului este You Are My Sunshine, înregistrarea păstrată. Corectăm conținutul nou la integrare, fără rescrierea documentelor istorice.
- Evităm un blog duplicat față de /articole; stabilim relația editorială și canonicalele înainte de publicare.
- Nu integrăm automat modificări de URL propuse doar de Lovable; le evaluăm cu structura SEO existentă și preferințele administratorului.
- Verificăm datele reale, prețurile, disponibilitatea, CTA, traducerile, consimțământul pentru tracking, performanța și accesibilitatea.
- Pagini noi în previzualizare/noindex până la aprobarea lotului; fără modificări DNS, sitemap, IndexNow, GSC sau producție acum.

## Starea acestei runde

Audit read-only și documentare locală. Nicio implementare vizuală nouă, nicio migrare, push, merge, deploy sau schimbare de date în producție. Testele comerciale nu se rerulează pentru această documentare; suita completă se rulează după modificările efective.

## Actualizare 21 decembrie — acces recuperat la drafturile originale

Opera a deschis proiectul real Cutiuța Magică Shop în workspace Avyron Development. Selectorul Lovable confirmă trei drafturi distincte, toate cu actualizări ale bazei comune disponibile. Rutele și starea au fost confirmate din paginile randate, nu doar din mesajele Lovable.

| Draft | Ramură internă Lovable | Commit de previzualizare | Rezultat observat |
| --- | --- | --- | --- |
| Pagini editoriale premium | `thr_x0wn5ax6icfn` | `9003c5f7b42e9c279ea8b4d079a18764f98cc2f0` | Cadou de departe, Corporate și Arhiva se afișează, cu selector patru pași, previzualizare de capac și filtre. |
| Magic Digital Experiences | `thr_gqe231irextm` | `cbe4ae0898c6aab0f1782561f90dc46b75955cd7` | Cele patru rute apar în selector. Asistentul și Biblioteca returnează 404 în preview; exportul HTML anterior cu toate cele patru machete este accesibil. |
| Jurnalul Cutiuței | `thr_9lrdo6oeliyf` | `a9699f6ce794963e61f2fe1cfb164a6b41faf59e` | Hubul se afișează și listează cele șase articole și legături spre versiunea EN. |

Previzualizări exacte (necesită sesiunea Lovable autorizată, păstrează `__lovable_sha`):

- https://id-preview-2--cb4273cc-000c-434a-b541-ff8d5a6ddff8.lovable.app/cadouri-din-strainatate?__lovable_sha=9003c5f7b42e9c279ea8b4d079a18764f98cc2f0
- https://id-preview-2--cb4273cc-000c-434a-b541-ff8d5a6ddff8.lovable.app/cadouri-corporate?__lovable_sha=9003c5f7b42e9c279ea8b4d079a18764f98cc2f0
- https://id-preview-2--cb4273cc-000c-434a-b541-ff8d5a6ddff8.lovable.app/arhiva-colectiilor?__lovable_sha=9003c5f7b42e9c279ea8b4d079a18764f98cc2f0
- https://id-preview-3--cb4273cc-000c-434a-b541-ff8d5a6ddff8.lovable.app/jurnal?__lovable_sha=a9699f6ce794963e61f2fe1cfb164a6b41faf59e
- Machetele interactive originale, RO/EN: `/Users/niss/Downloads/magic-digital-experiences-machete.html`. Fișierul de 337600 bytes este exportat prin butonul Download din Lovable, autonom, fără linkuri către resurse externe. Reprezintă machetele anterioare refinarilor, nu implementarea finală a celor patru instrumente.

### Verificare export

Mesajele Lovable afirmă că implementările sunt în ramurile separate; GitHub remote confirmă însă că `thr_x0wn5ax6icfn` lipsește, `thr_gqe231irextm` este la `b621e4e`, iar `thr_9lrdo6oeliyf` la `1c82e6e`. Fetch după SHA editorial `9003c5f...` a fost refuzat de origin (`not our ref`). Butonul Developer → Git → Download codebase a descărcat `/Users/niss/Downloads/cutiutamagica.zip`, 1891 fișiere, dar verificarea listei din ZIP confirmă arhiva ramurii principale, fără codul drafturilor. Nu se folosește arhiva pentru suprascrierea worktree-ului. Nu s-au efectuat push, acceptare draft, actualizare bază de draft, merge sau publicare.

### Primele puncte concrete de rafinare

- Actualizarea denumirii melodiei Pisicuță și Lună atât în editorial cât și în Jurnal; drafturile afișează încă La Vie en Rose. Preluarea catalogului real pentru Arhivă, care afișează explicit date demonstrative și numai șapte modele.
- Corporate: corectarea textelor interne de evaluare înainte de lansare, designul și proporțiile configuratorului de capac, validarea metodei de transmitere a fișierului și necesarului de ofertare. În preview logo-ul este local, iar oferta se deschide pe WhatsApp/e-mail; nu transmite fișierul automat.
- Cadou de departe: simplificarea textelor și traseului de comandă, păstrarea metodelor de plată reale și a destinatarului din România.
- Jurnal: compatibilitatea cu articolele existente, coerență antet/subsol, imagini și fapte verificate, evitare suprapuneri pe mobil, canonical/hreflang și integrare în navigație la final.
- Magic: întâi remedierea accesului în mediul de evaluare la cele patru rute, apoi verificarea conținutului, recomandării din catalog și exporturilor. Nu activa Lovable Cloud/AI sau comutatoare comerciale din producție pentru a rezolva previzualizarea.

Patru pagini și machetele interactive au fost lăsate deschise în Opera pentru evaluarea administratorului. Rafinările de cod așteaptă exportul original al drafturilor sau preluarea controlată din editor, plus observațiile vizuale ale administratorului. Versiunea actuală de producție rămâne `1415368`, fără publicări în această rundă.

Centrul de evaluare este pornit local la `http://127.0.0.1:8099/`, cu linkuri către cele patru pagini Lovable verificate și machetele interactive originale. Fișierele de prezentare sunt în directorul separat `preview-review` de lângă worktree, servite exclusiv pe loopback. Navigarea între cele patru machete a fost verificată în Opera. Acesta este un index de evaluare, nu o implementare nouă a magazinului.

## Recuperarea exporturilor originale · 21 decembrie

Exportul complet a fost găsit în proiectul Lovable original, colecția **Export drafturi pentru Codex — 21 decembrie**. Cele trei ZIP-uri au fost descărcate din Opera împreună în `/Users/niss/Downloads/Export drafturi pentru Codex — 21 decembrie.zip` (515 MiB). Atașamentele utilizatorului au conținut manifestul, instrucțiunile și scriptul de reconstrucție; fișierele ZIP originale din colecție au făcut inutilă reconstrucția celor 62 de părți. Toate cele trei hashuri SHA-256 coincid exact cu manifestul utilizatorului; verificarea CRC a trecut integral. Arhivele și directoarele extrase sunt păstrate separat în `/Users/niss/.codex/worktrees/lovable-refinement-20261220/lovable-originals`.

| Lot | Bază Git verificată | Vârf indicat în Lovable | Fișiere noi / modificate | Conținut |
| --- | --- | --- | --- | --- |
| Magic Digital Experiences | `4b635e7` | `cbe4ae0` | 51 / 5 | 4 instrumente, RO/EN, componente React, logică recomandare, corpus, export felicitări și imagini |
| Pagini editoriale premium | `c41640c` | `9003c5f` | 58 / 6 | 3 pagini RO/EN, configurator capac, filtre, imagini responsive și centru local de evaluare |
| Jurnalul Cutiuței | `d4be5dc` | `a9699f6` | 35 / 3 | Hub RO/EN, 6 articole bilingve, CSS, imagini și logica de navigare |

Compararea se bazează pe hashurile Git ale fiecărui fișier din arhivă și ale bazei indicate; niciun fișier urmărit în baza fiecărui draft nu lipsește. Toate cele trei baze sunt strămoși ai branchului nostru. Commiturile de vârf nu sunt disponibile pe remote, însă codul lor este recuperat în arhivele verificate. `package-lock.json` este identic în toate cele trei și în worktree-ul actual. Cele 47 teste dedicate din exporturile reale au trecut (Magic 20, Editorial 8, Jurnal 19). Referința GitHub curentă este `261443c`, care adaugă doar documentația despre export; nu conține implementările. Commitul local GSC `6176838` rămâne păstrat.

### Integrarea în etapa următoare

- Importăm doar modificările calculate față de fiecare bază, inclusiv imaginile originale. Regenerăm `src/routeTree.gen.ts` comun după integrarea rutelor; nu suprascriem fișierul generat cu câte o variantă de draft. Reconciliem explicit `src/lib/store-languages.ts` din Magic cu aliasul EN adăugat în `6176838` și cu politica existentă.
- Rulăm rafinările pe cele trei loturi în aceeași ramură de lucru. Menținem jurnalul deciziilor; păstrăm paginile neindexate până la aprobarea finală. Corectăm conținutul despre Pisicuță și Lună, catalogul demonstrativ, datele comerciale și integrarea editorială cu `/articole`.
- Verificăm funcțiile interactive cu date locale, inclusiv recomandările și starea disponibilității, GDPR/tracking, accesibilitatea, prețurile și linkurile. Niciun draft privat nu este împins pe GitHub; niciun merge sau deploy în producție în etapa aceasta.

### Previzualizare efectivă a exporturilor

Toate cele trei builduri de producție au trecut în directoarele de evaluare separate. Fiecare a fost pornit cu un Worker exclusiv local, cu propriile copii ale catalogului sintetic și bindinguri D1/KV/R2 de test, fără integrări live. Verificarea HTTP a confirmat **28/28 adrese de conținut RO/EN** (8 instrumente, 6 editoriale, 14 Jurnal, incluzând huburile), fiecare cu HTTP 200, titlu, H1 și `noindex`. A 29-a adresă menționată în handofful Lovable este centrul tehnic de evaluare din Vite, nu o pagină de conținut; buildul local folosește un index dedicat echivalent pentru navigare.

Chrome desktop 1440×900 și WebKit iPhone 13: cele opt pagini principale în română au fost randate (16 evaluări), toate HTTP 200, fără depășire orizontală și fără erori JavaScript observate. Sunt păstrate capturile desktop/mobil și rezultatele `verified-routes.json`, `rendered-routes.json` în directorul local `preview-review`. Testele nu includ o validare completă a tuturor operațiunilor comerciale sau exporturilor de fișiere – acestea vor face parte din rafinare.

Centrul de evaluare a fost actualizat la `http://127.0.0.1:8099/`, deschis și verificat în Opera. Linkuri către rutele reale din buildurile locale: Magic `8184`, Editorial `8182`, Jurnal `8183`. Serverele ascultă exclusiv pe loopback; pentru telefon există capturi în centru, dar un telefon fizic nu poate accesa loopback-ul Macului. Nicio rută sau resursă nouă nu a fost publicată. Punctul comun de lucru rămâne branchul local `codex/lovable-refinement-20261220`, HEAD `6176838`.

## Rafinarea Jurnalului — pregătită local

Importul selectiv al diferențelor Lovable pentru Jurnal este integrat în ramura de lucru, fără celelalte două loturi. Jurnalul are hero tematic propriu, recomandarea Winter Is Coming extinsă (Casa Stark, Winterfell, deviza și simbolurile verificate), trei articole recente, teme de explorat și CTA contextual final. Cele șase texte RO/EN sunt revizuite, melodia Pisicuță și Lună este corectată, iar CTA-ul de produs citește catalogul existent. Subsolul editorial reutilizează identitatea și logo-ul Avyron, cu legături concise și fără cele trei bannere comerciale. Meniul utilizatorului și subsolul magazinului includ Jurnalul. Artefactele de evaluare sunt în `preview-review/captures`, iar pagina Jurnalului rafinată răspunde la `http://127.0.0.1:8183/jurnal` și `/en/journal`. Vezi [documentația Jurnalului](../journal/JURNALUL_CUTIUTEI.md). Remedierile GSC anterioare rămân în același branch; toate rutele noi sunt încă noindex până la lansarea comună autorizată.

## Rafinare Cadouri din străinătate

Pagina din exportul premium a fost integrată în ramura locală cumulativă. Modul comercial `gift_direct` reutilizează Stripe, cotațiile de transport, D1, catalogul și configuratorul de atelier; migrarea 144 adaugă felicitarea facturabilă și fișa cadoului preia mesajele criptate. Rute RO/EN cu noindex până la lansare. Vezi `docs/gift-abroad/CADOURI_DIN_STRAINATATE.md` pentru detalii, verificări, limitări fizice și pașii de publicare. Nicio modificare live în această etapă.

## Arhiva colecțiilor — rafinare integrată

Arhiva refăcută în același worktree, cu rutele `/arhiva-colectiilor` și `/en/collection-archive`, trei capitole imediat după hero, patru ediții istorice reconstituite după fotografiile administratorului și două săli alimentate de catalogul public actual. Decorurile și fotografiile au variante WebP dimensionate până la 3840 px, cu originalele generate păstrate. Au fost verificate local datele SSR și cele 7 produse publice actuale (5 disponibile, 2 în pregătire). Detalii și pași pentru publicarea ulterioară în `docs/collection-archive/ARHIVA_COLECTIILOR.md`. Pagina rămâne în lotul de evaluare până la publicarea comună autorizată.

## Produs nou — Can’t Help Falling in Love

Administratorul a confirmat 10 exemplare în stoc și prețul anterior practicat de 145 lei, pentru lansarea la 119 lei. Migrarea D1 145, imaginile, pagina RO/EN, colecția 02, ghidurile, feed-ul și sitemapul sunt integrate în același lot; audio rămâne dezactivat. Colecția actuală din Arhivă va afișa automat și acest model. Documentul `docs/catalog/FALLING_IN_LOVE.md` consemnează toate detaliile, inclusiv codurile, sursa dimensiunilor și verificările pre-publicare.

## Verificare cumulativă înainte de lansare

Lotul rafinat este pregătit în aceeași ramură pentru publicarea ulterioară controlată. Jurnalul, Cadou de departe și Arhiva au semnale canonice bilingve, sunt incluse în registrele publice de descoperire, iar navigarea, meniurile și subsolurile folosesc structura contextului de pagină. Mediul izolat transmite în continuare antetul noindex. Control Manager Admin include secțiunea Pagini și experiențe, cu agregate D1, clickuri consimțite, comenzi din fluxul de cadouri și monitorizare tehnică. Contul clientului include acces către experiențe și comenzi cadou. Schema locală 147 adaugă măsurarea navigării și metadatele imaginilor generate ale modelului nou. [Raportul de verificare](../qa/2026-12-21-cumulative-release-readiness.md).
