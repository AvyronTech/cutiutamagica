# Catalog: proporții și ordinea comenzilor

Bază `2fe4164`, ramură `codex/catalog-controls-proportions`. Această corecție înlocuiește limita de 280 px și aranjarea selector/CTA alăturate din lotul anterior `catalog-mobile-card-size`.

## Cerința aplicată

În `/produse` și `/en/music-boxes`, inclusiv cu `?q=&available=true`, fiecare produs disponibil are:

1. Minus → preț anterior documentat și preț final → bucăți → plus, în același rând.
2. Economia sub acest rând, când există o reducere reală.
3. Adaugă în coș dedesubt, pe toată lățimea zonei de acțiuni.

Grupul preț/bucăți este centrat între cele două butoane de 44×44 px. Pe ecranele înguste, prețul anterior este deasupra celui final, iar bucățile sunt aliniate cu prețul final. Eticheta redundantă „Total pentru X cutiuțe” nu se afișează aici. Calculul rămâne în `productSelectionPrice` și `ProductPrice`; cantitatea aleasă este cea adăugată în coș. Limitele 1–5, prețurile și regulile promoției sunt păstrate.

## Dimensiuni

Baseline public: la 390 px, cardul avea 280 px; la 768 px, 228 px în trei coloane; la 1440 px, 279,5 px în patru coloane. Atestarea anterioară a unei lățimi maxime nu verifica o lățime minimă potrivită sau ordinea vizuală a comenzilor.

Catalogul folosește acum trei coloane de la 1024 px, două între 640 și 1023 px și una sub 640 px. Cardul mobil are o lățime controlată de 288–336 px și rămâne centrat, cu fundalul vizibil lateral. La 390 px măsoară aproximativ 320 px; la 1440 px, aproximativ 379 px. Caruselul modelelor viitoare păstrează o limită de 336 px pe mobil.

Modul de cumpărare este explicit `layout="catalog"` în componenta existentă `ProductCard`. Instanțele din recomandări, ghiduri și carusele folosesc în continuare layoutul implicit; landingul și fișa individuală nu sunt repoziționate. Imaginile își păstrează proporțiile, sursele și textele existente.

## Probe și livrare

- Typecheck, 644 teste / 100 fișiere, lint, build normal, build producție/dry-run și verificarea bindingurilor.
- `scripts/test-catalog-purchase-layout.mjs`: 15 profile × catalog complet/filtrat, RO/EN, Chromium/WebKit, 320–1920 px. Verifică lățime minimă și maximă, centrare, ordinea geometrică a comenzilor, alinierea bucăților, CTA dedesubt, lipsa depășirilor, cantități 1–5, minim/maxim, preț anterior/final/economii și adăugarea a patru bucăți în coș. Nu trimite comenzi.
- `scripts/test-mini-cart-browser.mjs`: regresie desktop/mobil/tabletă/EN/WebKit pentru coșul existent, inclusiv cantitate, economii, focus, închidere și acces checkout fără trimitere.
- Testul existent de controale flotante verifică acum și limita minimă de lățime, în loc să considere corect orice card sub 280 px.

Capturi înainte/după și rezultate private: `.local-artifacts/catalog-controls-proportions/`. Previzualizarea folosește o copie locală izolată D1 schema 116, cu prețurile publice reale copiate numai în fixture și oferta istorică de 75 lei încheiată; nu modifică baza de producție. Nu se activează plăți, e-mailuri sau comenzi de test.

Receipt-ul PR-ului confirmă rezultatele finale, commitul și verificările live. Fără migrări, API-uri, dependențe, costuri sau DNS noi. Rollback: Worker `4f2852a5-0b24-47ba-ad10-dd35a9e9ac1e`, schema 116 păstrată.
