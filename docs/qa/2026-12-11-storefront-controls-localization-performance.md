# 11 decembrie 2026 — controale publice, traduceri și fluiditate

## Stare și integrare

Implementare locală pe `codex/landing-layout-20261211`, peste `de5a91c` și baza remote `af94472`. Referința remote a fost reverificată la final și este neschimbată. Fără push, merge, deploy, migrare remote, DNS, servicii plătite sau modificări comerciale. Worktree-ul inițial cu modificări de marketing a rămas neatins. Publicarea se păstrează pentru lotul final, conform instrucțiunii administratorului.

La integrarea finală trebuie reconciliate separat și commiturile locale `1cfe84e` și `908b4b9` de pe `codex/workers-usage-20261211`. Nu sunt incluse implicit în această ramură. Nu executa `scripts/release-api.mjs` ca test local.

## Comportament implementat

- O singură coloană publică: coș sus, asistent la mijloc, WhatsApp jos. Aceleași diametre de 48px mobil / 52px desktop, distanțe constante și safe-area. Pe produs, coloana urcă deasupra barei mobile de cumpărare. Panourile deschise și paginile private/checkout păstrează regulile contextuale existente.
- Eliminat butonul separat de telefon, panoul mare de coș, mesajul de recuperare și notificarea vizuală la adăugare. Numărul produselor apare pe butonul compact; coșul folosește MiniCart existent și rămâne accesibil din meniu/subsol. Erorile de cantitate rămân vizibile.
- Asistentul nu suprapune cereri de actualizare. Următoarea cerere este programată după finalizarea celei curente; pagina ascunsă suspendă actualizările, iar închiderea anulează cererea și temporizatorul.
- Caruselul hero face tranziții de opacitate de 850ms, pregătește imaginea următoare înainte de schimbare și oprește rotația în afara ecranului sau când fila este ascunsă. Intervalul este 4,8s pe dispozitive performante / 7,2s în modul echilibrat. Modul minimal și preferința reduced-motion rămân respectate. Caruselele Embla au tranziție interpolată, cu durată zero pentru reduced-motion.
- Metadatele audio publice se reutilizează cinci minute fără refetch la focus. Nu se cachează astfel prețuri, stocuri, comenzi sau fotografii private.
- Traducerea dicționarului este inițializată înainte de SSR, inclusiv când routerul pornește fără contextul cererii. Linkurile EN sunt evaluate în contextul curent. Textele noi de coș, WhatsApp, favorite și erori au traduceri. Se păstrează paginile existente și selecția de rute relevante, fără pagini comerciale paralele.
- Două fonturi existente necesare titlului hero sunt preîncărcate numai pe homepage. Previn schimbarea numărului de rânduri după încărcare. CSS-ul global nefolosit pentru vechile notificări a fost eliminat.

## SEO și GSC — verificare separată

Auditul public `npm run seo:audit:live`: 52 URL-uri sitemap, 7 produse, 5 produse merchant, 74 imagini, 8 pictograme, zero pagini orfane și zero probleme detectate. Trei URL-uri invalide istorice răspund intenționat cu 404. Au fost verificate canonical, metadata și structura publică. Homepage RO/EN au data actualizării în sitemap aliniată modificării curente.

În compilarea locală au fost inspectate șase pagini principale EN și o fișă de produs: titlu, H1, lang, canonical, alternate și textul din DOM. Textele românești rămase sunt numele brandului și autonimul „Română”. Checkoutul/contul și paginile nerelevante pentru traducere păstrează structura aprobată. Dicționarul acoperă câmpurile relevante ale catalogului public actual.

GSC, consultat la 11 decembrie, raport de indexare actualizat la 7 decembrie: 39 pagini indexate, 8 excluse. Excluderile verificate sunt trei URL-uri malformate cu 404, două redirecționări, contul noindex, căutarea cu canonical și favicon.ico accesat ca pagină. Nu se elimină protecțiile corecte doar pentru a reduce numărul excluderilor. Date structurate: Product 2 valide, Merchant 2 valide, Breadcrumb 5 valide, Review 3 valide, fără elemente invalide în rapoartele consultate.

