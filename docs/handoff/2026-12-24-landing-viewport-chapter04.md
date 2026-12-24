# Fundal dinamic pe mobil și alinierea capitolului 04 · 24 decembrie 2026

Continuare locală pe `codex/storefront-back-control-20261224`, după `eebc2ca`. Publicare cumulativă amânată conform solicitării administratorului.

## Modificare

- Fundalul sticky al landingului (`.hero-world-sticky`) avea înălțimea `100svh`, fixată la cel mai mic viewport. La contractarea interfeței browserului pe mobil, fundalul putea rămâne mai mic decât zona de conținut. Folosește acum `100dvh`, cu fallback `100vh`. Înălțimea se aplică numai fundalului absolut/sticky; nu se introduce un ecran forțat, un nou container scrollabil sau un eveniment JS și nu se schimbă înălțimea secțiunilor. Bara cu adresa este interfața nativă Safari, iar aspectul zonei ei depinde de iOS. Referințe: [unitățile dinamice WebKit](https://webkit.org/blog/12288/working-together-on-interop-2022/), [configurarea barei Safari](https://support.apple.com/en-ie/guide/iphone/ipha9ffea1a3/ios).
- Capitolul 04 păstrează titlul de secțiune centrat și aliniază la centru categoria, titlul și paragraful fiecăruia dintre cele trei carduri. Titlurile folosesc `text-wrap: balance` unde browserul îl suportă. Badge-ul de stare rămâne pe fotografie; imaginile, descrierile, dimensiunile, mecanismul de swipe și controalele caruselului sunt păstrate.

## Verificări

- `test-landing-viewport-chapter-browser.mjs`: 6 scenarii RO/EN, Chromium 320/1440 px și WebKit 390 px, 18 măsurători la redimensionarea viewportului; pe mobil 700 → 844 → 700 px, fundalul a măsurat exact înălțimea viewportului, fără overflow orizontal. Verificate toate cele trei carduri în ambele limbi, alinierea titlului/temei/descrierii și schimbarea slide-urilor pe mobil. Testul reproduce variația înălțimii conținutului, nu bara nativă pe un iPhone fizic. Aceasta rămâne de verificat pe dispozitiv după publicare.
- 42/42 teste relevante (landing motion, performanță vizuală, widgeturi și limbi). Typecheck, lint (avertismentul preexistent în `CarrierMark.tsx`), build de producție și `cf:deploy:dry` au trecut. Verificarea integrală cumulativă rămâne la lansare.
- Capturi în `.local-artifacts/landing-viewport-chapter-20261224/` (de exemplu `1440-ro-chapter.png`, `390-ro-card-1.png`, `390-ro-backdrop.png`), generate în preview local cu date sintetice. Fără migrare, modificări de date, push sau deploy.
