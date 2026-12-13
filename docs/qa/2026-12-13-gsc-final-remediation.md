# GSC: audit complet, metadate și publicare finală

Bază `1e81b94`, ramură `codex/gsc-final-remediation`. Audit direct în Opera pentru proprietățile de domeniu și prefix HTTPS, comparat cu HTTP/HTML public, D1 read-only și regulile Google. Stările de mai jos sunt observații; receipt-ul PR-ului consemnează publicarea și retrimiterea finale.

## Starea Google constatată

| Raport | Constatare | Acțiune / interpretare |
| --- | --- | --- |
| Indexare domeniu / HTTPS | 39 indexate; 8 / 7 excluse, date din 7 decembrie | Rapoarte suprapuse, nu două magazine. Nu se însumează și nu se șterg proprietăți. |
| 404, 3 URL-uri | `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&` | URL-uri invalide, fără produse reale. Păstrăm 404 și eliminarea din index, nu redirecturi fictive către homepage. Auditul site-ului nu găsește trimiteri interne defecte. |
| Redirecturi | `/$` și HTTP homepage (numai domeniu) | Se verifică destinațiile canonice; URL-urile finale sunt cele indexabile. |
| noindex, 1 | `/cont?mod=creare` | Protecție intenționată a contului, păstrată. |
| Canonical alternativ, 1 | `/produse?q={search_term_string}` | `/produse` rămâne canonical; nu se indexează toate căutările. |
| Accesată, neindexată, 1 | `/favicon.ico` | Resursă imagine, nu pagină comercială. Nu se solicită indexarea faviconului ca pagină HTML. |
| Descoperite, neindexate | 0 | Nicio problemă activă în raport. |
| Sitemapuri | core 15, produse 14, ghiduri 23, text 52: **Succes** în ambele proprietăți | Cele 52 URL-uri canonice sunt descoperibile. `sitemap.xml` apare încă Necunoscut / Nu s-a putut prelua. |
| Test LIVE Google sitemap.xml | 13 decembrie, 17:12:43: crawl permis Da, preluare **Reușit**, URL disponibil | Google efectiv poate prelua fișierul. XML-ul și cele trei referințe sunt valide, HTTP 200 cu MIME XML. Nu confundăm aceasta cu procesarea reușită a raportului sitemap; se retrimite după publicare și se consemnează starea efectivă. |
| Product snippets | 0 nevalide, 2 valide; rating/review lipsă pe Pisicuță și Lună RO/EN | Câmpuri opționale. Produsul nu are recenzii aprobate; nu se fabrică evaluări și nu se mută recenziile altui model. |
| Merchant listings | 0 nevalide; retur, livrare, audience, description: **A reușit**, 0 afectate | Remedierile existente se păstrează; nu sunt patru erori încă active. |
| Breadcrumbs | 5 valide, 0 nevalide | Fără probleme raportate. |
| Review snippets | 0 nevalide, 0 valide | Google nu a raportat încă elementele reale din paginile celorlalte produse. |
| HTTPS | 12 HTTPS, 0 non-HTTPS problematice | Fără probleme în ultimele 90 zile. |
| Core Web Vitals | Date insuficiente mobil / desktop | Nu se inventează rezultate CrUX sau scoruri de performanță. |
| Acțiuni manuale / securitate | Nicio problemă detectată | Nu se slăbesc protecțiile Cloudflare. |
| Robots / gazdă | Fișiere robots valide; DNS și robots acceptabile; conectivitate acceptabilă acum, probleme în trecut | 1.423 cereri / 90 zile, 261 ms medie, 97% HTTP 200. Nu se prezintă incidentul istoric drept blocaj actual. |
| Eliminări, conținut învechit, SafeSearch | Nicio solicitare în ultimele 6 luni | Nu se trimit eliminări pentru pagini comerciale valide. |
| Linkuri | 332 interne, 5 externe în raport | Auditul HTML curent: 52 URL-uri, 0 orfane, 0 linkuri interne defecte. |
| Performanță | 52 clicuri / 790 afișări / 3 luni; Insights 45 / 651 în 28 zile; AI 20 / 106 în 3 luni | Ferestre diferite; nu se însumează. Personalizarea generează deja vizite și rămâne indexabilă, cu starea comercială În curând păstrată. |
| Merchant Center | Feed oficial: 5 produse, atribute recunoscute, fără erori de fișier. Cont: Denaturarea adevărului, examinare în curs din 12 decembrie | Nu se pretinde aprobare și nu se trimite contestație duplicată. Decizia contului aparține Google. |

