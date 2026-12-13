# Carduri de catalog compacte pe mobil

Bază `61567fa`, ramură `codex/catalog-mobile-card-size`.

Cauza: sub 540 px grila permitea carduri de 370 px, cu fotografie pătrată și cantitate / adăugare pe două rânduri. La 390 px, primul card măsura aproximativ 358 × 685 px. Centrarea verificată anterior nu demonstra o dimensiune potrivită pentru mobil.

Corecție exclusiv în catalog, sub 768 px: carduri de maximum 280 px, centrate, cantitate și CTA alăturate, cu buton de cumpărare de minimum 44 px înălțime. Caruselul modelelor viitoare are aceeași limită, cu câte un card centrat. Fotografiile și textele sunt păstrate integral. Grila existentă cu două coloane între 540 și 767 px rămâne; desktopul, landingul, fișele individuale și mini-coșul nu primesc aceste stiluri.

Verificări: catalog complet / disponibil, RO/EN, Chromium 320/390/430/540/767/768/1440 și WebKit 390; dimensiuni, centrare, overflow, cantitate și preț, plus capturi înainte/după. Probe în `.local-artifacts/catalog-mobile-size/`. Typecheck, teste, lint, build și dry-run obligatorii înainte de livrare; rezultatele finale și versiunea publicată se consemnează în receipt-ul PR-ului. Fără migrări, prețuri modificate sau comenzi de test trimise. Rollback prin versiunea Worker anterioară.
