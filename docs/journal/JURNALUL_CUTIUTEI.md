# Jurnalul Cutiuței — integrare și rafinare

Stare: versiune de evaluare integrată în ramura locală `codex/lovable-refinement-20261220`, fără publicare. Exportul original Lovable `a9699f6` (bază `d4be5dc`) este păstrat separat cu hash verificat. Referința curentă și rezultatele testelor sunt în handoff-ul lotului.

## Arhitectura și navigația

- `/jurnal` și `/en/journal` sunt paginile de intrare. Șase articole integrale bilingve au sluguri proprii păstrate din draftul original. `/articole`, `/cadouri` și Ghidurile existente nu sunt mutate.
- Ordinea paginii: hero despre Jurnal, povestea recomandată (Winter Is Coming), exact trei articole recente din lista editorială (excluzând recomandarea), apoi trei teme care oferă acces la toate articolele. Meniul utilizatorului include Jurnalul sub Ghiduri; subsolul magazinului include aceeași legătură.
- Fondul hero reutilizează biblioteca cinematică a magazinului; zona de lectură are decor original generat pentru Jurnal, cu texturi și lemn cald. Masterul generează variante WebP de 1600 px și 768 px (172 KiB / 43 KiB); dimensiunea nativă este 1672 × 941. Cardurile rămân opace. Imaginea Open Graph proprie este 1200 × 630.
- Antetul Jurnalului rămâne editorial cu legătură către magazin și perechea RO/EN a paginii. Subsolul folosește designul comun al magazinului într-o variantă compactă editorială. Include logo-ul AVYRON din `src/assets/avyron-footer.webp`, linkuri spre magazin, atelier, ghiduri, livrare, retur, contact, documente juridice și setări cookie; bannerele ANPC/Stripe/NETOPIA rămân exclusiv în footerul comercial existent.
- Rutele EN sunt explicite, deci nu suprapun `languagePair()` al magazinului. Linkurile către produsele și serviciile existente sunt localizate prin mecanismul de rescriere al routerului. `src/routeTree.gen.ts` este regenerat automat.

## Conținutul și sincronizarea datelor

- Winter Is Coming: articol amplu despre Casa Stark, Winterfell, emblema direwolf, deviză, contextul debutului serialului, semnificație, gravură, mecanism și cadou. Interpretarea jurnalistică este distinctă de datele despre universul ficțional; sursele editoriale sunt site-ul autorului George R. R. Martin, HBO și ghidul Sky. Nu se pretinde licență sau afiliere. Imaginile fizice ale produsului sunt cele confirmate în galerie.
- Pisicuță și Lună: denumirea melodiei corectată la You Are My Sunshine, în RO/EN. You Are My Sunshine (celălalt model) păstrează propria poveste. Celelalte articole sunt rafinate pentru situații reale de dăruit, dimensiunile modelului Halloween, opțiunile Atelierului și ridicarea prin SAMEDAY easybox. Oferta și termenul real rămân cele afișate la comandă.
- `journalProduct()` reutilizează `loadStorefrontPricing()` și `catalogProducts()` pentru articolele care duc la un produs. Loaderul furnizează produsul din catalogul autoritativ; prețul și disponibilitatea din CTA folosesc această sursă, fără valori statice fictive. În caz de eroare temporară articolul rămâne accesibil; dacă modelul lipsește din catalog, CTA conduce la colecție. Pentru articole de serviciu se păstrează CTA către personalizare sau livrare.
- Fiecare articol încheie lectura cu CTA contextual, după articolele înrudite. Timpul de lectură se calculează din text. Distribuirea și copy link folosesc mecanismul existent. Nu există CMS, migrații D1, servicii plătite sau integrare live suplimentară.

## SEO și lansare

- Metadate individuale, canonical propriu, hreflang reciproc, JSON-LD `Blog`/`BlogPosting`/`BreadcrumbList`, descriere și imagine Open Graph proprie. Datele de produs din CTA provin din catalog și nu sunt dublate în schema editorială.
- `JOURNAL_ROBOTS = "noindex, follow"` pe toate rutele pentru etapa de rafinare. La publicarea comună autorizată, se actualizează data editorială a lansării, robots, sitemap XML și TXT, indexul de ghiduri (dacă se justifică), `llms.txt`, auditul SEO și anunțarea prin IndexNow. Se verifică 14 URL-uri canonice, linkuri interne și 404 pentru sluguri inexistente înainte de solicitarea indexării. Nu a fost făcută încă nicio cerere de indexare.
- Fișierele originale ale draftului rămân în arhiva verificată; documentul de față reflectă starea rafinată și înlocuiește inventarul de machetă.

## Verificări

- Catalogul public live a confirmat cele patru destinații canonice ale produselor (Winter Is Coming 129 RON, Pisicuță și Lună 119 RON, You Are My Sunshine 119 RON, Halloween 95 RON, toate InStock la verificare). Valorile sunt probe, nu constante ale articolelor. Previzualizarea locală folosește un catalog de test, iar pagina publicată va folosi D1 real.
- Toată suita aplicației: 974 teste trecute, 133 fișiere. După ultimele remedieri de prezentare și eliminarea cererii de catalog redundante, 27 de teste țintite SEO/limbă/Jurnal trecute, inclusiv 20 ale Jurnalului. TypeScript, lint al fișierelor modificate, build și simularea de deploy ale versiunii finale au trecut. Nicio migrare, publicare, trimitere de sitemap sau cerere externă de indexare.
- În evaluare, butoanele plutitoare comerciale, antetul duplicat și încărcarea catalogului general sunt omise doar pe rutele Jurnalului. Articolele păstrează măsurarea vizitelor prin mecanismul de consimțământ existent și loaderul contextual de produs. Navigarea spre magazin readuce interfața comercială comună.
- Chrome desktop și WebKit cu profil iPhone: 14 rute RO/EN verificate pe fiecare motor (28 verificări), fără erori JavaScript observate și fără depășirea lățimii ecranului. S-au verificat ordinea secțiunilor, legăturile canonice, limba paginii, imaginile încărcate la scroll, destinațiile CTA, navigarea din meniul magazinului, lipsa bannerelor comerciale în Jurnal și logo-ul AVYRON. Capturile sunt în directorul local `preview-review/captures` al lotului.
