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

## Publicare și verificare live (lot principal)

- PR #211, revizie testată `3017f46`, merge `c759089da244da09cc6ba8dfa00ef8e9b0e1d227`, același tree Git. Cloudflare `cutiuta-magica-store`: Worker `c10e01ca-fe86-4383-8768-b2555a285ea9`, deployment `f28109bc-9eba-42ca-8601-78f785c856a8`, 100% trafic la 09:40:50 UTC. D1 157, 848 agregate și 16 comenzi păstrate, `foreign_key_check` fără rânduri.
- GitHub Actions [51023389480](https://github.com/AvyronTech/cutiutamagica/actions/runs/51023389480): 1078 teste/146 fișiere, typecheck, lint (un avertisment Fast Refresh preexistent), security check, audit npm și dry-run trecute. 86 combinații rută–viewport Chrome/WebKit, zero eșecuri; 10 scenarii de resurse critice. Verificarea locală cu cereri interceptate a confirmat zero evenimente fără consimțământ; cu acord, pagini RO/EN distincte, acțiuni Message Studio, CTA Jurnal, `product_view` și `add_to_cart` în ambele limbi. Nu au fost transmise evenimente fictive în GA4 live.
- `release:verify-live`: 21 redirecționări, 16 verificări de sitemap, 10 verificări de domeniu, 84 URL-uri canonice, 84 preview-uri sociale, 126 imagini, 6 produse și 6 oferte Merchant, zero probleme obligatorii și zero pagini orfane.
- În ambele proprietăți GSC, `sitemap.xml?revision=c759089` și `sitemap.txt` au fost procesate cu 84 URL-uri, core cu 31, ghiduri cu 41, produse cu 12. Trimiterea URL-ului XML simplu a afișat din nou statusul GSC „Nu s-a putut prelua”, deși endpointul funcționează, iar varianta revizuită a fost procesată. Solicitări de crawl confirmate pentru Despre noi EN, Melodii RO/EN și Jurnal RO/EN. Cele două versiuni Jurnal erau deja indexate. Procesarea solicitărilor și selecția canonică ulterioară aparțin Google.
- Bing: sitemapul principal retrimis cu succes și în procesare; IndexNow HTTP 200 pentru 31 de URL-uri verificate. Merchant: actualizarea sursei Catalog oficial RO la 11:45 EET, șase produse, fișier fără probleme. Toate ofertele erau aprobate înainte de actualizare.

## Verificare punctuală după scanarea Bing din 21 decembrie

Scanarea publicată ulterior: 82 pagini, zero erori, 25 avertismente privind atributul `alt` și 10 privind lungimea titlului. HTML-ul live a fost verificat pe toate cele 84 URL-uri: zero elemente `<img>` fără atribut `alt`. Imaginile decorative sau redundante folosesc corect `alt=""` pentru accesibilitate; nu li se adaugă text artificial. Auditul SEO a fost extins pentru a semnala omiterea reală a atributului. Titlurile de căutare ale celor 12 versiuni de articol și indexului EN au fost scurtate editorial, păstrând H1, URL, canonical, hreflang și conținut. Testul Jurnal verifică unicitatea și lungimea recomandată pentru titlurile predefinite.
