# Termeni și condiții · decembrie 2026

Lot local cumulativ peste `0e6e06e`, ramura `codex/storefront-editorial-corporate-polish-20261222`, de la `8149ee5`. Ruta oficială `/termeni-de-utilizare` rămâne în română, conform contractului existent `store-languages`. Canonicalul propriu, noindex/follow și excluderea din sitemap se păstrează.

## Scop

- Cuprinsul (11 secțiuni) este un singur bloc de navigare la finalul paginii, imediat înainte de subsol. Accesul rapid păstrează prețuri și livrare; linkul către politica și formularul de retur este în secțiunea aferentă. Pagina de confidențialitate își păstrează cuprinsul lateral/pliabil.
- Referința la achizițiile prin marketplace enumeră eMAG, Trendyol și Okazii, în funcție de platforma prin care s-a făcut achiziția. Nu modificăm starea conectorilor.
- Actualizat textul pentru stoc și coș, prețuri, plăți și facturare, confirmarea reviziei Atelier, cadouri achitate din străinătate cu livrare în România, cereri de ofertă corporate, procesare prioritară distinctă de transport, asistent și mesaje, felicitări gratuite în format digital și opțiunea tipărită la comandă, vot și notificarea voluntară. Beneficiul de retur se citește în continuare din politica activă în D1. Nu se introduc tarife, termene de tranzit sau disponibilități hardcodate suplimentare.
- Revizia editorială respectă regulile deja implementate în `src/features/gift-abroad/DiasporaPage.tsx`, `src/features/corporate/CorporatePage.tsx`, `src/features/magic/components/CardsPage.tsx`, `src/components/checkout/WorkshopApprovedSummary.tsx`, `src/components/site/ProductExtraMagic.tsx`, `src/server/services/invoice-eligibility.ts` și pagina Retur.

## Referințe și punct de verificare înainte de publicare

- Dreptul de retragere, costurile și excepția de personalizare: [Your Europe – dreptul de retragere](https://europa.eu/youreurope/citizens/consumers/shopping/returns/), [OUG 34/2014, versiune ANPC, art. 6 și 9–16](https://anpc.ro/anpcftp/legislatie/oug_34_140616.pdf), [OUG 140/2021, versiune ANPC](https://anpc.ro/download/379/vopsele/60618/ordona2-14.pdf). SAL rămâne canalul activ menționat în text, împreună cu ECC pentru achiziții transfrontaliere.
- Cerința de identificare și informare privind adresa geografică a comerciantului din art. 6 OUG 34/2014 și art. 5 Legea 365/2002 rămâne de validat cu administratorul înainte de publicare, inclusiv adresa distinctă pentru reclamații dacă este cazul. Paginile publice păstrează identificarea existentă așa cum a cerut proprietarul; nu se introduce în repo o adresă privată sau neverificată. Vezi și [revizia juridică din 15 decembrie](../handoff/2026-12-15-revizie-termeni-confidentialitate.md).
- Fără migrare, schimbări comerciale, acțiuni externe sau publicare în producție.

## Verificări

- Chrome 1440 și 320 px, WebKit 390 px: două acțiuni rapide, un cuprins cu 11 destinații valide după ultima secțiune și înaintea subsolului, navigare prin ancore, text corect al marketplace-urilor, canonical și noindex, zero overflow și zero excepții JS. În pagina de confidențialitate se păstrează cuprinsul inițial. SSR HTTP 200 cu textul nou; toate destinațiile interne din termeni răspund HTTP 200 în preview.
- Capturi: [desktop hero](terms-and-conditions-2026-12-22/desktop-hero.jpg), [desktop cuprins](terms-and-conditions-2026-12-22/desktop-contents.jpg), [mobil hero](terms-and-conditions-2026-12-22/iphone-hero.jpg), [mobil cuprins](terms-and-conditions-2026-12-22/iphone-contents.jpg), [320 px](terms-and-conditions-2026-12-22/compact-contents.jpg).
- Smoke local izolat cu date sintetice, Chrome 1440 și WebKit 390: autentificare, dashboard, catalog, fișă produs și coș trecute. Sesiunea QA temporară a fost eliminată.
- Typecheck, lint (un avertisment preexistent `CarrierMark.tsx`), build și `cf:deploy:dry` trecute. 42 de teste țintite (SEO, limbă, prețuri și sitemap) trecute. Preview: `http://127.0.0.1:8202/termeni-de-utilizare`.
- Suite integrală `npm test`: 1028 trecute din 1070; 42 de întreruperi exclusiv prin timeout de hook/test în 13 fișiere la rularea concomitentă cu buildul (patru procese). Reluare exactă a celor 42 de cazuri cu două procese, hookTimeout 60 s și testTimeout 90 s: toate 42 trecute în 56,51 s, fără modificarea testelor ori a codului de integrare. Astfel fiecare dintre cele 1070 de cazuri a trecut în una dintre cele două rulări. Rerularea a exclus cele 258 de cazuri deja trecute din fișierele afectate.
