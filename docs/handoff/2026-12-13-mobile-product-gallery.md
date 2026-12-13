# Galeria produsului pe mobil

Bază `5ed1acc`, ramură `codex/mobile-product-gallery-sequence`. Cerința se aplică galeriei din paginile individuale, sub 768 px.

- Melodia se afișează în stânga jos a imaginii mari, cu spațiu rezervat pentru butonul Pause/Play din dreapta jos. Ediția limitată rămâne sus, pe poziția existentă. Textele lungi pot ocupa mai multe linii.
- Miniaturile sunt într-un singur rând orizontal, cu derulare tactilă și elemente de 76 px. Fotografia selectată este urmărită prin scroll numai pe axa orizontală. Vederea 360 aprobată, când există, rămâne disponibilă manual în același rând.
- Prima fotografie are 10 secunde la intrarea în produs; celelalte au 5 secunde. La revenirea la prima fotografie în aceeași rotație rămân 5 secunde. Schimbarea produsului reinițializează secvența. Desktopul păstrează grila, poziția melodiei și temporizarea anterioară 12/5.
- Imaginea are o tranziție discretă din dreapta, prin CSS pe un singur strat. Fără biblioteci noi, încărcarea simultană a întregii galerii ori randare permanentă. Previzualizarea mare, swipe-ul și miniaturile folosesc aceleași imagini reale ale catalogului.
- Pause/Play, focusul/interacțiunea, tabul ascuns, galeria ieșită din viewport, zoomul și modul 360 păstrează protecțiile existente. Reduced motion oprește autoplay-ul și tranziția; selecția manuală rămâne funcțională.

Nu se modifică produse/prețuri/stocuri, URL-uri, canonical, metadate sau imaginile SEO. Fără migrări, API-uri ori servicii noi. Datele foto/melodii locale de QA sunt completate după catalogul public real, fără schimbări în producție.

## Verificare

`npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry`. `scripts/test-mobile-product-gallery.mjs` verifică mobile 320/390 px, EN, WebKit, reduced motion și desktop: coliziuni ale etichetelor, un singur rând, 10/5 și revenirea la prima imagine, pauză, selecție și scroll fără salt vertical. Temporizarea este verificată cu ceasul controlat Playwright în Chromium și în timp real în WebKit; imaginile și componentele sunt cele reale, nu mockuri de UI. Rezultatele și publicarea sunt în receipt-ul PR-ului. Capturi/rezultate: `.local-artifacts/mobile-product-gallery/`.

Rollback prin versiunea Worker anterioară, fără restaurare DB. Testele nu trimit comenzi, plăți sau mesaje reale.
