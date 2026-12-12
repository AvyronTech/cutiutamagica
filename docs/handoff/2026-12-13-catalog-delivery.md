# Catalog compact și informații de livrare · 13 decembrie 2026

Ramură `codex/catalog-delivery-20261213`, bază remote `3071d85` (PR #132). Nu se reintroduc loturi vechi; pauza comercială a atelierului și scena 4K sunt păstrate.

## Comportament

- Cele trei colecții sunt butoane pătrate, pe același rând, inclusiv la 320 px. Desktopul limitează lățimea lor la 200 px pentru a economisi spațiu. Pe telefon rămân titlul și pictograma; eticheta accesibilă păstrează explicația completă.
- Căutare tematică, cu etichetă vizibilă, focus și ștergere accesibile. Tastarea filtrează local imediat; nu se mai lansează navigări de router la fiecare caracter. Trimiterea formularului și filtrele păstrează URL-uri partajabile; schimbarea query-ului prin Back/Forward actualizează inputul.
- `productSelectionPrice` folosește bani întregi și promoția activă existentă. Cardul, fișa produsului și bara de cumpărare mobilă arată totalul și economia pentru cantitatea aleasă. Nu se inventează reducere: oferta de cantitate nu poate crește prețul catalogului, iar serverul rămâne autoritatea la checkout. Ofertele pentru produse combinate sunt explicate ca verificabile în coș. Bara mobilă adaugă cantitatea afișată, iar schimbarea produsului resetează selecția la 1.
- Noua propoziție a fiecăruia dintre cele cinci produse folosește `editorial.closing`, deja editabil în dashboard; nu există un registru editorial paralel. Cardul o afișează suplimentar, fișa produsului păstrează mesajul final existent.
- `/livrare` și `/en/delivery` folosesc aceleași secțiuni: la adresă/easybox, cost și beneficii, plată, urmărire, întrebări. Clasele `shipping-guide-*` evită coliziunile cu componentele vechi `delivery-*`. CSS dedicat rutei, fundal AVIF 480/960 cu fallback WebP existent; fără WebGL, biblioteci sau imagini externe noi.
- Sunt explicate FAN Courier, SAMEDAY, DPD și Cargus ca exemple condiționate de ofertele efective de checkout. FANbox/lockere DPD nu sunt prezentate ca un nou serviciu integrat. Plata la SAMEDAY easybox este cu cardul pentru rambursul eligibil; numerarul nu este acceptat. Plata rambursului cu cardul la curier depinde de expediere și serviciu, nu se promite universal.
- Pragul gratuit rămâne citit din politica verificată; beneficiul primei comenzi rămâne condiționat de cont și eligibilitatea serverului. Nu se inventează tarife, termene fixe ori integrare NETOPIA activă. Returul rămâne separat.

## Date și SEO

Migrare append-only `0115_product_memorable_closings.sql`: numai cinci mesaje editoriale, versiunea/timestampul produselor și metadata schemei 115. Fiecare update verifică textul anterior cunoscut; o rescriere ulterioară a administratorului este păstrată. Reaplicarea este idempotentă. SKU, GTIN, prețuri, stocuri, comenzi și drepturi nu sunt schimbate. Nu se aplică migrări istorice din alte ramuri.

RO/EN sunt actualizate în dicționarul comun, fără pagini paralele. URL-urile, canonical și hreflang se păstrează; descrierea Livrare și lastmod pentru catalog/livrare RO/EN sunt actualizate. Actualizarea produselor alimentează sitemapul lor din D1.

Surse operaționale verificate: [SAMEDAY easybox](https://sameday.ro/intrebari-frecvente/livrare-in-easybox/), [condiții easybox](https://sameday.ro/restrictii-si-conditii-de-transport-in-easybox/), [FAN card](https://www.fancourier.ro/plata-cu-cardul/). Oferta magazinului este verificată separat în configurația publică: livrare la adresă/easybox și ramburs active; metoda online prezentată este doar cea activă în checkout.

## Verificare și publicare

Rezultatele finale, commitul și Workerul sunt consemnate în receipt-ul PR-ului. Capturi și script browser local: `.local-artifacts/catalog-delivery-20261213` și `.local-artifacts/test-catalog-delivery.mjs`. Baseline public desktop/390 px a fost capturat înaintea schimbării. QA nu plasează comenzi și nu generează cotații, plăți, facturi sau AWB reale; adăugarea în coș este numai în browser. Baza preview este izolată și conține date de test. Testarea WebKit/iPhone este emulare, nu probă pe dispozitiv fizic. Scorurile Lighthouse și câștigurile de trafic nu sunt presupuse.

Rollback: revenire la Workerul anterior și păstrarea migrării aditive. Mesajele editoriale pot fi restaurate punctual din snapshotul public anterior, verificând că nu au fost între timp editate; nu se restaurează întreaga bază peste comenzi noi. Fără DNS, servicii cu cost sau migrări de infrastructură.


## Corecție pentru tastare înaintea pornirii JavaScriptului

Verificarea publică a surprins pierderea primelor caractere când tastarea începea în HTML-ul SSR înainte de hidratare. Referința inputului capturează acum valoarea nativă la primul commit, înaintea altor rerandări, și o păstrează în starea căutării. Nu se blochează câmpul și nu se adaugă navigări sau cereri pe literă.

Regresie reproductibilă pe aplicația reală, RO desktop și EN 320 px: `scripts/test-catalog-hydration.mjs` întârzie scripturile, tastează în câmpul nativ, eliberează scripturile și verifică păstrarea textului, filtrarea și continuarea tastării. Rulează cu `QA_ORIGIN` pentru preview-ul existent; opțional `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` pentru browserul instalat local. Testul nu trimite formularul ori comenzi și nu accesează conturi. Proba standard a controalelor așteaptă montarea interfeței înaintea acțiunilor; această regresie verifică separat intervalul anterior montării. Receipt-ul corecției identifică publicarea finală.
