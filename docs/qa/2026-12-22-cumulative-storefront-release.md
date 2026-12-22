# Lot cumulativ storefront · 22 decembrie 2026

## Scop

Referință inițială `8149ee5` (PR #210). Lotul preia cele șapte commituri locale, cu rapoartele și capturile dedicate din `docs/qa/`: Melodii, subsol, Ghiduri, Corporate, Jurnal, navigare Înapoi, scena universală și Atelier, termeni, Message Studio, Despre noi, Cont și Autentificare. Integrarea anterioară #208 și modelele retrase rămân respectate.

## Măsurare și monitorizare

- Registrul canonic RO/EN de navigare alimentează măsurarea pentru paginile publice; contul și autentificarea sunt excluse ca surse. Nu se includ URL-uri private sau parametri. GA4 și evenimentele interne necesită consimțământ; cumpărarea confirmată rămâne un eveniment de server.
- Conversiile intermediare măsoară căutarea de mesaje, deschiderea editorului, trecerea la felicitare, exportul/adăugarea felicitării, oferta Corporate salvată, CTA-urile Jurnal și votul/notificarea confirmate. Conținutul mesajelor, e-mailul, datele firmei și datele clientului nu sunt trimise în payloadurile noi.
- Pagini și experiențe afișează indicatori specifici fiecărei funcții și include pagina principală, Melodii, Despre noi și Ghiduri. Rezultatele reprezintă interacțiuni măsurate, nu clienți unici sau atribuirea unei comenzi la un CTA.
- Migrare D1 aditivă 0157 extinde enumerarea evenimentelor prin copierea agregatelor existente în aceeași schemă; indexul este recreat. Testul SQLite păstrează agregatele vechi și acceptă un eveniment nou.

## Actualizare documente de descoperire

Generația cache-ului de sitemap a fost schimbată pentru reconstrucția imediată a inventarului după release, cu fallback la ultima versiune validă în caz de indisponibilitate D1. Datele `lastmod` reflectă actualizările editoriale din 22 decembrie, inclusiv Message Studio și articolele Jurnalului, iar `llms.txt` descrie explicit pagina Despre noi în ENG.

## Rapoarte înainte de release

Consultate pe 22 decembrie 2026: ambele proprietăți GSC aveau câte 56 pagini indexate, 7 fragmente de produs și 7 înregistrări Merchant valide, 27 breadcrumb și 18 fragmente de recenzie valide; zero probleme de securitate sau acțiuni manuale. Rapoartele de indexare aveau 12 excluse domeniu și 11 prefix, inclusiv 404-uri deforme, rute private/noindex, redirecționări și semnale canonice istorice. Rutele intenționat invalide trebuie să răspundă 404, iar cele private să rămână în afara sitemapului. Date Core Web Vitals insuficiente. Sitemapurile existente erau procesate cu succes (83 URL-uri); construcția nouă produce 31 URL-uri core și 41 ghiduri, plus inventarul dinamic.

Bing: sitemap procesat, 77 URL-uri descoperite; scanarea nouă era în coadă. Merchant: 6 oferte aprobate, zero oferte cu probleme. Se verifică din nou inventarul live și se notifică doar rutele publice canonice după publicare.

Starea validării/publicării efective se documentează în handoff după confirmarea Workerului și sincronizarea furnizorilor.
