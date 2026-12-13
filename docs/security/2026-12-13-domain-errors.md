# Domeniu canonic, pagini de eroare și protecții — 13 decembrie 2026

Bază `f866235`, ramură `codex/domain-errors-security-20261213`. Magazinul păstrează Workerul, D1/R2/KV/Queue proprii, schema 116 și toate schimbările comerciale publicate. Fără migrații, comenzi, plăți sau mesaje reale prin QA. Receipt-ul PR-ului este dovada reviziei și publicării finale.

## Domeniu și Cloudflare

- Adresa oficială: `https://cutiutamagica.eu/`. Navigarea GET/HEAD de pe HTTP sau www merge într-un singur pas, prin **301**, cu aceeași cale și aceiași parametri. Cererile care trimit date folosesc **308**, pentru a păstra metoda și corpul. Nu se transformă paginile lipsă în redirecturi către homepage.
- Regula existentă `aaaa5e3ce8d14e65b69436fb68dce2cd` este adaptată la 301 GET/HEAD. Sunt adăugate regulile `1108566a4e88471da504641aa88f0b42` și `b05e78b5767d4a998884ba6d56419913`: canonicalizare 308 pentru celelalte metode și HTTP→HTTPS 308 pentru API/dashboard. Domeniile de e-mail nu intră în regulile web.
- Subdomeniile `api` și `app`, domeniul principal și www sunt proxiate către `cutiuta-magica-store`. API-ul își păstrează răspunsurile JSON și aliasurile v1; dashboardul își păstrează autentificarea și autorizarea existente. Rutele publice de pe app sunt trimise către magazin. workers.dev permite numai callbackurile istorice de plată semnate și respinge celelalte cereri conform politicii existente.
- Nameservere unice la Hostico și în .eu: `dara.ns.cloudflare.com`, `otto.ns.cloudflare.com`. Două nameservere și mai multe adrese anycast sunt redundanță, nu două magazine. Nu există un origin web Lovable concurent în DNS. Înregistrările TXT de verificare Lovable nu direcționează trafic; nu sunt șterse fără identificarea dependențelor.
- SSL: **Full (strict)**, minimum **TLS 1.2**, TLS 1.3 activ; certificate active pentru apex/www/api/app. Always Use HTTPS global rămâne oprit pentru a evita dublarea regulilor și lanțurile www; regulile explicite asigură redirecturile. HSTS și antetele de securitate ale Workerului rămân active.
- CAA explicit `0 issue "pki.goog; cansignhttpexchanges=yes"`. DNS public/autoritar confirmă și autoritățile de rezervă adăugate automat de Cloudflare (10 valori issue/issuewild în total). Nu sunt eliminate certificate sau fallbackuri.
- Regula WAF existentă `052d6ed6bef24fa3982bd75fc1d52b32` păstrează wp-login/.env/xmlrpc și adaugă sonde `.git`, wp-admin/wp-includes, phpMyAdmin și PHPUnit. HTTP 403 verificat pe aceste căi; catalogul, health și sitemapul rămân 200. Nu se blochează țări ori User-Agent-uri generale.
- Rate limit `282e1c325b914efdb3276c755e812766`: maximum 30 POST în 10 secunde/IP către `/_serverFn/`, blocare 10 secunde, pentru apex/www/app. Nu include webhookuri, API-ul comercial, imaginile sau navigarea. Limitele aplicației pentru autentificare rămân active. Nu s-au produs rafale reale de autentificare pentru QA.

## robots.txt fără excepție de canonicalizare

Politica de crawl existentă (Content-Signal și lista agenților pentru antrenare) este păstrată în `public/robots.txt`, împreună cu sitemapurile canonice. După publicarea acestui fișier, Bot Preference Sync este oprit ca **injectare de document**, iar excepția robots este eliminată din regula 301. Politica publică rămâne echivalentă; WAF/protecțiile pentru boți nu sunt dezactivate. Ordinea este obligatorie: fișier public verificat → oprire injectare → redirect fără excepție. Astfel, variantele HTTP/www de robots au 301 către documentul real 200 de pe domeniul oficial. `scripts/audit-canonical-redirects.mjs` verifică 21 combinații și GET/HEAD cu două User-Agent-uri pentru sitemap.

## Pagini de eroare și scenarii fără conexiune