## Îmbunătățiri în cod

- Product JSON-LD declară explicit limba RO/EN și omite `review` când nu există recenzii eligibile, în loc de `review: []`.
- Sumarul recenziilor separă evaluările colectate direct (store + guest/account) de cele importate. Aceleași două interogări SQL, fără interogări suplimentare, tabele sau API-uri duplicate. Importurile rămân vizibile cu sursa lor, dar nu intră în aggregateRating pentru Google.
- Recenziile native aprobate includ data reală a publicării (numai ziua, fără timestamp precis). Nu sunt publicate e-mailuri ori note de moderare. Când există surse mixte, componenta arată separat media nativă, astfel încât valoarea structurată să fie vizibilă în pagină.
- D1 producție read-only: Winter Is Coming are 2 recenzii native aprobate, Harry Potter 1, media 5; Pisicuță și Lună nu are evaluări aprobate. Nu s-au creat, aprobat sau modificat recenzii în producție.
- `lastmod` reflectă schimbarea reală din 13 decembrie a landingului și a metadatelor produselor. Core XML și generatorul comun sunt verificate pentru aceleași date. Cache-ul sitemapurilor trece la cheia v6, pentru a publica imediat metadatele noi, păstrând mecanismele de fallback.

Fără migrări, modificări de preț/stoc/comenzi, servicii cu plată, DNS/DNSSEC, publicări sociale sau mesaje către clienți. Configuratorul, 3D, audiția și loading screens nu sunt schimbate. Toate modificările UI și de coș din PR #148–#150 sunt incluse prin baza actuală, nu prin reintegrarea unor ramuri istorice.

## Verificări și continuitate

Baseline public: `npm run seo:audit:live`, 52 URL-uri, 14 oferte RO/EN, 74 imagini, 8 iconuri, 0 probleme; lipsa evaluărilor este raportată separat ca informare opțională. `audit-domain-recovery.mjs`: 10 verificări, 0 probleme. Răspunsurile sitemap/robots pentru UA normal și declarat Googlebot sunt în `.local-artifacts/gsc-final/headers.json`; proba Google LIVE este independentă de acel User-Agent declarat.

Teste semnificative: recenzii aprobate/pending/importate în SQLite real, păstrarea atribuirii sursei și a datelor private, schema fără evaluări inventate, agregate native complete (independent de paginare), sitemap static/dinamic sincronizat, cache valid/corupt/fallback. Se rulează typecheck, toate testele, lint, build, dry-run, regresia publică desktop/320/WebKit și coș/checkout fără trimitere. Probe și capturi locale în `.local-artifacts/gsc-final/`. Rezultatele efective sunt în receipt-ul PR-ului.

Rollback: versiunea Worker anterioară; fără rollback D1, deoarece schema nu se modifică. Nu se reintroduc date comerciale din fixture-uri locale și nu se consideră rezolvate deciziile Google doar pentru că un deploy a trecut.

## Reguli Google consultate

[Product snippets](https://developers.google.com/search/docs/appearance/structured-data/product-snippet): offers este suficient pentru eligibilitate; review și aggregateRating pot genera avertismente opționale. [Review snippets](https://developers.google.com/search/docs/appearance/structured-data/review-snippet/): fără evaluări fabricate/agregate de pe alte site-uri; valorile trebuie să fie vizibile. [Raportul sitemap](https://support.google.com/webmasters/answer/7451001): preluarea fișierului, procesarea sitemapului și indexarea paginilor sunt stări distincte.
