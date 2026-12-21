# Melodii, procesare prioritară și recuperare Atelier

## Bază și publicare

- Referință confirmată din remote: `codex/cutiuta-cloudflare-final`, `83aef785`.
- Ramură locală: `codex/melodies-delivery-atelier-20261221`. Baza directă este `63bcf319242cce61439850d3676df2bd01fe578f`, patch-ul precedent de catalog, Merchant și SEO. Ruta Melodii, mapa de limbă, sitemapul, subsolul și semnalele publice ale catalogului existau în acea bază. Acest patch adaugă funcționalitatea de prezentare și recuperare, folosind aceeași infrastructură. Patch-ul GA4/Jurnal este separat.
- Preview local pe loopback `http://127.0.0.1:8198/melodii` și `http://127.0.0.1:8198/en/melodies`, cu D1 și R2 izolate și `X-Robots-Tag: noindex, nofollow`. Canonicalele de lansare sunt pregătite pe domeniul public. Nu a fost publicat un endpoint extern și nu au fost modificate conturi externe.

## Melodii și modele

- Gruparea folosește titlul din catalog, care acordă prioritate configurației audio per produs. Cheia normalizează doar Unicode, apostroful, spațiile și capitalizarea; nu face potrivire aproximativă. Sunt cinci grupuri cu șase modele publice în fixture-ul verificat. Datele de disponibilitate și URL-urile vin din catalogul existent.
- Configurația audio publică cere media activă, aprobată, de tip audio, asociată produsului exact. Playerul comun păstrează exclusivitatea și `preload=none`. Fragmentul fiecărui model rămâne distinct. `Can’t Help Falling in Love` apare fără audiție.
- Lectura API publică a identificat două fișe vechi cu statut `coming_soon`, `lotr-rings` și `pirates`, deși capitolul 04 a fost înlocuit. Noua pagină și legăturile dintre modele le exclud explicit. Fișele vechi, stocurile, SEO-ul rutelor lor și statutul lor comercial necesită o reconciliere aprobată separat. Cele trei concepte din capitolul 04 și voturile existente nu au fost modificate și nu li s-a atribuit o melodie neverificată.
- Migrarea append-only `0153_melodies_display_names.sql` uniformizează afișarea Harry Potter WB și `Main Title (Game of Thrones)`, numai pentru valorile existente cunoscute. Migrarea 0143 rămâne autoritară pentru eticheta Pisicuță și Lună, You Are My Sunshine. Nu sunt schimbate fișierele audio, SKU-urile și slugurile.
- Preview-ul are trei fragmente locale, provenite din materialele aprobate din workspace (Pisicuță, Sunshine, Winter). Metadatele audio aprobate live pentru Harry Potter și Halloween au fost observate în citire, însă fișierele binare nu au fost disponibile în copia locală. Aprobarea strictă și asocierea same-product sunt acoperite prin test. Nu au fost descărcate fragmente externe.

## Procesare și transport

- `ProductDeliveryEstimate` afișează pregătirea în atelier și transportul după predare separat, în RO/EN. Serviciul `extra-priority` este definit în seed-ul existent la 2500 bani, `orderLevel:true` și cu prioritate pe masa atelierului. Nu există un SLA verificat pentru numărul de zile până la predare. Formularea păstrează beneficiul confirmat și solicită confirmarea termenului la predare. Taxarea și calculele comerciale sunt intacte.
- Am eliminat estimarea generală neconfirmată și din e-mailul de confirmare; când există o dată reală de la metoda aleasă, aceasta rămâne disponibilă. Confirmarea unui SLA concret și a orei-limită de procesare ar permite ulterior afișarea unui termen mai precis.

## Recuperarea configurației

- Checkout-ul păstrează 409 și are cod separat `STUDIO_CONFIGURATION_STALE`. Acțiunea duce către Atelier pentru configurația respectivă, prin ID opac, fără fotografii în URL. Conflictul de stoc păstrează contractul `ORDER_REJECTED`.
- GET-ul de recuperare cere autentificare și proprietarul exact, cu `private, no-store`. Fotografia este verificată ca disponibilă și aparținând clientului, iar configurația istorică rămâne imuabilă. Clientul revede crop-ul și opțiunile valabile. Opțiunile retrase sunt indicate explicit și necesită reconfirmare. Noua confirmare înlocuiește doar configurația veche în coș și nu rescrie ciorna independentă ori istoricul comenzilor.

## Verificări

- HTML înainte de JavaScript: RO/EN `200`, semnale reciproce hreflang, canonical propriu, cinci grupuri, șase linkuri corecte localizate, Sunshine o singură dată cu două carduri. Ruta și sitemapul local au header noindex.
- Chromium Chrome, desktop 1440 × 1000, mobil 390 × 844 RO/EN și 320 × 760 RO: fără overflow orizontal; audiții distincte, zero cereri media înainte de interacțiune, exclusivitate și pauză; imagini încărcate, fără erori JavaScript observate. Dispozitivele mobile au fost emulate, nu testate fizic.
- RO/EN: fișa standard, opțiune prioritară +25 lei și legătură către modelul cu aceeași melodie. Checkout cu oferte de transport interceptate local, fără dată și cu dată furnizată. Nu au fost plasate comenzi sau plăți reale.
- RO desktop și EN mobil: recuperare locală autentificată, opțiune arhivată marcată, acord explicit înainte de reconfirmare. Testul integrat cu fotografie sintetică verifică ID/crop păstrate, acces interzis din alt cont, stoc zero și configurație învechită ca răspunsuri distincte, snapshot istoric neschimbat și zero comenzi create.
- Capturile și patch-ul exportat se găsesc local în `.local-artifacts/melodies-delivery-atelier/`.

- Suite completă Vitest: 143 fișiere, 1052 teste trecute, zero eșecuri. Testul nou privind aprobarea audio și asocierea produsului a trecut și separat. `npm run build` și `npm run cf:deploy:dry` au trecut, inclusiv verificarea manifestului administrativ. Lint: zero erori, un avertisment preexistent în `src/admin/CarrierMark.tsx`.
- `npm run typecheck` a ieșit cu cod 0 după ultima modificare a codului. `git diff --check` a trecut.

## Fișiere schimbate

- `cloudflare/d1/migrations/0153_melodies_display_names.sql`
- `docs/handoff/2026-12-21-melodies-delivery-atelier.md`
- `src/components/checkout/CheckoutPage.tsx`
- `src/components/site/MelodySample.tsx`
- `src/components/site/ProductDeliveryEstimate.tsx`
- `src/components/site/ProductExtraMagic.tsx`
- `src/components/site/ProductStockStatus.tsx`
- `src/i18n/en.json`
- `src/lib/melody-catalog.functions.ts`
- `src/lib/melody-collection.test.ts`
- `src/lib/melody-collection.ts`
- `src/lib/workshop-recovery.test.ts`
- `src/lib/workshop-recovery.ts`
- `src/routes/melodies.css`
- `src/routes/melodii.tsx`
- `src/routes/personalizeaza.tsx`
- `src/routes/produs-cutiuta-muzicala-{$slug}.tsx`
- `src/server/api/product-experience.ts`
- `src/server/api/router.ts`
- `src/server/api/workshop-configurations.ts`
- `src/server/checkout.test.ts`
- `src/server/db/order.repository.ts`
- `src/server/services/customer-order-email.ts`
- `src/server/storefront-experience.test.ts`