`sitemap.xml` este public HTTP 200 / application/xml și conține un index XML valid. În GSC păstra eroarea „Couldn't fetch”. A fost retrimis o singură dată, Google a confirmat acceptarea trimiterii la 11 decembrie, însă noua citire reușită NU este confirmată. Cele trei sitemaps copil și sitemap.txt aveau status Success. Nu este justificată o schimbare DNS sau blocarea crawlerelor pe această dovadă. Reverifică fetchul după procesarea Google; acceptarea trimiterii nu dovedește indexarea.

Referință pentru pagini localizate: https://developers.google.com/search/docs/specialty/international/localized-versions

## Validare software și browser

- Typecheck, lint, build, build producție, verificatorul buildului și `cf:deploy:dry`: trecute. Dry-run nu publică.
- Suita completă: 96 fișiere, 589 teste trecute, cu maximum doi workers și timeout 30s. Ulterior s-au adăugat două preloaduri de font și trei traduceri de erori; typecheck/lint/dry-run au fost reluate, iar testele țintite pentru limbă/rețea au trecut: 4 fișiere, 15 teste.
- `scripts/test-storefront-controls.mjs`: geometria celor trei controale, cantitate/coș, Escape, asistent, EN, linkuri, produs, overflow și erori JS. Desktop 1440px, telefoane 390/360px, dispozitiv slab simulat și WebKit. Necesită executabilele Playwright instalate; poate primi `PLAYWRIGHT_CHROMIUM_EXECUTABLE`, `PLAYWRIGHT_WEBKIT_EXECUTABLE`, `STOREFRONT_PREVIEW`.
- `scripts/test-chat-polling.mjs`: răspunsuri GET simulate local cu întârziere 3,5s, maximum o cerere simultană; ascunderea/închiderea opresc actualizările. Nu creează conversații sau mesaje reale.
- Verificare motion în compilarea locală: hero se rotește, se oprește offscreen, caruselul secțiunii interpolează poziția (șase transformări distincte), zero erori JS. Fixture-ul suplimentar temporar a fost restaurat în baza locală.
- Capturi și rezultate locale: `.local-artifacts/storefront-controls/`, `.local-artifacts/english-audit.json`, `.local-artifacts/carousel-motion.json`. Acestea nu conțin date de client și nu sunt incluse în Git.

## Măsurare comparabilă de performanță

Chromium izolat prin Playwright/CDP; compilare înainte `de5a91c` și compilare curentă; aceleași fixtures locale, viewport 390×844, CPU 4×, latență 150ms și download 1,6Mbps. O singură rulare rece per rută și variantă, observată până la șase secunde după load. Nu reprezintă Lighthouse, INP sau statistici reale de producție. Încercările cu răspuns 500 ale previewului înainte de pregătirea D1 au fost eliminate din comparație.

| Rută  | FCP înainte / după | LCP înainte / după | CLS înainte / după |
| ----- | ------------------ | ------------------ | ------------------ |
| `/`   | 3,896 / 3,196 s    | 4,152 / 3,612 s    | 0 / 0,0007         |
| `/en` | 3,472 / 3,268 s    | 3,520 / 3,496 s    | 0,0967 / 0,0055    |

CSS principal comprimat: 86.660 → 85.421 bytes, economie 1.239 bytes. EN folosea deja foaia home redusă în baseline; nu se atribuie acestei schimbări o economie suplimentară fictivă. Timpul cumulat peste 50ms al taskurilor a fost 1.193 → 773ms RO și 776 → 810ms EN; variația EN nu dovedește progres. Principala remediere măsurată este stabilitatea titlului EN. Sunt necesare rulări repetate și verificare live după publicarea autorizată. GSC nu oferea date CWV de teren.

## Previzualizare, limite și rollback

Preview compilat: http://127.0.0.1:8107, exclusiv date locale de test, fără integrări comerciale sau comenzi reale. Nu reprezintă staging public. Nu au fost testate în această rundă plata reală, AWB, autentificarea administrativă sau un iPhone fizic. WebKit automat nu înlocuiește testul pe iPhone.

Nu există migrații ori configurare externă necesară pentru acest lot. La publicarea finală: reconciliază ramurile locale, verifică destinația și CI pe commitul exact, rulează verificările publice RO/EN și controalele pe mobil, verifică separat sitemapul în GSC. Rollback: revenire la commitul anterior al frontendului; nu sunt schimbări de date de inversat. Păstrează toate corecțiile independente de stoc/livrare și lotul Workers.
