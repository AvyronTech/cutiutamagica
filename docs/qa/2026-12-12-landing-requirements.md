# Verificarea cerințelor landing · 12 decembrie 2026

Bază verificată: `cf3ef03`, identică referinței remote. Nu se importă drafturile vechi din checkoutul principal.

## Numerotare

Verificat direct în producție în Chromium desktop și WebKit mobil, în română și engleză: titlul secțiunii viitoare este `04`, iar navigarea afișează `01, 02, 03, 04`. Nu s-a reprodus `05` pe versiunea publică actuală. Probe: `.local-artifacts/omissions-20261212/live-numbers.json` și patru capturi. Nu este demonstrată o cauză de cache pe dispozitivul utilizatorului.

Numerele secțiunilor și ale navigării sunt reunite acum în `src/lib/landing-chapters.ts`, pentru a preveni divergența. Invitația de personalizare rămâne fără număr, conform compoziției cerute. Testul vizual existent verifică titlul efectiv `04` și navigarea; selectorul subsolului este restrâns la footerul site-ului, distinct de footerurile cardurilor.

## Omisiuni confirmate și corectate

- Playerul exista pe cardurile colecțiilor, însă cardul hero avea numai comutator pentru schimbarea imaginilor. Hero afișează acum melodia cu buton Play/Pause, prin același `MelodySample` folosit de colecții, fără player paralel și fără buton de download.
- Eticheta accesibilă a audiției concatena text românesc și titlul melodiei înainte de traducere; cheia rezultată nu exista în dicționar. Prefixul și titlul se traduc separat acum, inclusiv în EN.
- Caruselul hero se suspendă cât timp melodia lui este redată; redarea este oprită când cardul părăsește zona vizibilă sau pagina este ascunsă. Nu există autoplay audio. Înregistrările provin exclusiv din API-ul media existent și din aprobările sale.

- Eticheta publică din noul player reutilizează „Noapte de Halloween” / „Halloween Night”, conform selectorului de personalizare. Identitatea înregistrării originale nu este modificată. Funcția existentă este mutată într-un modul mic pentru a nu încărca validatoarele Zod pe hero.

## Celelalte cerințe confruntate cu implementarea

- Hero și 01 centrate, 02 dreapta și 03 stânga pe desktop; titluri/categorii/descrieri centrate. Mobil/tabletă: carduri centrate și fundal vizibil. Secțiunea 04 și personalizarea sunt centrate.
- Fundalurile hero/03 au versiuni tematice desktop și portret. Logo AVYRON din subsol: 92,4 px, +10% față de 84 px.
- Stiva plutitoare: coș, asistent și WhatsApp; coșul rămâne în meniu/subsol, fără notificare extinsă. Livrare și Retur sunt separate; `/retragere` este doar redirect către formular.
- Paginile relevante EN folosesc aceleași componente și URL-uri proprii; fără magazin EN alternativ. Metadatele/sitemapurile și excluderile private sunt urmărite prin auditul SEO existent.

## Stări care nu sunt declarate finalizate

Raportul publicării #129 consemnează separat performanța mobilă sub ținta 95, eroarea de procesare GSC a sitemapului principal în pofida preluării live reușite, urmărirea ciclului automat Trendyol, serviciile comerciale încă inactive, aprobarea celor cinci modele 360, validarea fizică a imprimării și verificările externe Google Business/Merchant. Acestea nu sunt înlocuite prin statistici sau aprobări fictive. Corecția prezentă nu activează servicii ori materiale nevalidate și nu schimbă stocuri, prețuri, plăți sau comenzi.
