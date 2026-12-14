# Ghiduri și Enciclopedia cutiuței

Bază `9e1dbcd`, ramură `codex/guides-product-encyclopedia`. Adresa indexată `/ghid-cadouri-personalizate` este păstrată și extinsă. Perechea `/en/gift-guides` traduce aceeași componentă prin mecanismul de rewrite RO/EN existent; nu reprezintă un catalog separat.

## Ghiduri

Meniul utilizatorului afișează Ghiduri / Guides. Pagina include alegeri sub 150 și 200 lei, patru emoții (dor, recunoștință, iubire, nostalgie), cadouri personalizate cu fotografii și melodii, trei ghiduri tehnice (funcționare, întreținere, mecanisme) și legături spre ghidurile existente după persoană/ocazie/pasiune.

Bugetele folosesc catalogul autoritativ deja încărcat prin QueryClient-ul comun: prețul actual al unei cutiuțe, în RON, strict mai mic decât pragul. Sunt excluse produsele indisponibile și prețurile absente/nevalide. Nu se inventează un sortiment diferit pentru pragul de 200 lei dacă aceleași modele sunt toate sub 150 lei. Transportul și serviciile suplimentare nu sunt incluse în prag; conversia de afișare EUR nu schimbă selecția. Prețurile vizibile reutilizează ProductPrice. Atelierul rămâne În curând, iar produsele standard păstrează melodia modelului.

SEO: titlu, descriere, OG RO/EN, CollectionPage, canonical/hreflang, sitemap core static și dinamic, data modificării ghidului/produselor și llms.txt. Cheia cacheului sitemap devine v7 pentru a nu servi inventarul anterior fără noua pereche EN. Nu se generează pagini suplimentare pentru filtre sau emoții. Previzualizările sociale 1200×630 sunt randate prin HTML/CSS cu fotografia de atelier existentă, fără modificarea fotografiei-sursă: `scripts/generate-guide-previews.mjs`.

## Enciclopedia

Butonul apare după încheierea descrierii, înaintea liniei și linkurilor Livrare / Retur. Stilul reutilizează reperul Dincolo de capac, care rămâne la locul lui. Fereastra Radix existentă are aproximativ 78% din înălțimea viewportului, până la 780 px, și 78% din lățimea desktopului (limite adaptate pe mobil). Trei capitole: Imaginea, Melodia, Povestea. X în dreapta sus, Escape, închidere la click în exterior, focus captiv și revenire la buton/poziția de citire; scrollul interior rămâne disponibil pe ecrane scurte. Butoanele flotante și bara mobilă de cumpărare sunt ascunse cât timp fereastra este deschisă.

Fotografia modelului și culorile ProductWorld existente compun decorul specific; nu se încarcă un motor 3D sau imagini externe suplimentare. Nu pornește audio la deschidere. Animații scurte de opacity/transform, dezactivate la reduced motion. Stilurile sunt separate de stylesheetul global; ghidul atașează stylesheetul numai la randarea paginii, iar enciclopedia folosește chunkul rutei de produs.

`src/data/product-encyclopedia.ts` conține texte originale RO/EN pentru cele cinci modele disponibile. Imaginea este descrisă după fotografiile catalogului; melodia după asocierea publicată, cu repere muzicale documentate, fără versuri sau licențe inventate. Povestea este o vignetă literară originală. Pentru modele viitoare există un fallback întemeiat pe descrierea/povestea efectivă a catalogului, fără detalii vizuale inventate. Numele, fotografiile, prețurile, stocul și metadatele comerciale rămân cele din dashboard/D1. Dacă se schimbă ilustrația sau melodia unui model, revizuiți și capitolele dedicate acestuia; această bibliotecă editorială este versionată în Git, fără infrastructură administrativă sau tabele paralele.

## QA și publicare

Teste unitare pentru praguri stricte, indisponibilitate/prețuri nevalide și textele modelelor în ambele limbi. `scripts/test-guides-encyclopedia-browser.mjs`: Chromium/WebKit, RO/EN, 320/390/768/844/1440 px, orientare portrait/landscape, bugete după catalogul real de test, canonicals/hreflang/previews, traducere, poziția CTA, cele cinci modele, focus/X/Escape/exterior, revenirea scrollului, ascunderea widgeturilor și lipsa depășirilor/erorilor JS.

Verificări obligatorii: typecheck, suita completă, lint, build, producție/dry-run și securitate. Rezultatele finale, capturile desktop/mobil și commitul/Workerul publicat sunt consemnate în receipt-ul PR-ului. Datele de test și capturile private se păstrează în `.local-artifacts/guides-encyclopedia/`; baza temporară este eliminată după probe. Testele simulează browsere, nu verificări fizice pe iOS/Android.

Fără migrări, modificări de preț/stoc, texte juridice schimbate, servicii plătite sau DNS. Nu sunt plasate comenzi, plăți ori mesaje reale. Rollback anterior: Worker `fa8a1a06-1724-4802-ab1e-cf0ca53a2c4f`, schema 116.

Surse pentru reperele muzicale (parafrazare, fără versuri): [editorul Alfred Music, John Williams / Hedwig’s Theme](https://www.alfred.com/products/hedwig-s-theme-from-i-harry-potter-and-the-sorcerer-s-stone-i-00-pvm01144), [Hedwig, enciclopedia oficială Harry Potter](https://www.harrypotter.com/fact-file/characters-and-pets/hedwig), [interviul cu Ramin Djawadi, Song Exploder](https://songexploder.net/transcripts/game-of-thrones-transcript.pdf), [Musée SACEM, La Vie en Rose](https://musee.sacem.fr/upload/files/la_vie_en_rose_reprises.pdf), [Library of Congress, înregistrarea You Are My Sunshine din 1940](https://www.loc.gov/item/prn-13-044/). Pentru Halloween se păstrează descrierea atmosferei și asocierea reală din catalog; nu se atribuie arbitrar un autor sau un film unui fragment cu denumire comercială generică.
