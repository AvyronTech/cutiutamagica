# Navigare Înapoi și detaliile cutiuței 3D

Rafinare locală cumulativă peste `b2cc468`, pe `codex/storefront-editorial-corporate-polish-20261222`, cu baza publicată `8149ee5` (PR #210). Nicio migrare D1. Publicarea rămâne pentru finalul lotului aprobat de proprietar.

## Navigare

- Controlul comun afișează „Înapoi” compact, cu denumirea completă a destinației în `aria-label` și `title`. Fallback-urile și navigarea din istoricul autorizat rămân cele existente.
- Rândul de navigare comun este în `main`, în fluxul normal, la 24–36 px de antet. Paginile Jurnal, Corporate, Melodii, Despre cutiuță și Atelier au un rând propriu integrat în conținutul lor, fără poziționare absolută. Checkout-ul mobil păstrează controlul său în antetul dedicat.

## Construcție și Atelier

- Istoricul verificat: `189ba99` (emblema originală), `7c11a53` și `ea28741` (montaj și îmbinări), `947b819` (model universal). Modelul 3D rămâne independent de SKU-uri, cu emblema Cutiuța Magică pe capac și secvența de opt piese/cinci etape. Proporțiile demo rămân aceleași.
- Furnir de lemn cu textură fotografică 1600×800 (ImageGen, material plan cu fibră fină, lumină uniformă, fără cusături vizibile și fără grafică), motivul circular/romboidal și frunzele gravate refăcute de la referința comună de produs la rezoluție ridicată, contrastul muchiilor tăiate, pini și lamele metalice cu geometrie mai fină. Variantele Atelier bej/negru păstrează imaginile aprobate de pe capac, dimensiunile, stările de disponibilitate și comportamentul de personalizare. Sursa fotografică de rezervă folosește variantele responsive de produs existente.
- Antialias activ, buget de pixeli adaptat suprafeței canvas; stabilizarea scenei recuperează rezoluția fără a menține randarea continuă în repaus. Variantele 3D încărcate la cerere și imaginile de rezervă mențin accesibilă descrierea și când mișcarea este redusă.
- Cinci cadre WebP 1600×1440 și 800×720, randate din geometria modelului universal actual. Încadrarea finală lasă margine de siguranță pentru capac și manivelă.

## Carduri

Două fotografii editoriale ilustrative generate cu ImageGen, pe referințele `public/produse/kitten/1.webp` și `public/produse/sunshine/2.webp`. Prompturile cer produs integral în cadru, detalii clare de lemn și manivelă, lumină caldă pe blat de nuc, imaginea de pe capac păstrată. Direcții distincte: Pisicuță și Lună cu lemn deschis și țesătură crem; You Are My Sunshine cu finisaj negru, ornamente aurii și hârtie kraft. Mastere 1619×971 aproximativ, derivate 420/840/1600 AVIF, fallback 840/1600 WebP. Imaginile noilor carduri sunt legate de paginile canonice RO/EN prin helperul de produs; URL-urile comerciale și prețurile nu sunt schimbate. Sitemapurile RO/EN reflectă actualizarea vizuală și noile imagini.

## Verificări

- Suite completă Vitest: 146 fișiere, 1070 teste trecute. După ultimele ajustări, încă 14 verificări țintite (profiluri de asamblare, buget de pixeli, sursă responsive de produs și sitemap). Typecheck, lint (un avertisment preexistent în `CarrierMark.tsx`), build și `cf:deploy:dry` trecute. Scanarea surselor: 2327 fișiere și 151 funcții server, zero constatări.
- Navigare: câte 85 de adrese în Chrome desktop și mobil, toate trecute. După integrarea ultimelor două rânduri din hero, 10 adrese RO/EN reverificate în desktop, 10 în WebKit 390 px, șase în Chrome 320 px. Un singur control vizibil, în conținut și sub antetul paginii; checkout-ul mobil cu antet propriu. Rezultatele pe rute sunt salvate în directorul capturilor.
- Scena 3D reală: Chrome desktop 1820×1670 la 910×835 CSS, mobil 780×674 la 390×337 CSS. Atelier 1654 px la 827 CSS, respectiv 712 px la 356 CSS. În ambele contexte capacul se deschide și se închide, imaginea de rezervă este responsive, iar modelele și legăturile celor două carduri se afișează corect. WebKit mobil EN cu mișcare redusă folosește scena statică și cardurile localizate. Emulare mobilă, fără măsurători pe dispozitive fizice. Nu s-au efectuat comenzi, plăți sau verificări de indexare în conturi externe.
- Capturi: [scena desktop](assembly-navigation-2026-12-22/desktop-ro-assembly.jpg), [scena mobil](assembly-navigation-2026-12-22/mobile-ro-assembly.jpg), [Atelier desktop](assembly-navigation-2026-12-22/desktop-ro-atelier.jpg), [Atelier negru](assembly-navigation-2026-12-22/desktop-ro-atelier-black.jpg), [Atelier mobil](assembly-navigation-2026-12-22/mobile-ro-atelier.jpg), [carduri desktop](assembly-navigation-2026-12-22/desktop-ro-card-2.jpg), [Jurnal WebKit](assembly-navigation-2026-12-22/webkit-jurnal-back.jpg), [Jurnal 320 px](assembly-navigation-2026-12-22/small-jurnal-back.jpg).
- Preview local izolat cu date sintetice: `http://127.0.0.1:8202/despre-cutiuta`, `/personalizeaza`, `/jurnal` și echivalentele EN.
- Smoke final Chrome desktop 1440 px și WebKit 390 px: formular de autentificare, sesiune administrativă temporară în baza QA, dashboard, catalog, fișă produs și adăugare în coș trecute. Sesiunea QA a fost eliminată după test.
