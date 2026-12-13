# Catalog centrat și mini-coș compact

Bază `a74839e`, ramură `codex/catalog-mini-cart-mobile`.

- Catalogul `/produse`, cu și fără filtre, și `/en/music-boxes` folosește modul `cart`: numai accesul flotant la coș din grupul de contact, fără montarea asistentului/chatului. Celelalte pagini păstrează regulile anterioare; ascunderea la subsol rămâne activă.
- Pe mobil se elimină spațiul lateral rezervat butoanelor numai din grila și caruselul catalogului. Produsele rămân centrate; landingul, fișele individuale și ghidurile de cadouri nu sunt repoziționate.
- Mini-coșul comun păstrează Radix Dialog, focusul, Escape, închiderea explicită și linkul checkout. Lista folosește spațiul disponibil, cu rânduri compacte, imagine de 52 px, selector minus/cantitate/plus de 30 px și prețurile alăturate. Economia apare sub prețuri; etichetele de total per rând redundante sunt eliminate. Textul Finalizează comanda este centrat prin coloane laterale egale.
- Dicționarul EN folosește RON pentru termenul monetar lei, corectând eticheta tradusă greșit din rezumat.
- Previzualizarea reducerii pe fiecare rând folosește promoția existentă dacă întregul coș eligibil atinge pragul. Produsele personalizate rămân excluse din această promoție, ca în totalul existent. Nu se modifică tarifele, politica promoțională ori checkoutul autoritativ.
- Pe panoul mobil (sub 640 px), o tragere în jos de minimum 64 px din antet închide coșul. Deplasarea urmărește degetul fără recalcularea listei la fiecare mișcare. Gesturile mici/orizontale/anulate revin la poziția inițială; butoanele din antet și derularea listei rămân independente. Reduced motion păstrat.

## Verificări

Typecheck, teste unitare, lint, build și dry-run Cloudflare, plus `scripts/test-mini-cart-browser.mjs`: catalog complet/filtrat RO/EN, Chromium 320/390/768/1440 și WebKit 390, centrare, acces flotant, coș cu cinci produse reale, ofertă pe rânduri mixte și dezactivarea ei sub prag, plus/minus, eliminare, coș gol, focus, Escape și checkout fără trimitere. Gesturile de atingere sunt testate prin evenimente native CDP în Chromium mobil; WebKit verifică layoutul și comenzile, fără a pretinde testare fizică iOS. Datele coșului de test rămân în browser.

Baseline public și capturi/rezultate în `.local-artifacts/catalog-mini-cart/`. Verificările finale, măsurătorile și versiunea publicată se consemnează în receipt-ul PR-ului. Fără migrări, DNS, plăți, e-mailuri ori comenzi reale. Rollback prin versiunea Worker anterioară.