- Catalog comun de texte RO/EN pentru 400, 401, 403, 404, 405, 408, 410, 413, 415, 421, 422, 429, 500, 501, 502, 503 și 504; alte 4xx/5xx primesc text sigur, păstrând codul exact.
- Același design de atelier în rendererul Worker, limitele React și documentele offline: fundal CSS, desen vectorial, fonturi de sistem, focus vizibil, butoane de minimum 44 px și suport reduced motion. Fără imagini/fonturi externe, WebGL, biblioteci noi, bucle de animație sau scripturi în fallbackul HTML.
- `src/server/document-errors.ts` se aplică numai navigării HTML GET/HEAD, exclude API/media/assets/server functions. Păstrează statusul, Retry-After, WWW-Authenticate, Allow și cookie-urile; elimină metadatele de corp devenite invalide. HEAD nu are corp. Răspunsurile API rămân JSON, inclusiv la excepții. Nu se expun stackuri, URL-uri/parametri ceruți ori date de client.
- Toate erorile Worker au `X-Robots-Tag: noindex, nofollow` și `private, no-store`. Fallbackul HTML are CSP restrictivă; nicio comandă nu este retransmisă automat. 401 oferă conectarea potrivită, 404 oferă colecția; erorile temporare oferă reîncercare și contactele publice.
- Service Worker existent extins: documentele de navigare rămân exclusiv network-only; doar cele două documente publice offline și assets sunt cache-uite. La pierderea rețelei se livrează ecranul static 503/no-store/noindex. Conturi, checkout, admin, API și date personale nu sunt persistate în cache. Înregistrarea publică este amânată cu 3,5 secunde față de primul render. Păstrăm comportamentul PWA administrativ existent.
- `scripts/generate-offline-pages.mjs` generează documentele RO/EN din aceeași sursă înainte de build. Schimbarea unui text trebuie urmată de build; nu se editează manual copiile generate.

## Limite reale și operațiuni rămase

1. **DNSSEC pending**: semnarea a fost pornită în Cloudflare. DS nu este încă publicat în .eu (confirmat prin Cloudflare DNS și Google DNS). Hostico identifică domeniul în contul corect, nameserverele coincid, dar nu oferă un formular DS. [Ciornă de solicitare, netrimisă](2026-12-13-hostico-dnssec-draft.txt). Nu se afirmă validare DNSSEC completă înaintea publicării DS și confirmării lanțului. Nu este necesară migrarea nameserverelor sau cumpărarea CloudDNS.
2. **Erorile generate înainte de Worker**: Cloudflare Custom Errors cer plan plătit; pagina DNS/TLS a browserului la prima accesare nu poate fi înlocuită de aplicație. Niciun upgrade nu a fost activat. Ecranul offline funcționează după prima înregistrare reușită a Service Workerului; nu ocolește DNSSEC/TLS/WAF. Erorile WAF/edge păstrează răspunsurile Cloudflare.
3. **E-mail**: MX, SPF, DKIM și bounce CNAME-urile sunt păstrate. DMARC existent este `p=none`; trecerea la carantină/reject necesită verificarea alinierii tuturor expeditorilor legitimi. Nu se blochează corespondența printr-o schimbare presupusă.
4. **Registrar lock**: Hostico afișează „Transfer Deblocat”. Acțiunea „Blochează” nu a produs o stare confirmată; nu se raportează domeniu blocat. Disponibilitatea blocării .eu trebuie clarificată cu registrarul, separat de DNSSEC.

## Sincronizare Lovable

Proiect real: `cb4273cc-000c-434a-b541-ff8d5a6ddff8`, Cutiuța Magică Shop, workspace Avyron Development în Opera. Conectorul disponibil este pe alt workspace, deci nu se modifică un proiect asemănător din acel cont. În Git din Lovable, ramura a fost schimbată din `main` (vechea versiune `1c82e6e`) în **`codex/cutiuta-cloudflare-final`**; panoul confirmă Connected/In sync. Nu se copiază infrastructura către Lovable și nu se schimbă DNS-ul de producție către lovable.app. Previzualizarea Lovable și publicarea Worker sunt stări distincte. La lucru ulterior, creați o ramură/draft și PR conform AGENTS; nu cereți AI-ului să editeze direct ramura de referință.

## Verificare și revenire

