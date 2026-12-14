# Extra Magie pe fișele produselor

## Stare și scop

Ramură `codex/product-extra-magic`, bază canonică `a73dbe1`. Implementare locală în proiectul existent; publicarea și aplicarea configurației comerciale se consemnează separat. Lotul inițial nu includea PR #162. Releaseul consolidat îl integrează cu automatizarea OFF; vezi [auditul final](../qa/final-extra-magic-recovery-release.md). Nu s-au schimbat date sau stocuri în producție.

În fiecare fișă disponibilă, „Adaugă Extra Magie” este imediat deasupra Magic Express, în același stil și la aceeași lățime cu distribuirea. Toate opțiunile sunt nebifate inițial. Se păstrează galeria, imaginile, reducerile, paginile individuale și checkoutul existent. Ghidurile primesc o secțiune compactă „Cui i se potrivește cadoul?”, cu trei repere și aceeași structură în engleză.

## Reguli comerciale

| Opțiune                         | Preț RON | Aplicare                                             | Registru / cod                                 |
| ------------------------------- | -------: | ---------------------------------------------------- | ---------------------------------------------- |
| Parfum de Atelier               |       15 | pe exemplar ales                                     | `studio-fragrance`, codul existent             |
| Ambalaj Cutie Premium           |       20 | pe exemplar ales                                     | `studio-wrap`, codul existent                  |
| Procesare Prioritară în atelier |       25 | o dată pe întreaga comandă                           | `extra-priority` / `CM-EX-PRIORITY`            |
| Cutiuță din lemn fără mecanism  |       45 | un corp suplimentar pentru fiecare exemplar ales     | `extra-body` / `CM-EX-BODY-<SKU părinte>`      |
| Mecanism muzical suplimentar    |       59 | un mecanism suplimentar pentru fiecare exemplar ales | `extra-mechanism` / `CM-EX-MECH-<SKU părinte>` |

Corpul suplimentar păstrează modelul cutiuței, iar mecanismul separat păstrează melodia modelului. Nu este înlocuit produsul principal și nu se deblochează melodii speciale în configurator. Nu sunt generate EAN/GTIN. Parfumul folosește confirmarea de siguranță și instrucțiunea existentă, fără denumire publică a parfumului.

Prioritatea privește întreaga comandă, chiar dacă este bifată la mai multe modele. Magic Express calculează o zi lucrătoare în loc de două când opțiunea este selectată; afișarea este o estimare, nu o garanție a curierului. Calendarul existent păstrează fusul București, weekendurile și sărbătorile.

Duo/Trio, codurile și Magic Rewards păstrează regulile actuale pentru cutiuțele principale. Extra Magie nu primește aceste reduceri și nu contribuie la pragul de transport gratuit. Toate cele cinci opțiuni pentru o cutiuță însumează **164 lei**; pentru trei exemplare cu toate opțiunile, **442 lei**, deoarece prioritatea se taxează o singură dată. Prețurile de bază nu sunt modificate.

## Coș, comandă și facturare

ShopProvider rămâne singurul coș. `extras: [{id, units}]` asociază opțiunea cu indicii exemplarelor, iar `fragranceUnits` rămâne compatibil cu comenzile vechi. Adăugările succesive deplasează indicii corect; reducerea cantității elimină selecțiile exemplarelor șterse. Prețul principal și bara de cumpărare includ opțiunile selectate. Coșul complet permite modificări pe exemplar, iar mini-coșul și rezumatul de checkout păstrează alegerile vizibile, inclusiv pe mobil.

Sesiunea privată existentă salvează aceleași selecții, cu debounce, cookie HttpOnly și retenția deja configurată. Fără date personale în localStorage sau URL. Validarea strictă a API-ului respinge ID-uri necunoscute, prețuri injectate, indici invalizi și duplicate. Backendul stabilește prețul și disponibilitatea. Hashul de idempotentă și amprenta ofertei de transport includ opțiunile. Rambursul și totalul plății includ toate costurile.

Selecția finală este salvată în snapshotul imuabil `magicCart` al produsului. Liniile suplimentare au `parentLine`, cod, preț și instrucțiune. Registrul existent de oferte facturabile este reutilizat; clasificarea fizică explicită a componentelor este păstrată în snapshot. Oblio primește componentele ca `Marfa` / `buc`, iar serviciile ca `Serviciu` / `serv`; copia internă a facturii folosește aceleași unități. Nu sunt refăcute facturi istorice.

## Stoc și producție

