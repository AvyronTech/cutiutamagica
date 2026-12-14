# Magic Cart — integrare comercială și operare

## Scop și infrastructură

Pagina `/cos` și traducerea aceleiași componente `/en/cart` folosesc exclusiv ShopProvider, catalogul, ProductImage, prețurile, conturile, Magic Rewards, checkoutul, facturarea și infrastructura Cloudflare existente. Mini-coșul păstrează checkoutul direct și primește „Vezi coșul complet”; checkoutul păstrează designul și fluxul și primește „Înapoi la coș”. Subsolul trimite „Coșul meu” la pagina nouă. Nu este un pas obligatoriu și nu promovează personalizarea, care rămâne În curând.

## Reguli comerciale

- Două exemplare din același model: Magic Duo, 10% din prețul actual al modelului.
- Trei, patru sau cinci exemplare din același model: Magic Trio, 15% pentru toate exemplarele acelei linii. Limita actuală de cinci pe model este păstrată.
- Modelele diferite nu se cumulează pentru Duo/Trio. Oferta istorică, dacă administratorul o reactivează, se compară cu pachetul și se păstrează prețul mai bun, fără reduceri duplicate. Nu este reactivată de acest lot.
- Reducerea se rotunjește la bani pe preț unitar, apoi se înmulțește cu numărul de exemplare. Prețurile de bază și prețurile anterioare documentate nu sunt schimbate.
- Beneficiile/codurile existente se revalidează pe server și se aplică numai produselor după reducerea de cantitate. Reducerea unui cod este alocată exact, în bani, liniilor fizice, astfel încât factura să însumeze comanda. Liniile cu diferențe de rotunjire se separă în Oblio la nevoie.
- Transport gratuit de la **300 lei în produse după reduceri**, fără serviciul de parfumare. Beneficiul existent al primei comenzi eligibile din cont rămâne valabil separat, cu verificarea e-mailului folosit în checkout. Tariful efectiv este confirmat în checkout, pentru curierul sau easyboxul ales.
- Parfum de atelier: **15 lei pentru fiecare exemplar selectat explicit**, fără bifare automată. Micșorarea cantității elimină definitiv selecțiile exemplarelor înlăturate. Serviciul nu primește reducerea Duo/Trio și nu contribuie la pragul de 300 lei.
- Administratorul a confirmat în conversație verificarea fișei de siguranță, utilizarea fără suport separat și păstrarea confidențială a identității parfumului. Instrucțiunile interne interzic aplicarea pe mecanism și imagine; utilizarea respectă fișa verificată. Se activează numai serviciul existent `studio-fragrance`, cu codul existent de facturare, fără EAN inventat și fără alte servicii activate.

`src/lib/magic-cart.ts` este regula comună de preț. ShopProvider, ProductPrice, calculele ofertelor de transport și createWebsiteOrder o reutilizează. Backendul recitește prețurile, starea serviciului, compatibilitatea și disponibilitatea; prețurile trimise de browser nu sunt acceptate drept sursă comercială. Rezervările atomice existente rămân sursa de protecție împotriva supravânzării.

Serviciile sunt linii distincte în order_items, cu referință la produs și indecșii exemplarelor selectate. Fișa de producție existentă atașează parfumul numai exemplarului selectat; instrucțiunea și codul sunt păstrate în snapshotul comenzii. Serviciul nu este numărat ca o cutiuță suplimentară la dimensionarea coletului SmartShip. Conturile și documentele istorice rămân intacte.

## Salvarea progresului și securitate

Migrarea append-only `0117_magic_cart_sessions.sql` extinde **carts existente**; cart_items și operational_settings sunt reutilizate. Nu se introduc tabele alternative pentru sesiuni sau clienți.

API: `GET /api/v1/cart/session` recuperează progresul; `PUT` aplică un patch strict validat; `DELETE` elimină sesiunea proprie. Răspunsurile sunt private/no-store/noindex. Nu există identificator de sesiune în URL sau în răspunsul JSON. Cookie aleatoriu de 256 biți, HttpOnly, SameSite=Lax, Secure și prefix __Host în HTTPS. D1 păstrează numai hashul tokenului. Mutările cer Origin identic; limite pentru corp, câmpuri, cantități, frecvență și secvențe de scriere. Prețurile, cardurile și câmpurile arbitrare sunt respinse.

Numele, e-mailul, telefonul, adresa, observațiile și alegerile de checkout sunt criptate AES-GCM cu contextul identificatorului coșului și cheia Cloudflare existentă INTEGRATION_ENCRYPTION_KEY; rotația existentă este reutilizată. Nicio informație de card nu este salvată. Browserul păstrează datele private doar în memorie; localStorage conține exclusiv coșul fără date personale și marcaje de coordonare fără credențiale.

Debounce de 1,6 secunde, patchuri comasate și cereri serializate. La ieșirea din pagină se folosește keepalive; la intrarea în checkout se termină mai întâi salvarea restantă, apoi se recuperează progresul. Controlul secvențelor, comparația de versiuni și batchul D1 previn rescrieri întârziate sau actualizări parțiale. Se actualizează același coș și aceleași cart_items. Modificările nepersonale ale coșului se propagă între taburi prin mecanismul browserului.

