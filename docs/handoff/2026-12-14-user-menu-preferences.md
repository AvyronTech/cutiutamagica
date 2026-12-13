# Meniu utilizator: deconectare, accesibilitate, RON/EUR și RO/EN

Bază `ce7e867`, ramură `codex/user-menu-preferences`. Cerința confirmată: EUR este exclusiv afișare orientativă; încasarea rămâne în RON.

## Comportament

- Upbarul păstrează sunetul și meniul. Limba se mută în rândul compact centrat de la baza meniului, lângă accesibilitate și monedă. Rândul este disponibil și vizitatorilor fără cont. La limbă se deschide numai alternativa; perechile de URL-uri existente, parametrii, ancora și preferința manuală sunt păstrate. Paginile fără pereche duc spre homepage-ul limbii alese. Detectarea inițială a limbii dispozitivului rămâne cea existentă.
- Sub Bun venit apare Deconectare pentru sesiunea clientului sau administratorului. Dacă ambele există în browser, sunt revocate ambele, prin mecanismele existente. Nu se revocă sesiunile celorlalte dispozitive. Se golesc interogările private ale clientului și se reîncarcă pagina după succes; coșul și preferințele rămân. O eroare este vizibilă și permite reîncercarea. Butonul așteaptă verificarea sesiunilor pentru a evita o deconectare incompletă.
- Identitatea administratorului se verifică numai la deschiderea meniului, cu reutilizarea autentificării și Cloudflare Access existente; fără cookie nu se interoghează D1. Răspunsul conține numai numele afișat și ruta permisă de intrare, cu `private, no-store`. Emailul, rolurile, permisiunile și identificatorii de sesiune nu sunt trimiși către meniul public.
- Accesibilitate: text 100% / 112,5% / 125%, contrast mărit pentru suprafețele interfeței, sublinierea linkurilor și reset. Preferințele sunt enumuri validate în localStorage; nu conțin date de autentificare. Imaginile, modelele 3D și audio nu sunt procesate sau filtrate. Preferințele reduced-motion existente rămân funcționale.

## Monedă și resurse

`display-currency.ts` formează exclusiv sumele vizibile. Catalogul, landingul, fișele produselor, bara de cumpărare, mini-coșul, atelierul și ofertele reutilizează formatarea comună. Datele produselor, calculele reducerilor, coșul, checkoutul, facturile și valorile trimise în analytics rămân în RON. Sumele istorice și beneficiile de cont exprimate în lei nu devin plăți EUR.

Cursul se citește la cerere din [feedul public oficial BCE](https://www.ecb.europa.eu/stats/eurofxref/eurofxref-daily.xml), fără cheie, abonament sau client terț de tracking. Este o referință orientativă, nu un curs de decontare. Data cursului și faptul că plata rămâne în RON sunt afișate în meniu; mini-coșul arată și suma reală în RON, iar checkoutul explică moneda efectivă inclusiv pe mobil.

Validări: dimensiune răspuns, dată reală, lipsa datelor viitoare, vechime maximă șapte zile pentru weekenduri/sărbători și rată numerică rezonabilă. Conversia se rotunjește la cenți din valorile întregi RON bani. Fără curs fix inventat. Lipsa unui curs utilizabil păstrează RON și afișează mesaj, fără blocarea cumpărăturilor. SSR și SEO păstrează prețurile oficiale în RON; preferința locală se aplică după hidratare.

Cache de o oră pentru feed în fetch Cloudflare, în memoria isolate-ului și în sessionStorage (numai valoare publică). Cererile simultane sunt reunite, iar erorile au pauză de reîncercare de un minut. Numai alegerea EUR activează încărcarea; actualizarea tabului vizibil este rară și reutilizează cacheul. Nu sunt introduse polling de secundă, tabele, migrații, bindings, dependențe sau servicii plătite.

## Verificări

- Teste unitare pentru feed real ca structură, ordine diferită a atributelor, formate invalide, rate absente/nevalide, date expirate/viitoare/imposibile, weekend și conversie/rotunjire RO/EN; preferințe stocate corupt.
- `scripts/test-menu-preferences-browser.mjs`: Chromium/WebKit, RO/EN, 320/390/768/1440 px, reduced motion, poziția controalelor, tastatură/Escape, setări/reset, conversie la schimbarea cantității, persistență/reîncărcare, mini-coș, checkout RON și curs indisponibil. Nu se finalizează o comandă.
- `scripts/test-menu-logout-browser.mjs`: exclusiv state local temporar, client/admin/ambele/cookie nevalid, eroare de logout și reîncercare, revocare reală și proiecție privată cu no-store. Nu folosiți acest script împotriva producției.
- Verificările standard: typecheck, suita completă, lint, build și producție/dry-run. Receipt-ul PR-ului consemnează rezultatele finale, regresiile, commitul și versiunea publicată.
- Motorul local workerd a returnat eroare internă la accesul extern BCE; feedul a fost citit și validat prin Node, apoi răspunsul public exact a fost reluat exclusiv în copia temporară a buildului pentru verificarea UI. Codul repository-ului și buildul de release păstrează URL-ul oficial și fetchul real. Testul live după publicare verifică separat conexiunea reală BCE; replayul local nu dovedește conectivitatea Workerului din producție.
- Capturi și rezultate locale: `.local-artifacts/user-menu-preferences/`, neincluse în Git. Browsere simulate, nu verificare fizică iOS/Android.

Rezultate locale: **680 teste / 102 fișiere**, typecheck, lint fără erori sau avertismente, build și producție/dry-run reușite; verificarea surselor de securitate fără constatări. Opt scenarii preferințe + fallback curs indisponibil, patru scenarii autentificare/deconectare, zece scenarii catalog și șase scenarii bară produs; verificările de limbă automată și header RO/EN au trecut. Verificarea finală a contrastului componentelor și a stocării blocate a trecut pe ultimul build. Receipt-ul PR-ului confirmă CI și starea live, separat de aceste rezultate locale.

## Revenire

Fără migrări și fără schimbări de preț, disponibilitate, DNS sau documente juridice. Personalizarea rămâne În curând. Referință de revenire: Worker `0d96ed52-4386-49a2-943f-97484d66342a`, schema 116. Dacă feedul extern este indisponibil, fallbackul RON funcționează fără rollback. Nu activați EUR ca monedă comercială din această implementare.