Componentele utilizează `studio_materials`, `studio_recipes` și `studio_material_reservations` existente. Subiecte: `extra:extra-body:<slug>` și `extra:extra-mechanism:<slug>`. Rezervarea se face în același batch D1 cu înregistrarea comenzii. Triggerele existente împiedică supravânzarea, eliberează la anulare și consumă la expediere. Lipsa rețetei între ofertare și comandă provoacă rollback, nu vânzare fără rezervare.

**Stocul cutiuțelor complete nu este copiat în componente.** În producție nu exista stoc separat în registrul materialelor. Configurația inițială creează componente cu zero bucăți, care rămân indisponibile public până la introducerea cantităților fizice reale. Este încă așteptată precizarea administratorului: componente separate cu stoc propriu sau demontare din produse complete. Nu este implementată și nu se presupune o demontare automată.

Fișele de producție primesc instrucțiunile și selecțiile exemplarului. Prioritatea comenzii este evidențiată și ridică în față comenzile încă neexpediate; comenzile încheiate nu primesc acest avantaj în sortare.

## Administrare și activare

1. La publicarea autorizată, aplicați **o singură dată** `cloudflare/d1/seed/0004_extra_magic.sql` după salvarea configurației existente. Este o configurație comercială, nu o migrare de schemă; configurația nu schimbă schema; releaseul consolidat aplică separat migrarea 118 pentru Recovery. Nu aplicați fixture-ul QA pe remote.
2. În Personalizează Cutiuța → setările atelierului, secțiunea „Extra Magie și servicii de atelier”, gestionați prețul, statusul, denumirea, modelele compatibile și instrucțiunea. Editarea păstrează metadatele tehnice și clasificarea fizică.
3. În „Materiale și consum pe exemplar”, selectați componenta și modelul, completați stocul fizic și motivul ajustării. Nu introduceți aceeași cutiuță completă și ca produs disponibil, și ca material disponibil. Folosiți componente distincte, inventariate efectiv.
4. Modelul fără rețetă, fără stoc ori necompatibil nu poate fi comandat. Clienții pot debifa o opțiune devenită indisponibilă.

Nu există dependențe externe noi, abonamente, API-uri suplimentare, cron nou sau modificări DNS. Pricingul existent citește și patru oferte / stocurile aferente; nu există polling nou. CSS-ul dedicat este mic, iar controalele sunt native. Evenimentul `extra_magic_select` reutilizează GA4 cu acord, fără date personale și fără duplicarea `add_to_cart`.

## QA și limite

- 741 teste / 106 fișiere trecute pe revizia comercială finală: cantități 1–5, totaluri, prioritate între modele, stoc zero și concurent, rețetă retrasă în curs, snapshot, idempotentă, coș privat, compatibilitate și editare administrativă, factură prin adaptor mock și unități fiscale.
- Typecheck, lint, build și deploy dry-run; control sursă securitate fără constatări. Verificarea fizică a ambalajului, a componentelor și a termenului de preluare nu este simulată ca fiind efectuată.
- Scriptul `scripts/test-product-extra-magic-browser.mjs` folosește exclusiv o adresă loopback și un D1 izolat: stoc și prețuri de test, Chromium/WebKit, RO/EN, 320/390/768/1440 px, cele cinci modele, selecții, prețuri, mini-coș, checkout, persistență și ghiduri. Blochează trimiterea comenzilor. Dovezile finale sunt în `.local-artifacts/product-extra-magic`.
- Nu sunt plasate comenzi reale și nu se emit facturi, AWB-uri ori e-mailuri reale în QA. WebKit automat nu echivalează cu o verificare pe toate modelele fizice iOS/Android.

Rezultat browser final: **5/5 scenarii trecute**, câte unul pentru fiecare model, fără erori JavaScript. Proba separată cu stoc zero confirmă două componente dezactivate și trei servicii selectabile. După QA, previzualizarea de la `http://127.0.0.1:8089` păstrează stoc zero pentru componente și prețurile de bază citite din catalogul public. Disponibilitatea produselor principale din această bază rămâne un fixture local, nu o situație de inventar reală.

Integrarea finală a PR #162 păstrează câmpul `extras` în sesiunea de recuperare, în mesaje și în legătura beneficiului cu selecția. Funcția istorică `checkoutFragranceTotal` include toate opțiunile suplimentare pentru ofertarea transportului și totalul de reluare; nu adăugați încă o dată extra costul.

Rollback: revenire la buildul anterior, dezactivare controlată a noilor oferte dacă este necesar; păstrați comenzile, snapshoturile și rezervările. Nu ștergeți date sau tabele. Configurația comercială salvată înainte de activare permite restabilirea ambalajului, fără modificarea documentelor istorice.
