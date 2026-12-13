# Stabilitatea derulării automate și navigării

Bază `581fa31`, ramură `codex/carousel-scrollability-guard`. Corecție găsită la verificarea live a CTA-urilor și meniului din PR #143; aspectul publicat rămâne păstrat.

## Defect și remediere

În producție existau trei recenzii care încăpeau simultan pe desktop. Embla expune o singură poziție de derulare. Pluginul auto-scroll 8.6.0 nu își inițializează scrollBody în acest caz; un apel extern play urmat de stop putea lăsa motorul fără scrollBody și producea `Cannot read properties of undefined (reading 'seek')` la scroll/navigare. Stackul real indică bundle-ul embla-carousel-auto-scroll.

`ReviewCarousel` verifică numărul real de poziții înainte de play și reevaluează la reInit. `ProductCardCarousel` face aceeași verificare în callback, inclusiv în timpul redimensionării. Ambele invalidează callbackurile observatorilor/microtaskurilor la cleanup. Caruselele cu mai multe poziții își păstrează derularea automată și controalele existente; reduced motion rămâne respectat. Fără modificări de design sau dependențe.

## Verificare

Regresia `scripts/test-landing-menu.mjs` aduce caruselul de recenzii în viewport înainte de navigare, așteaptă activarea pluginului și verifică mișcarea efectivă pe mobil în profilul normal, apoi CTA-urile și absența erorilor JS. Trei recenzii sintetice sunt fixtures numai în D1 local, în `.local-artifacts/carousel-scrollability/review-fixtures.sql`; nu se creează recenzii în producție. Rezultatele înainte/după și publicarea sunt în receipt-ul PR-ului. Nu se trimit comenzi, plăți sau mesaje reale.

Fără migrări, API-uri noi, modificări de preț/stoc sau costuri. Rollback prin versiunea Worker anterioară, fără restaurare DB.
