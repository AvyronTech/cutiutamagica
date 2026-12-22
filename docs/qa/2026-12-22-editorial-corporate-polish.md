# Rafinări storefront · Melodii, Ghiduri, Jurnal, Corporate și subsol

Revizie locală din `8149ee558709fa39b992c7b8137ec713a9b3b31d` (PR #210). Lotul rămâne local pentru aprobarea și publicarea cumulativă solicitate de proprietar. Fără modificări de date de producție sau migrare D1.

## Scop

- În subsolul comun, Personalizează Cutiuța este ultima destinație din Atelierul, în aceleași contexte comerciale în care era afișată anterior. Destinația EN are ruta proprie.
- Melodii are un hero centrat, cu scena existentă `music-box-world` și o singură navigare înapoi în interiorul hero-ului. Grupurile cu mai multe modele ocupă rândul complet, iar cele cu un model sunt compacte pe desktop. Catalogul, titlurile pieselor, drepturile media și playerul comun sunt aceleași.
- Ghiduri începe cu alegerea destinatarului, bugetului, emoției și opțiunilor, cu lecturile practice integrate la final; Jurnalul prezintă poveștile și articolele, cu trimitere separată către ghiduri. Articolul de lifestyle din arhiva editorială are legătură din Jurnal și breadcrumb/fallback corespunzător. URL-urile articolelor sunt păstrate, inclusiv cele doar în RO. Metadata huburilor și `lastmod` reflectă actualizarea.
- Corporate: model și cantitate pe același rând, câmpuri de dimensiuni proporționale, selecturi lizibile în WebKit, estimarea în același panou și configurare compactă pe mobil. Reducerile de 10% de la 20 și transportul gratuit de la 10 provin din funcțiile existente. Editarea temporară a cantității păstrează numele în ciornă; cererea transmite numai pozițiile incluse în cantitatea finală.

## Verificare

- Preview local izolat pe portul 8202, copie de test a schemei 156 și date sintetice.
- Nicio publicare externă; sitemapurile pregătite local, fără resubmit către GSC/Bing.
- 1068/1068 teste (146 fișiere), typecheck, lint (avertismentul preexistent `CarrierMark.tsx`), build de producție, verificarea bindingurilor și dry-run Cloudflare au trecut. Scannerul surselor: zero constatări.
- Preview: nouă răspunsuri HTTP 200 pentru cele patru perechi RO/EN de huburi și articolul de arhivă, canonical propriu, antet `X-Robots-Tag: noindex, nofollow`. Sitemapurile au aceleași URL-uri și opt date de actualizare schimbate.
- Capturi în [editorial-corporate-2026-12-22](editorial-corporate-2026-12-22/). Publicarea este amânată până la încheierea lotului; regula de publicare din AGENTS.md precizează acest flux.
- Chromium 1440×900 RO/EN și 320×568 RO, WebKit 390×844 RO/EN: toate scenariile de navigare, subsol, hero și configurator au trecut. Modelul și cantitatea sunt aliniate, câmpul de cantitate are maximum 98 px, câmpul de dată are maximum 208 px pe mobil. Optimizarea grupurilor de melodii păstrează cele două fragmente distincte pentru You Are My Sunshine, cu `preload="none"`. Fișierele audio nu au fost înlocuite.
- Corporate: cantitate goală în editare, 4/10/20 bucăți, păstrarea numelui la revenirea cantității, praguri comerciale și trimiterea simulată a unei cereri de ofertă. JSON-ul cererii conține doar pozițiile incluse în cantitatea finală, iar data opțională rămâne necompletată. Nicio cerere reală transmisă.
- La o rulare consecutivă WebKit EN, o cerere amânată a chatului a raportat eroare de acces la navigarea între documente. Reproba cu pagini noi în același context a trecut, inclusiv toate verificările configuratorului. Nicio eroare JavaScript în probele finale.
