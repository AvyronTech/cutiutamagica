# Prețuri: producție, limbi și scenarii de coș

Verificat după PR #150, runtime `ef397ce1-b805-422d-b9a9-ac143b8b19c0`, distribuție 100%, cod `afb7732`.

## Sursa adevărului

Citirea read-only din D1 a confirmat că `promotion_website_volume_2`, valoare istorică 7500 bani, prag 2, are status **ended**. Oferta nu a fost reactivată și nu s-au modificat prețuri ori date comerciale în producție. Capturile anterioare de QA cu 75 lei/bucată proveneau din baza locală cu oferta istorică activă; nu reprezentau prețuri publice sau prețuri speciale pentru engleză. Baza locală a fost aliniată la status ended, fără operații remote de scriere.

Catalogul public actual, identic RO/EN:

| Model | Preț / bucată | Referință documentată |
| --- | ---: | ---: |
| Pisicuță și Lună | 119 lei | 129 lei |
| You Are My Sunshine | 119 lei | 129 lei |
| Halloween | 124 lei | 139 lei |
| Winter Is Coming | 129 lei | 149 lei |
| Harry Potter Intro WB | 139 lei | 149 lei |

Exemple fără oferta de cantitate încheiată: două cutiuțe de 119 lei = 238 lei, cinci = 595 lei; câte una din cele cinci disponibile = 630 lei. Aceste valori sunt un instantaneu, nu constante de introdus în cod; administratorul și catalogul rămân autoritativi.

## Probe reale

`scripts/audit-storefront-prices.mjs` folosește catalogul API al originii testate și compară 60 de cazuri RO/EN: cele cinci modele, cantități 1/2/5, preț/referință din pagina produsului și bara mobilă, catalog complet/filtrat și coșuri salvate. Verifică separat HTML fără scripturi și Offer.price / priceCurrency în datele structurate pentru toate cele zece pagini RO/EN. Coșurile cu câmpuri de preț vechi de 75 lei sunt simulate numai în localStorage; aplicația ignoră acele câmpuri și folosește catalogul actual. Nu se trimit comenzi sau plăți.

`scripts/test-mini-cart-browser.mjs` compară prețurile rândurilor și totalul cu API-ul originii. Implicit testează lipsa unei oferte active. Un scenariu local cu ofertă activă necesită parametrul explicit `CART_QA_ACTIVE_PROMOTION='{"unitPrice":75,"minQuantity":2}'`; parametrul schimbă numai așteptările testului, niciodată datele aplicației. Nu presupuneți că oferta locală este activă și în producție.

Probele live au trecut pe Chromium 320/390/768/1440 și WebKit 390, plus auditul detaliat RO/EN în Chromium 390. Mini-coșul, catalogul centrat, lipsa asistentului în catalog, limitele de cantitate, economiile, totalul, gesturile native Chromium și checkoutul fără trimitere au trecut. Capturi și rezultate: `.local-artifacts/catalog-mini-cart/live/` și `.local-artifacts/price-scenarios/`.

Acest lot adaugă probe și documentație; nu schimbă runtime-ul magazinului și nu necesită un nou deploy al aplicației. Verificările de compilare, dry-run, typecheck și cele 637 teste rămân cele ale arborelui aplicației publicate prin PR #150. CI verifică separat revizia de QA. Receipt-ul PR-ului consemnează sincronizarea finală.
