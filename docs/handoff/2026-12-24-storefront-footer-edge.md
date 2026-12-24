# Continuitatea fundalului la capătul subsolului · 24 decembrie 2026

Continuare locală pe `codex/storefront-back-control-20261224`, după `8b61316`. Publicarea rămâne cumulativă, conform instrucțiunii administratorului.

## Cauză și corecție

La scroll maxim, subsolul coincide cu sfârșitul documentului, dar la anumite raporturi de ecran `scrollHeight` rotunjește măsurătoarea (măsurare inițială Chromium 320 px: marginea subsolului 843,734 px, viewport 844 px). `html` era transparent, iar `body` avea fundal crem, inclusiv gradient luminos la baza documentului. Spațiul microscopic și derularea elastică puteau expune suprafața crem. WebKit descrie umplerea zonelor de margine prin fundalul `html`/`body` în [Designing Websites for iPhone X](https://webkit.org/blog/7929/designing-websites-for-iphone-x/).

În CSS pentru ecran, numai documentele cu subsolul public `.magic-footer` au acum canvas `#191613`, cu partea superioară caldă și suprafața originală crem mutată pe `main#continut-principal`. Marginea decorului din subsol se stinge în exact aceeași nuanță la ultimul pixel. Nu se introduce padding suplimentar, înălțime artificială, listener de scroll, restricție de overscroll sau schimbare a controalelor native Safari. Adminul, autentificarea separată și aspectul la print păstrează regulile existente.

## Probe

`test-storefront-footer-edge-browser.mjs`: 27 combinații rută/device, inclusiv 24 de pagini cu subsol (landing RO/EN, produse RO/EN, livrare RO/EN, jurnal și cont), plus trei verificări ale layoutului separat de autentificare, în Chromium 320/1440 și WebKit 390 cu DPR 3 pe mobil. CSS-ul canvasului și suprafața crem din main au fost verificate pe toate paginile, inclusiv print pentru Livrare. Se verifică scrollul până la capăt și se expun controlat 36 px din canvas sub footer pentru a testa culoarea care ar deveni vizibilă; paddingul de test este eliminat după captură. Toate 18 capturile normale/sintetice au trecut analiza ultimelor trei rânduri fizice de pixeli (valoare maximă a unui canal RGB: 29/255). În testarea automată niciun rând luminos la capăt.

Typecheck, lint (același avertisment preexistent în `CarrierMark.tsx`), build de producție + `cf:deploy:dry` și 40/40 teste relevante au trecut. Capturi locale în `.local-artifacts/storefront-footer-edge-20261224/`, inclusiv `390-ro-bottom.png` pentru pagina la capăt și `390-ro-canvas.png` pentru canvasul expus controlat. Testul reproduce culoarea fundalului, fără a înlocui verificarea pe iPhone fizic a efectului elastic nativ. Preview `http://127.0.0.1:8183`, date sintetice. Fără migrare, push sau deploy.