O sesiune asociată unui cont nu poate expune date altui cont sau după deconectare. La plasarea comenzii, progresul privat este șters și sesiunea este marcată converted; scrierile întârziate nu o reactivează. Erorile salvării sunt semnalate discret, fără a bloca o comandă validă. Checkboxurile de consimțământ și ofertele de transport expirabile nu se restaurează automat.

Retenție implicită: 72 ore de inactivitate; configurabilă 1–168 ore. Marcaj abandoned după 2 ore de inactivitate și e-mail valid, configurabil 1–48 ore. Curățarea folosește programarea existentă; accesul este refuzat imediat după expirare, eliminarea fizică la următoarea rulare. Nu se activează e-mailuri pentru coșuri abandonate sau marketing. Clauza din politica de confidențialitate a fost aprobată explicit pentru publicare de administrator.

Administrare: în secțiunea existentă de conexiuni/checkout, setările „Salvarea temporară a coșului”. Orice modificare păstrează validarea și versiunea optimistă existente. Key-ul de criptare este obligatoriu; dacă lipsește, checkoutul continuă, iar salvarea serverului este indisponibilă, fără fallback de date personale în browser.

## Design, performanță și descoperire

Fotografii originale, variante AVIF/WebP/thumbnail existente, decor de atelier existent, CSS dedicat rutei, fără dependințe sau servicii externe noi. Secțiune unică de recomandări, numai modele disponibile, fără duplicate. Pe mobil: total și checkout accesibile rapid; bara suplimentară se ascunde când acțiunea principală ori subsolul sunt vizibile. Motorul 3D și asistentul AI nu se încarcă în coș. Reduced motion, etichete și focus vizibil, selectoare cu output, butoane native și progres accesibil. Română/engleză în aceeași componentă, pereche de limbă și metadate proprii; checkoutul existent rămâne în română. Conversia EUR este orientativă; comanda, plata, facturarea și analytics rămân RON.

Coșul este noindex/nofollow prin metadata și header, privat/no-store, exclus din sitemap și llms și din cacheul PWA. `view_cart` folosește integrarea GA4 existentă, cu acordul de analiză și fără date personale; evenimentele existente nu sunt dublate. Add to cart raportează prețul de cantitate curent.

## Verificări și limite

- Matrice backend: cantități 1–5, toate cele 62 de combinații de parfumare; discounturi, prag după reduceri, linii fiscale și total exact. Rewards și reduceri alocate exclusiv produselor; codurile și regulile Rewards existente nu sunt schimbate.
- Stoc concurent, preț manipulat, serviciu dezactivat/neconfirmat, cantități agregate, idempotency și lipsa duplicatelor.
- Criptare și token hash, acces între conturi/deconectare, CSRF, replay, expirare, conversie și scrieri întârziate. Teste de client pentru comasare, serializare, răspuns după logout și retry.
- Browser real: Chromium 320/390/768/1440, RO/EN; WebKit mobil. Cantitate în ambele direcții, selecție pe exemplar, recomandări/empty state, reluare după reload și context nou, sincronizare între taburi, absența datelor private din stocarea JS, fără erori JS. Capturi și rezultate în `.local-artifacts/magic-cart` (locale, ignorate în Git).
- La 320 px, totalurile RON cu zecimale în engleză necesitau mai mult loc după reduceri; dimensiunea textului se adaptează strict în bara mobilă, fără schimbarea ordinii sau a cardurilor.
- Regresii: catalog complet/filtrat RO/EN și mini-coș desktop/mobil/WebKit; pagini individuale și checkout. Fără comenzi, plăți, facturi, AWB-uri sau e-mailuri reale în QA.
- Rezultatele finale ale gateurilor, PR-ul, versiunea Cloudflare și schema live se consemnează în receipt-ul publicării. Măsurătorile locale nu sunt un scor Lighthouse de producție și nu reprezintă o certificare fizică iOS/Android sau a parfumului.

## Publicare și rollback

Înainte: baseline canonical `ed6ecd8`, versiune Worker `45baec3d-3b6e-4488-bdc5-821353d1b41a` (100%), schema 116. Migrarea 117 este nedistructivă; se aplică după backup și verificare a bazei/destinației. PR spre codex/cutiuta-cloudflare-final, verificări CI pentru commitul exact, apoi deploy cu --keep-vars și verificare read-only a paginilor/configurației/schema/robots/sitemap.

La incident: revenire la versiunea Worker anterioară, fără rollback distructiv de D1. Coloanele noi sunt ignorate de versiunea veche. Pragul de transport și disponibilitatea parfumării sunt configurații comerciale persistente; se consemnează explicit orice dezactivare de urgență. Nu se șterg comenzi sau rezervări. Păstrați auditul și backupul; nu copiați fotografii/date personale în rapoarte sau PR.
