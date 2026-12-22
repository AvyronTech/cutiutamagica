# Meniu vizitator și Vot Magic · 22 decembrie 2026

## Scop

- Meniul păstrează destinațiile contextuale ale magazinului. Arhiva este între Livrare și Retur, Jurnalul este evidențiat imediat înainte de cont, iar personalizarea încheie meniul. Contul vizitatorului folosește un card auriu cu două rânduri distincte, adaptate limbii.
- Secțiunile 04 și 05 împart un singur fundal cinematic, inclusiv în varianta cu mișcare redusă. Nu se introduc imagini, efecte sau biblioteci noi. Cardurile de vot păstrează geometria compactă și afișează titlurile centrate.
- Migrarea aditivă 0156 actualizează titlurile celor trei candidați existenți în RO/EN, identificându-i după ID, titlul anterior și imagine. Păstrează voturile, înscrierile, imaginile și statutul. Revizia documentului catalog este incrementată pentru actualizarea HTML.

## Verificare în preview local

- WebKit 390×844 RO/EN, Chromium 320×568 RO și 1440×900 RO/EN: ordinea și legăturile meniului, titluri și imagini corecte, fără overflow sau excepții JavaScript. Fundal comun pentru 04/05, în modurile standard și cu mișcare redusă.
- Mobil: navigare în carusel, vot confirmat, apariția acțiunii de notificare și resetare. Pe Chromium, coșul s-a deschis din meniu și butonul de cont a navigat în `/auth`.
- Bază D1 izolată: migrarea 0156, integritate și chei străine verificate; test de regresie cu vot și înscriere sintetice pentru păstrarea identităților.
- Capturi în [mobile-menu-vote-2026-12-22](mobile-menu-vote-2026-12-22/), inclusiv variantele RO/EN, ecran îngust și desktop.
