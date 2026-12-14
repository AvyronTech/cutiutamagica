# GSC și publicarea consolidată — 14 decembrie 2026

## Mandat confirmat

Administratorul a aprobat informarea Gift/Vote, înlocuirea voucherului recomandantului de 15 lei cu **30 de stele** și merge/deploy. Reducerea prietenului nu se schimbă. PR #166 include prin ancestry PR #165; migrări append-only 119–121. Nicio integrare plătită sau modificare DNS/DNSSEC; Recovery rămâne oprit.

## Audit GSC înainte de publicare

Proprietatea de domeniu `cutiutamagica.eu`, observată direct în Opera:

| Raport | Rezultat observat | Acțiune corectă |
|---|---|---|
| Fragmente de produse | 0 nevalide / 5 valide; `aggregateRating` și `review` lipsesc la 2 elemente | Verificare URL-uri și sursa recenziilor; fără date fabricate |
| Înregistrările comercianților | 0 nevalide / 5 valide; cele 4 probleme anterioare validate cu 0 elemente | Confirmare live după deploy |
| Căi de navigare | 0 nevalide / 8 valide | Păstrarea structurii |
| Fragmente de recenzii | 0 nevalide / 8 valide | Păstrarea moderării și datelor reale |
| HTTPS | 0 URL-uri non-HTTPS problematice | Păstrarea canonical și redirecturilor |
| Core Web Vitals | Date insuficiente, atât mobil cât și desktop | Nu se inventează scoruri CrUX |
| Acțiuni manuale / securitate | Nicio problemă detectată | Nicio eliminare sau cerere nejustificată |
| Eliminări | Nicio solicitare în ultimele 6 luni | Nu se elimină pagini comerciale valide |
| Setări / robots | Proprietar confirmat; toate robots valide; AI în Căutare inclus | Fără schimbări de proprietari sau permisiuni |
| Crawl | 1.460 cereri / 90 zile, 98% HTTP 200, răspuns mediu 259 ms | Resurse statice și cache păstrate |
| Starea gazdei | DNS și robots acceptabile; serverul a avut probleme în trecut, nu recent | Verificare publică curentă; fără schimbări DNS speculative |
| Indexare | 39 indexate / 21 excluse, 7 motive | Clasificare după comportamentul real, nu după culoarea raportului |
| Sitemap | Core/products/guides Succes; indexul principal încă „nu s-a putut prelua” | XML/antete/crawler și retrimitere după deploy; confirmarea primirii nu dovedește procesare |

### Exemple concrete de excluderi

404: `/cadouri/$ocazie`, `/produs-cutiuta-muzicala-{$slug}`, `/&`. Sunt URL-uri invalide, nu pagini comerciale dispărute. Se verifică lipsa lor din linkuri și sitemap; se păstrează 404 real, fără redirect către homepage care ar crea soft-404.

Discrepanță canonică: `/en`, raportată după crawlul din 9 decembrie. Versiunea EN curentă trebuie verificată pentru traducere reală, self-canonical, hreflang și lipsa redirecționării crawlerelor după limba dispozitivului. O validare nouă nu șterge imediat selecția istorică Google.

12 URL-uri descoperite, încă neindexate: pagini EN, inclusiv Delivery, How a Music Box Works, catalog și cele șapte produse publicate. Se verifică 200, conținut tradus, self-canonical, linkuri interne și sitemap; se solicită procesarea în limita oferită de Google. Nu există un mecanism de garantare a indexării.

## Verificare a întregului inventar

[Inventar JSON, fiecare URL](gsc-indexation-inventory.json): toate cele **53 URL-uri** canonice comparate cu cele **39 rânduri indexate** afișate integral în GSC. Cele 39 sunt exact paginile RO actuale; cele 14 EN rămân neconfirmate în raport. Nu se afirmă că toate paginile sunt indexate. Starea individuală a paginilor EN se verifică prin inspecție după deploy, iar rezultatul este consemnat fără a confunda eligibilitatea LIVE cu indexarea.

Proprietatea prefix `https://cutiutamagica.eu/` arată tot 39 indexate și 20 excluse; diferența de o excludere este URL-ul HTTP, inclus numai de proprietatea domeniu. Sunt perspective suprapuse ale aceluiași site, fără operațiune de „merge proprietăți”. Canonical și redirecturile rămân unificate la HTTPS fără www. În ambele, Merchant: 0 nevalide / 5 valide; Product: 0 nevalide / 5 valide și aceleași avertismente opționale. Nu se șterge nicio proprietate sau verificare.

Excluderi legitime identificate: `/cont?mod=creare` noindex; `/produse?q={search_term_string}` canonical spre catalog; `favicon.ico` nu este o pagină comercială; redirectul HTTP spre HTTPS este intenționat. Acestea nu justifică indexarea contului, paginilor de căutare ori icoanei.

## Release și verificări finale

Receipt-ul publicării, starea D1/Worker/Git, probele browser și acțiunile de validare GSC sunt adăugate după efectuare. Nu interpretați această secțiune ca dovadă de deploy înainte de completarea receipt-ului.