- Typecheck și lint; 633 teste complete trecute, apoi cele patru teste noi de confidențialitate offline au trecut împreună cu dispatch/renderer (18 scenarii). CI pe commitul final confirmă totalul final.
- 54 de ecrane locale RO/EN în Chromium 320/1440 și WebKit 390: cod real în harnessul localhost, text, încadrare, fără overflow ori resurse suplimentare. Nu există rută publică de injectare a erorilor.
- Preview Worker: 404 real RO/EN și întrerupere reală de rețea controlată în browser; desktop/telefon/WebKit confirmă 503 offline și numai cele două documente publice în cache. La simularea întreruperii, așteptați finalizarea cererilor inițiale înainte de offline pentru a separa diagnosticele de rețea ale WebKit.
- Journey desktop/iPhone: produs, coș persistent, validare checkout, autentificare și endpointuri private trecute, fără trimiterea unei comenzi. Security source check: 0 findings; build de producție, verificarea bindingurilor și dry-run trecute.
- Capturi/loguri locale în `.local-artifacts/domain-errors/` și `/tmp/cm-domain-*.log`. Rezultatele live și versiunea Worker sunt în receipt-ul PR-ului.
- Rollback Worker: versiunea anterioară `0582bf18-1305-4e51-8a3e-2ee6c7a1f9da`, fără restaurare DB. Atenție: dacă se revine la robots vechi, reactivați Bot Preference Sync și reintroduceți temporar excepția robots în redirect. CAA, TLS și WAF sunt setări externe independente de rollbackul codului; nu le resetați implicit. Înainte de anularea DNSSEC după publicarea DS, se scoate întâi DS de la registrar, conform procedurii Cloudflare.

Surse: [Redirect Rules](https://developers.cloudflare.com/rules/url-forwarding/single-redirects/settings/), [DNSSEC](https://developers.cloudflare.com/dns/dnssec/), [CAA](https://developers.cloudflare.com/ssl/edge-certificates/caa-records/), [Cloudflare Custom Errors](https://developers.cloudflare.com/rules/custom-errors/).

## Receipt și verificarea finală a rutelor statice

PR #146: sursă `51d79b5`, merge `c860577`, arbori identici `faba9cf62699ded6d73ba861bb03e1780fde13fd`. CI [49117329651](https://github.com/AvyronTech/cutiutamagica/actions/runs/49117329651): **637 teste / 99 fișiere**, typecheck, lint, npm audit (0 vulnerabilități), source security (0 findings), build și bindinguri trecute. Worker `c0bf54d5-e635-4615-bd1c-608c826fd85a`, schema 116.

Pe site: 21 redirecturi canonice și 4 verificări GET/HEAD/agent pentru sitemap trecute; robots, documentele offline și Service Workerul coincid SHA256 cu buildul. Bot Preference Sync este acum oprit numai ca injectare; robots HTTP/www are 301 fără excepție, iar politica existentă este păstrată. Desktop/telefon/WebKit: 404 RO/EN, offline 503 și cache numai cu HTML-ul public de fallback trecute. Journey desktop/iPhone trecut fără creare comandă.

Auditul după publicare a identificat normalizarea automată `.html` → adresa fără extensie. `_headers` acoperea redirectul, dar antetele CSP/noindex trebuiau declarate și pentru documentele finale `/offline` și `/offline-en`. Lotul `codex/offline-headers-audit-20261213` adaugă exclusiv aceste reguli și auditul read-only `scripts/audit-domain-recovery.mjs`; nu modifică runtime-ul JavaScript, schemele sau fluxurile comerciale. Receipt-ul PR-ului următor confirmă versiunea finală a metadatelor assets.

Lovable a primit vizibil commiturile și merge-ul **#146** în istoricul „Pushed from GitHub”; sincronizarea codului este astfel confirmată, nu doar selectată în setări. Actualizarea previzualizării a fost solicitată separat, fără publicare pe găzduirea Lovable. Domeniul secundar public lovable.app avea deja canonical către cutiutamagica.eu.

**Alertă separată, neconfirmată:** scanarea Lovable semnalează `USING (true)` pentru SELECT în `public.site_settings` („Public reads settings”) și `public.product_reviews` („Public reads reviews”). Acestea aparțin bazei PostgreSQL asociate proiectului Lovable; runtime-ul actual al magazinului folosește D1 și nu are client/migrări Supabase. Verificarea read-only a `pg_policies` din SQL editor a eșuat cu „Connection terminated due to connection timeout”. Nu se poate confirma sau exclude expunerea datelor acelei baze din această probă; alerta nu a fost ignorată ori bifată ca remediată. Nu s-au rulat Fix all/AI, activări de backend, modificări ale politicilor sau ștergeri. Este necesar acces funcțional la acea bază pentru a verifica datele intenționat publice și dependențele înainte de restrângerea politicilor.
