# Facturarea la livrare și incidentele de curierat

> Actualizare 18 decembrie: regula curentă este documentată în [Facturare numai după confirmarea livrării](2026-12-18-delivered-only-invoicing.md). Declanșatoarele de plată/import descrise mai jos sunt istorice și sunt înlocuite prin această corecție.

## Flux

- Magazin online, ramburs la domiciliu sau locker: factura CM devine eligibilă la confirmarea livrării complete. SmartShip furnizează statusul verificat al AWB-ului. Pentru AWB-urile SAMEDAY înregistrate manual, administratorul confirmă ridicarea și, pentru ramburs, plata din portalul eAWB. La SAMEDAY, confirmarea administratorului a ridicării și a valorii exacte a rambursului înregistrează încasarea de la client. Pentru alte metode, fișa comenzii permite confirmarea valorii reale din portalul curierului. Încasarea se sincronizează către Oblio cu tipul Ramburs și referința AWB, separat de viramentul curierului în contul bancar.
- Magazin online, card: semnalul este captura reală de la procesatorul de plăți (Stripe/NETOPIA/Revolut Pay), verificată față de valoarea comenzii. Emiterea manuală anticipată a unei facturi ramburs este blocată în producție. Checkoutul Easybox păstrează separat adresa declarată de cumpărător și adresa lockerului.
- Marketplace: eligibilitatea pornește din noua comandă importată și verificată, cu autorizarea existentă pentru transmiterea facturii. Verificarea financiară a sursei, existența facturii în marketplace și restricțiile de colet se păstrează. Factura este arhivată prin fluxul PDF existent și livrată prin conectorul marketplace existent. Nu se reprocesează istoricul marketplace la instalare.
- Oblio: se verifică firma, seria CM, cota și numărul următor înaintea emiterii. Totalul liniilor, reducerile și transportul din comanda validată trebuie să coincidă. Blocarea concurentă a seriei și cheia existentă de idempotency previn emiterea repetată. După o încercare incertă, administratorul verifică documentul în Oblio înainte de reluare.
- RO e-Factura: `spvExtern=1` folosește transmiterea automată Oblio, configurată la patru zile. Registrul citește starea documentului exact prin API, cel mult o dată pe zi, cu loturi de trei documente. Erorile sau lipsa confirmării sunt vizibile administratorului. E-mailul fiscal se livrează separat prin transportul existent, cu cheie unică de livrare; comenzile cadou folosesc fluxul existent.

## Incidente

În Comenzi, Facturare și Financiar se poate vedea incidentul în așteptare. Administratorul verifică starea coletului și aprobă explicit închiderea. Primirea fizică și verificarea produselor standard preced reconcilierea unică a stocului. Personalizările necesită verificare manuală a componentelor. Dacă există deja un document fiscal, se afișează o alertă de reconciliere storno și încasare. Costurile dus/retur se înregistrează pe baza referinței curierului, cu câte un identificator contabil stabil pentru fiecare segment. Sumele necunoscute rămân necompletate. Incidentele istorice sunt importate numai din taguri reale de refuz, fără redeschiderea comenzilor sau emitere retroactivă.

## Operare și limite

- Seria validată în Oblio: CM, următorul 0012 la verificarea din 17 decembrie. Seria AVY aparține altui flux. În contul Oblio nu exista o serie de avize; înaintea expediției fără factură trebuie utilizat documentul de însoțire aplicabil. Configurarea seriei distincte de avize CMAV rămâne supusă confirmării administratorului.
- SAMEDAY eAWB este înregistrat manual, fără webhook autentic configurat pentru plata din locker. Nu se simulează un eveniment de plată. eMAG API are modulul pregătit, însă în verificarea D1 nu exista o conexiune verificată. Sincronizarea efectivă presupune acreditările contului și verificarea din Comenzi → eMAG.
- Migrare append-only `0140_delivery_invoice_workflows.sql`. Rollback de cod compatibil cu schema aditivă; păstrați joburile, documentele fiscale și istoricul incidentelor. Nu se șterg documente emise.
- Testele fiscale folosesc numai furnizori simulați în mediul de test. Nicio factură reală nu este emisă în procesul de QA.
