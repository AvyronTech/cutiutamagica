# Landing și fișele produselor — corecții după cerințele finale

Bază `7eb74ef`, ramură `codex/landing-quantity-product-gates`. Cerința finală distinge funcțiile comune de poziționările mobile.

## Pe ambele tipuri de dispozitive

- Caruselele 01–03: minus în stânga prețului și plus în dreapta, cantitate individuală pe model, total actualizat prin ProductPrice/productSelectionPrice și promoția reală din ShopProvider; adăugarea folosește cantitatea selectată, păstrând limitele comerciale existente. Nu se inventează prețuri sau reduceri.
- Rândul de sub „Găsește cutiuța ta” rămâne pe un singur rând; decorul SVG existent al upbarului este mai vizibil, fără imagini/biblioteci suplimentare.
- Progresul dintre cele trei carduri de sub hero se actualizează și pe profilurile balanced/minimal/mobile. Este feedback direct la scroll, nu animație autonomă; rAF grupează actualizările, reduced motion nu blochează informația de progres.
- Butonul dedicat Personalizează de lângă cumpărare este eliminat din fișele produselor. Accesul la pagina/configuratorul existent din meniul principal rămâne păstrat.

## Numai pe mobil, sub 768 px

- Galeria produsului și recomandările își recapătă geometria anterioară: se elimină gutterul drept introdus pentru galerie/recomandări și suprascrierea care mărea slide-urile compacte ale recomandărilor. Geometria caruselului „În curând” din catalog rămâne păstrată. Cardurile landing 01–03 își păstrează poziționarea actuală; desktopul nu este repoziționat.
- Coșul/asistentul apar când blocul Test Drive intră în viewport; se retrag la revenirea deasupra lui. Pe desktop se păstrează regula de afișare anterioară.
- Bara inferioară de cumpărare apare când centrul titlului „Povestea cutiuței” ajunge la mijlocul ecranului, în loc de pragul arbitrar 560 px. Footerul continuă să ascundă controalele și bara.
- La rotirea/redimensionarea ecranului, coordonatele și pragul produsului sunt recalculate. Politica hero și excepția adăugării din hero rămân păstrate.

Fără migrații, servicii noi, modificări de stoc/preț ori date comerciale. Validarea prețului/cantității rămâne pe server. Rezultatele verificărilor desktop, mobil, WebKit și ale navigării/coșului sunt în receipt-ul PR-ului; capturi și scripturi în `.local-artifacts/landing-product-corrections/`. Testele nu trimit comenzi/plăți/mesaje reale. Rollback prin versiunea Worker anterioară, fără restaurare DB.
