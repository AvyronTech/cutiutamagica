# Marjă operațională, Atelier, atenție comenzi și notificări Vot Magic

## Bază și izolare

Ramură locală `codex/profit-atelier-attention-vote-20261221`. Referința remote confirmată `codex/cutiuta-cloudflare-final` este `83aef785b60774e5a92f31f61ba827f612a18e5c`. Baza directă este `39c5431` (patch-ul Melodii/livrare/recuperare Atelier, după `63bcf31` catalog/SEO). Această dependență este deliberată: fișa personalizată din coș redeschide exact configurația prin fluxul de recuperare deja implementat. Patch-ul exportat conține exclusiv această rundă, fără a republica cele două patch-uri precedente sau patch-ul GA4/Jurnal. Worktree-ul principal și munca marketing au rămas intacte.

Migrare append-only `0154_operational_attention_vote_notifications.sql`: setări de prag cu valori NULL, vedere SQL a excepțiilor, configurarea activării pe candidat și înscrieri criptate individuale. Migrarea pleacă din schema 153 a bazei directe. Copie locală izolată migrată la 154, `PRAGMA foreign_key_check` = 0. Nicio migrare, comandă, plată, factură, stoc sau configurare din producție nu a fost modificată.

## 1. Marja operațională

- Aceeași bază contabilă operațională folosită de raportarea existentă: valoarea comenzii după reduceri și rambursări, în moneda sa, inclusiv transportul facturat clientului. Încercările provizorii de plată nu sunt vânzări. Anulările și refuzurile active au venit zero; cheltuielile confirmate rămân. Fără recalcularea fiscalității sau alocarea unei rambursări în mod arbitrar între produs și transport.
- Costurile produselor provin exclusiv din `order_items.unit_cost_bani`, valoare istorică. Dacă lipsesc, nici costul de achiziție curent al variantei, nici calculatorul de planificare, nici costul agregat estimat al comenzii nu sunt folosite drept substitut. Acum este necesară înregistrarea costului istoric pe linie pentru comenzi fără această evidență. Costurile agregate existente rămân un indicator orientativ separat.
- Registrul `financial_entries` furnizează costurile dus/retur, comisioanele și consumabilele/ambalajul numai când sunt alocate și clasificate explicit; costurile comune nu se repartizează. Valorile confirmate zero, estimările de AWB și valorile lipsă sunt distincte. Costurile neclasificate sunt afișate informativ și nu se scad din nou. Comisioanele Trendyol provin din anexele de vânzare/retur, fără a scădea din nou decontul net; dacă un registru suprapus nu poate fi reconciliat, rezultatul rămâne parțial.
- Fișa comenzii afișează sursele și referințele; Financiar păstrează propriul selector de perioadă/monedă și adaugă acoperirea marjei pe Site/eMAG/Trendyol, comenzi incomplete, deschiderea fișei și comparație de SKU pentru comenzi cu un singur SKU. Acces conform permisiunilor existente `orders.read` și `dashboard.read`.

## 2. Personalizarea confirmată și producția

- Rezumatul existent al checkoutului este completat cu o fișă unică, inclusiv fotografia **deja decupată**, referință privată protejată de autentificare, finisaj, ton, melodie, opțiuni, cantitate și subtotal/transport/total. Costul necunoscut al transportului rămâne neconfirmat. Clientul bifează explicit revizia și valorile afișate, iar schimbarea destinației/quote-ului/cantității/configurației sau prețului invalidează acordul anterior. Reîncercările idempotente ale aceleiași comenzi rămân posibile. Checkoutul autoritativ verifică totalul și disponibilitatea ca înainte.
- Direct din Atelier, revenirea la editare închide dialogul. Din coș, editarea deschide fluxul anterior de recuperare pentru ID-ul exact. GET `/api/v1/workshop/configurations/:id/summary` cere proprietarul configurației și existența imaginilor private, `private, no-store`; nu expune fotografii în URL-uri publice sau analytics.
- Snapshotul existent (`studio_configurations.snapshot_json` → `order_items.personalization_json`) păstrează fotografia, coordonatele, zoomul, rotația, profilul dimensional, opțiunile, ID-ul și data confirmării ori revizia ciornei. Producția citește exclusiv snapshotul comenzii. Fișa operatorului arată imaginea inițial aprobată și încadrarea, separat de eventualele fișiere procesate. Blocarea printului pentru profil fizic neverificat rămâne activă. Nu s-au rescris istoricele.
- Rezumatul este parte din checkoutul normal și dialogul Atelier. Fluxurile dedicate gift-direct/corporate păstrează contractele existente de configurare și snapshot; nu au fost reproiectate în acest patch.

## 3. Necesită atenție

- Filtru afișat în Comenzi, combinabil cu filtrele curente și paginarea. O singură comandă, una sau mai multe explicații, proveniența și data fiecărei dovezi.
- În urma confirmării utilizatorului, pragurile de expediere după plată, factură după livrare și decont ramburs sunt configurabile de administrator, pornind NULL. Fără prag nu se inventează întârzieri. Eroarea fiscală explicită/reconcilierea necesară rămân excepții verificabile. Nu au fost introduse promisiuni ale curierului.
- Încasarea rambursului de la destinatar și viramentul către magazin sunt evidențe diferite. Dispariția motivului necesită dovadă de decont confirmat în datele existente (metadată explicită sau poziție payout confirmată), nu doar `Livrat`. Dacă furnizorul nu oferă încă dovada decontării, indicatorul rămâne neconfirmat. Nu există acțiuni de remediere automate, emitere de facturi sau notificări externe.

## 4. Vot Magic

