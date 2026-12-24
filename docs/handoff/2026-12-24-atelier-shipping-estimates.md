# Estimări de livrare în Atelier · 24 decembrie 2026

Continuare locală pe `codex/storefront-back-control-20261224`, după `63304a2`. Rezumatul configurației afișează aproximativ 25 lei pentru curier la adresă, păstrează valoarea SAMEDAY easybox din politica publică și adaugă estimarea de 14,99 lei pentru Fan Curier Easybox. FANbox este în prezent o preferință de livrare în cont. La solicitarea expresă a administratorului, estimarea din Atelier este afișată fără mențiunea „Momentan indisponibil”, iar opțiunile de livrare efectiv disponibile sunt stabilite la checkout. Tariful final se confirmă după selectarea livrării. Textele sunt localizate RO/EN, iar valorile folosesc formatarea comună pentru RON/EUR. Valorile de referință din Atelier nu intră în calculul checkoutului, politica publică de livrare sau feeduri.

## Verificări

Preview local izolat cu D1 sintetic (curier 32 lei în politica de test și SAMEDAY 11,99 lei). Afișarea 25 / 11,99 / 14,99 lei și echivalentele EN verificate în WebKit mobil la 390 px și Chromium desktop la 1440 px, patru scenarii fără depășirea lățimii cardului. Capturi în `.local-artifacts/atelier-rates-20261224/`. 48/48 teste relevante, typecheck, lint (un avertisment preexistent în `CarrierMark.tsx`), build de producție și `cf:deploy:dry` finalizate. Fără migrare, push sau deploy. Publicarea cumulativă este amânată.
