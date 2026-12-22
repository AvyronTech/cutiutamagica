# Contul clientului, Magic Stars și preferințe de livrare — 22 decembrie 2026

Ramură locală cumulativă `codex/product-extra-magic-refinement-20261222`, din `89b414a`; ramura de referință observată `f545805`. Migrare aditivă `0159_customer_rewards_delivery_preferences.sql`. Preview local izolat pe `http://127.0.0.1:8202/cont` și `/en/account`. Nu s-au efectuat scrieri în producție.

## Fluxuri

- Bara în cont are navigare Înapoi în interiorul paginii și deconectare în dreapta. Contul și preferințele private au în continuare autentificare și noindex.
- Magic Stars reutilizează invitația existentă după o comandă livrată eligibilă. Codul este generat idempotent și vizibil numai titularului. Activitatea „Primul moment salvat” este dezactivată și ascunsă; creditele istorice sunt păstrate.
- Dovada colecției este salvată în R2 privat, cu lista modelelor din catalog public capturată la trimitere. Sunt permise una–trei imagini JPEG/PNG, maximum 5 MB fiecare și 12 MB cumulat. Admin / Magic Rewards / Colecții completate poate vizualiza fotografiile cu permisiune, aproba sau respinge cu observație. Aprobarea și creditul de 15 stele sunt într-un batch D1, cu versionare, unicitate și audit. Un răspuns incert al D1 nu șterge fotografii posibil asociate unei solicitări salvate.
- Caruselul de recenzii are gesturi native, săgeți și formular compact cu rating, text, consimțământ și fotografie opțională. Refolosește moderarea recenziilor și recompensa `review_approved` deja existentă. Nicio stea nouă nu se acordă înainte de aprobare.
- Calendarul salvează mai multe momente anuale, modelul ales și opțiunea de felicitare. Disponibilitatea modelului și prețurile se confirmă la cumpărare. Mementourile folosesc datele existente și detaliile opționale.
- Portofel și livrare păstrează mecanismul de carduri existent, adresa de curier (inclusiv destinatar și telefon distincte) și două preferințe independente de locker. Punctele sunt identificate în directoarele SAMEDAY SmartShip și FANbox. SAMEDAY poate fi selectat explicit în checkout cu tarif recalculat. FANbox se poate căuta și salva ca preferință; utilizarea în checkout depinde de activarea serviciului de expediere și ofertele de transport FANbox. Nu s-au schimbat tarifele, integrările comerciale sau furnizorii de plată.

## Sursa FANbox

Harta oficială FAN Courier utilizează directorul public `https://api.fancourier.ro/reports/map/pickup-points`, filtrat după `searchBy` și `types[]=2`. Cererea publică pentru București a răspuns 200 cu puncte reale. Worker-ul citește server-side numai directorul, validează identificatorii și limitează rezultatele. API-ul contractual de expediere rămâne separat. [Documentația FAN Courier](https://www.fancourier.ro/wp-content/uploads/2025/09/RO_FANCourier_API_130825-1.pdf).

## Evidențe QA

Migrarea 0159 a fost repetată pe baza locală sintetică cu schema 158; schema este 159. Exemplele de comenzi, conturi, adrese, imagini și puncte folosite în browser sunt fictive. Capturile sunt în `customer-account-2026-12-22/`.

- Suită integrală: 146 fișiere, 1095/1095 teste trecute. Suită `customer-access` repetată pe codul final: 15/15.
- `npm run typecheck`, `npm run lint`, `npm run cf:deploy:dry` (include build de producție și validarea manifestului) și `npm run security:check`: trecute. Lint are un avertisment preexistent în `src/admin/CarrierMark.tsx`. Security: zero constatări.
- WebKit 390 × 844: cont autentificat și layout RO/EN, generarea codului eligibil, fotografii private, recenzie, două momente de calendar, adresă distinctă și ambele puncte salvate după reload. Chromium 1440 × 900: admin verifică fotografia, aprobă colecția (15 stele exact o dată) și recenzia (3 stele, conform configurării curente), apoi contul afișează stările și registrul actualizat. Nicio eroare React în fluxul final.
- Chromium și WebKit: catalog, coș și checkout cu selectarea adresei/destinatarului salvat. Configurația locală nu activează Easybox la checkout. Salvarea și revalidarea ID-ului de locker sunt acoperite de teste și de fluxul Portofel; tariful real al curierului rămâne de verificat după lansare autorizată. Directorul FANbox a fost verificat în citire, fără activare contractuală.
- `/cont` și `/en/account`: HTTP 200 cu `noindex, nofollow`; endpointurile private de colecții și lockere răspund 401 fără autentificare.
