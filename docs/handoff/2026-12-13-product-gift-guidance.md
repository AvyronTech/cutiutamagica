# Cadouri și funcționare · 13 decembrie 2026

## Cerință și implementare

Pe pagina produsului, Funcționare și răspunsul despre manivelă precizează că muzica se aude cât timp manivela este rotită, inclusiv cu capacul închis; nu este un mecanism de armare care continuă singur. Deschiderea capacului permite observarea mecanismului. Aceeași rubrică apare inclusiv pe paginile fără poveste editorială completă, care anterior foloseau numai descrierea de rezervă.

Ideile de dăruit afișează propozițiile complete, fără eliminarea explicației după două puncte ori trunchierea primei propoziții. Fiecare dintre cele zece profiluri existente are șase ocazii, trei locuri de folosire (inclusiv biroul) și șase motive specifice sub „I se potrivește?”. Ocaziile, culorile și interesele descrise sunt legate de model; nu presupun licențe, rezultate terapeutice, stoc nou sau obiecte suplimentare incluse.

Rutele publicate folosesc în continuare aceeași pagină și aceleași date D1. Celelalte profiluri rămân la vizibilitatea/disponibilitatea existentă. Nu se publică un produs arhivat prin completarea conținutului.

Textele RO sunt în `content/product-discovery.json`, versiunile EN în dicționarul existent. Nu apar rute, imagini, dependențe sau servicii noi. Lista motivelor folosește două coloane pe desktop și una pe mobil; elementele details native păstrează pagina compactă și funcționează fără JavaScript.

## Date și administrare

Migrarea append-only `0116_product_gift_discovery.sql` extinde numai câmpurile editoriale din `products.discovery_json`. Ocaziile și locurile se actualizează separat numai dacă valoarea este încă cea anterioară verificată; motivele se adaugă numai dacă lipsesc. Introducerile, ghidurile, SEO, textele comerciale, media, prețurile, stocurile și comenzile sunt păstrate. Schema metadata avansează la 116 fără tabel nou. Aplicarea pe copia editorială citită din producție a confirmat pentru toate cele zece profiluri 6 ocazii / 3 locuri / 6 motive.

`fitReasons` este opțional și limitat la șase intrări de maximum 350 de caractere, compatibil cu profilurile istorice. În dashboard: Produse → produs → SEO → Ghid vizibil pe pagina produsului → „I se potrivește?”. Se editează câte un motiv pe rând. Salvarea în editor păstrează câmpul, iar API-ul existent îl validează; niciun endpoint nou.

Nu editați migrările aplicate. Pentru retragerea textelor, pregătiți o migrare nouă care restabilește numai câmpurile schimbate, cu verificarea valorii curente pentru a proteja editările ulterioare. Snapshotul editorial anterior se păstrează local, separat de Git; nu include clienți ori comenzi. Nu resetați baza și nu coborâți schema_metadata pentru un rollback de copy.

## Verificare și publicare

Testele existente acoperă salvarea administrativă și catalogul; regresia migrației verifică păstrarea câmpurilor editate manual și reaplicarea fără creșteri de versiune. Se verifică RO/EN pe desktop și mobil, numărul și integritatea ideilor, textul despre capac, lipsa depășirilor orizontale și erorilor JS, plus parcursul produs–coș–checkout fără trimiterea unei comenzi reale.

Rezultatele finale, capturile, commitul și orice publicare sunt consemnate în receipt-ul PR-ului. Această descriere nu certifică singură aplicarea migrației sau deployul.