- Butonul apare doar după confirmarea serverului sau restaurarea unui vot confirmat. Formularul este ascuns până la click, focus automat, validare e-mail, stare de succes, anulare fără retragerea votului. Formular RO/EN, fără e-mail în statisticile publice sau analytics.
- Înscrieri legate de identitatea permanentă a propunerii și deduplicate după HMAC al e-mailului normalizat; e-mailul este AES-GCM criptat cu infrastructura existentă. Identitatea propunerii rămâne protejată dacă a avut înscrieri chiar și după resetarea voturilor. Admin vede separat voturi, înscrieri și trimiteri.
- Produsul trebuie ales explicit din oferta publică disponibilă. Activarea este unică și auditată. Expedierea are o a doua aprobare explicită în admin, loturi de maximum 20, verificare disponibilitate înainte de expediere, claim atomic și idempotency key pe înscriere folosind transportul existent. Eșecurile incerte intră în verificare; nu sunt retrimise automat. Linkul semnat permite renunțarea prin POST, GET doar afișează confirmarea. E-mailul criptat este eliminat după trimitere/renunțare, hashul de deduplicare rămâne. În preview mecanismul de transmitere reală este dezactivat, testul folosește un transport simulat. Nicio activare sau trimitere reală.

## Verificări și rezultate

- Teste țintite: 5/5 trecute, incluzând două profiluri de Atelier, două revizii cu fotografie/crop, schimbarea ulterioară a profilului, fișa de producție din snapshot, profit pe canal, motive de atenție și rezolvare, vot și notificare simulată. Retestarea calculului/filtrului după alinierea finală la `registeredOrderSql`: 2/2.
- Suite completă Vitest: 142/143 fișiere, 1054/1055 teste trecute. Un test preexistent, `emag-collector-client.test.ts` (subproces sintetic cu control de interval între cereri), a eșuat în rularea paralelă. Reluare izolată: toate cele 3 teste ale fișierului au trecut. Niciun fișier al colectorului eMAG nu este modificat. Nu considerăm rularea integrală fără eșecuri. Reluarea izolată a testului cu toate cele trei cazuri a trecut imediat după suite, în 2,83 secunde.
- Typecheck final cod 0. Lint final cod 0, un avertisment preexistent în `src/admin/CarrierMark.tsx`. O rulare concurentă a lintului detectase un fișier minificat temporar generat de Wrangler; după încheierea dry-run-ului rerularea a trecut. Build și `npm run cf:deploy:dry` final cod 0, manifestul administrativ verificat.
- Chromium desktop 1440 × 1000 și mobil emulat 390 × 844: Comenzi/atenție, financiar și fișă de marjă afișate corect și fără overflow. Capturile folosesc praguri sintetice 24/24/48 ore, resetate după probe la NULL. Adminul local vede separat voturi și înscrieri.
- Checkout local desktop/mobil: fotografie privată 550 × 410 încărcată, fișa de confirmare și bifa clientului verificate. În browser am redeschis configurația, am debifat ambalajul și am deschis din nou plata, cu același fișier aprobat, o configurație nouă, preț actualizat și bifa confirmării din checkout resetată. Nicio comandă nu a fost transmisă. Transport calculat 25 RON în fixture, respectiv transport neconfirmat într-un scenariu cu date interceptate local. Testele de comandă/producție confirmă exact snapshotul aprobat și blocarea profilului neverificat. Nu s-au făcut plăți sau comenzi reale.
- Vot Magic mobil RO/EN: vot eșuat simulat, absența butonului, vot reușit, formular închis înainte de click, focus e-mail, invalid local, înscriere validă și repetată, restaurare după reload, fără erori JavaScript observate. D1 local a confirmat un vot, o înscriere și zero activări. Trimiterea unică după activare a fost simulată prin testul de serviciu. Capturile după ajustarea contrastului și a formularului compact sunt din buildul final.
- Preview loopback `http://127.0.0.1:8199/`, `200` și header `X-Robots-Tag: noindex, nofollow`; D1 și R2 izolate. Capturile private rămân în `.local-artifacts/profit-atelier-attention-vote/`. Nu există preview extern sau publicare în producție. Voturile și înscrierile sintetice au fost resetate după probă pentru a permite testarea ulterioară a preview-ului. Datele comerciale din fixture sunt fictive.

## Fișiere schimbate

- `cloudflare/d1/migrations/0154_operational_attention_vote_notifications.sql`
- `docs/handoff/2026-12-21-profit-atelier-attention-vote.md`
- `src/admin/pages/Financiar.tsx`
- `src/admin/pages/MagicVotePanel.tsx`
- `src/admin/pages/OrderAttention.tsx`
- `src/admin/pages/OrderMargins.tsx`
- `src/admin/pages/Orders.tsx`
- `src/admin/pages/VoteNotificationControls.tsx`
- `src/admin/pages/WorkshopProduction.tsx`
- `src/components/checkout/CheckoutPage.tsx`
- `src/components/checkout/WorkshopApprovedSummary.tsx`
- `src/components/site/MagicVote.tsx`
- `src/components/site/VoteNotification.tsx`
- `src/i18n/en.json`
- `src/lib/admin-contracts.ts`
- `src/lib/admin.functions.ts`
- `src/lib/magic-vote.ts`
- `src/lib/order-attention.functions.ts`
- `src/lib/order-attention.ts`
- `src/lib/order-margin.functions.ts`
- `src/lib/order-margin.ts`
- `src/lib/workshop-approved.ts`
- `src/lib/workshop-dossier.ts`
- `src/server/api/magic-vote.ts`
- `src/server/api/workshop-configurations.ts`
- `src/server/checkout.test.ts`
- `src/server/db/admin.repository.ts`
- `src/server/services/order-margin.ts`
- `src/server/services/vote-notifications.ts`
- `src/styles/gift-vote.css`
