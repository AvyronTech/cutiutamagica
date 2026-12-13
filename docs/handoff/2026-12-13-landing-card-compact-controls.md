# Controale compacte în cele trei carusele landing

Bază `64c5c31`, ramură `codex/landing-card-compact-controls`. Modificările sunt comune desktop/mobil și nu repoziționează caruselele.

- Play și denumirea melodiei sunt centrate în card.
- Rândul de cantitate este minus → preț total → număr bucăți → plus. Textul suplimentar „Total pentru X cutiuțe” nu se generează aici. `ProductPrice.showQuantityLabel` este implicit activ în restul magazinului; prețurile, promoțiile și cantitatea trimisă în coș păstrează calculul existent.
- Prețul anterior rămâne disponibil sub suma curentă când există reducere, fără a lărgi inutil rândul. Numărul de bucăți rămâne lângă suma curentă.
- Prima modificare efectivă prin minus/plus oprește autoplay-ul caruselului respectiv până la demontarea componentei. Pauza persistă după blur, pointer leave și navigarea manuală; săgețile și gesturile de glisare rămân disponibile. Celelalte carusele nu sunt oprite automat.
- Butonul „Vezi cutiuța” are lățime în funcție de text și margini interioare de 18 px, centrat sub butonul principal.

Fără migrații, servicii, modificări ale stocurilor sau prețurilor. Nicio comandă/plată/comunicare reală în teste.

## Verificare

`npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry` și regresia `scripts/test-landing-quantity-controls.mjs`. Scriptul verifică toate trei categoriile la 1440/320/390 px, RO/EN, Chromium/WebKit: aceeași linie preț/bucăți, ordinea controalelor, melodia centrată, buton compact, preț dinamic și cantitate corectă în coș. Demonstrează întâi autoplay pe desktop și apoi pauza fără focus/hover, păstrând navigarea manuală.

Originea se alege prin `STOREFRONT_PREVIEW`; executabilele prin `PLAYWRIGHT_CHROMIUM_EXECUTABLE` / `PLAYWRIGHT_WEBKIT_EXECUTABLE`; filtrare prin `CONTROL_CASES`. Capturi/rezultate în `.local-artifacts/landing-compact-controls/`. Rezultatele efective, CI și publicarea se confirmă în receipt-ul PR-ului. Rollback prin versiunea Worker anterioară, fără restaurare DB.
