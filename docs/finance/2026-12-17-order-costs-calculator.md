# Costuri în fișa comenzii și Calculator Brut

## Fișa comenzii

Fișa citește sumele persistate ale comenzii, nu catalogul sau tarifele de astăzi. Transportul clientului (`shipping_bani`) este separat de valorile produselor/serviciilor după reduceri și de totalul final. La deschiderea fișei, o agregare pe `order_items` aduce denumirea, cantitatea și valoarea fiecărei poziții. Lista generală nu încarcă liniile detaliate. Metoda/compania de livrare folosește etichetarea existentă, inclusiv locker SAMEDAY și FAN.

Costul transportului facturat magazinului de furnizor rămâne în registrul Livrare. Nu este înlocuit cu suma cerută clientului. Sumele zero salvate se afișează explicit; fișa nu aplică retroactiv pragul de gratuitate sau tarifele curente.

## Calculator Brut

În Financiar → Calculator Brut:

1. Adaugă produsele cu denumire, cantitate, achiziție/bucată și vânzare/bucată. Un plan admite maximum 20 de poziții, cu maximum 100.000 de bucăți în total.
2. Pentru o singură comandă cu mai multe produse, păstrează o expediere. Numărul expedierilor poate fi schimbat pentru simularea unui lot împărțit în mai multe comenzi.
3. Completează costul curierului și suma de transport cerută clientului. Scenariile de livrare sunt alternative; nu se adună între ele. Nu există un tarif prestabilit presupus corect.
4. Panourile suplimentare oferă transport de aprovizionare, TVA și vamă, recepție/depozitare, prelucrare, publicitate și costuri libere cu bază per lot, bucată, lună sau comandă.
5. Salvează planul cu un nume. Poate fi redeschis și corectat din același calculator, numai de administratorul proprietar. Versiunea previne suprascrierea din altă sesiune.

Formula este suma costurilor de achiziție `cantitate × cost unitar`, plus costurile comune, plus `cost transport × expedieri`. Venitul este suma prețurilor de vânzare `cantitate × preț unitar`, plus `transport client × expedieri`. Transportul nu se multiplică pe pozițiile de produs. Câmpurile lipsă rămân necunoscute; zero este o valoare explicită. Conversiile valutare nu sunt automate.

Rezultatul este o simulare brută a valorilor introduse, nu o obligație fiscală sau profit contabil confirmat. Nu modifică prețuri, inventar, facturi sau comenzi reale.

## Compatibilitate și securitate

Nu este necesară migrare D1. Compoziția extinsă se păstrează în JSON-ul tabelului existent `admin_order_cost_plans`, cu validarea Zod existentă și identificatori unici. Planurile anterioare, fără lista produselor, se deschid cu o singură poziție și modul lor de vânzare per comandă; calculele sunt păstrate exact, inclusiv când bucățile sunt mai multe decât expedierile. Salvarea normalizează schema înainte de comparația pentru reluarea idempotentă a cererii.

Accesul rămâne protejat de autentificare și `reports.read`, cu izolare pe administrator. Datele comenzilor rămân protejate de permisiunile existente. Nicio integrare externă nu este activată.

La revenirea la un Worker anterior, planurile noi cu mai multe produse trebuie păstrate și nu trebuie editate cu vechiul calculator, care nu cunoaște compoziția extinsă. Documentele și comenzile comerciale nu sunt modificate de aceste planuri.

## Avize

Avizul CMAV existent include numai pozițiile fizice din comandă. Transportul este serviciu separat, fără cantitate de marfă. Valoarea avizului poate diferi de totalul de plată al comenzii. Fișa explică diferența; nu reemite și nu modifică documente istorice. Factura și rambursul folosesc totalul comercial validat, inclusiv transportul datorat, prin fluxurile existente.

Surse consultate: [ghidul ANAF privind documentele financiar-contabile](https://static.anaf.ro/static/10/Anaf/AsistentaContribuabili_r/GhidDocumenteFinanciarContabile_2019.pdf) (OMFP 2634/2015) și [instrucțiunile Oblio pentru emiterea avizului](https://www.oblio.eu/intrebari-frecvente/cum-emit-un-aviz). Avizul nu reprezintă dovada încasării și nu trebuie interpretat drept o confirmare a plății.

## Verificări

- 907 teste trecute, în 126 de fișiere. Testele noi acoperă totalurile persistate ale comenzii, transportul zero, reducerile, produse multiple cu un transport comun, limitele și compatibilitatea planurilor istorice.
- TypeScript, lint, build și dry-run Cloudflare trecute. Lint păstrează doar avertismentul CarrierMark anterior acestei modificări. Verificarea de securitate a surselor nu a găsit probleme.
- Preview local cu date sintetice: Chrome desktop 1440 px și WebKit iPhone 390 px; calcule în timp real, fișa comenzii, salvare și redeschidere, păstrarea calculelor unui plan istoric și eliminarea unui produs. Fără overflow orizontal sau excepții JavaScript în scenariile executate.
- Dovezile locale sunt în `/tmp/cm-calculator-qa-screens`. Nu sunt date sau comenzi de client reale și nu reprezintă o modificare a tarifelor comerciale.
