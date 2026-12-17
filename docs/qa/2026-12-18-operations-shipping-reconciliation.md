# Prezentare generală, livrare și costuri — 18 decembrie 2026

## Cauze confirmate

- Dashboardul încărca 7 canale alfabetic și afișa doar primele 7. Trendyol era omis, deși avea 7 comenzi. Sumarul de livrare folosea numai SmartShip, ignorând SAMEDAY și AWB-urile marketplace.
- Lista de comenzi recente era limitată la șase, fără să distingă clar acest eșantion de istoricul complet și de intervalul graficului.
- Registrul de costuri exista, dar expunea detaliile numai după selectarea unui AWB. Un cost comun de 79,95 RON era înregistrat; niciun cost individual nu era justificat în registru la audit. Valorile de portal SAMEDAY nu confirmă costul efectiv după abonament/Easy Start.
- Un AWB eMAG real nu era asociat în sursa internă. Portalul a confirmat comanda, FANbox, numărul și istoricul în tranzit. Asocierea a fost salvată și auditată, fără AWB nou, facturare, încasare sau schimbarea totalului comenzii.

## Date reale reconciliate

15 comenzi înregistrate: website 6 (2 anulate), Trendyol 7, eMAG 2. Prin urmare 13 neanulate în întregul istoric și 11 neanulate în intervalul curent de 30 zile. Diferența nu reprezintă comenzi pierdute. În 30 zile, noul sumar confirmă 10 AWB-uri: 5 Trendyol, 2 SmartShip/Cargus, 2 SAMEDAY și 1 eMAG/FAN Courier. Dintre acestea, 6 livrate, 1 în tranzit, 1 retur și 2 etichete SAMEDAY înregistrate. Există două comenzi care așteaptă un AWB; după asociere nu mai există comandă expediată fără AWB salvat.

Totalul eMAG verificat a rămas 141,99 RON, paid_bani 0, zero facturi pe comanda istorică. Asocierea are acțiunea de audit `shipping.emag_awb.reconcile`. Nu s-au declanșat emitere fiscală, comunicări către client sau operații de stoc. Verificarea manuală a AWB-ului nu este prezentată drept descoperire automată funcțională.

## Implementare

- `commerce-scope.ts` centralizează eligibilitatea comenzilor. Ciornele și încercările de checkout cu card neplătit sunt excluse din analizele de vânzări. Anulatele rămân în istoricul explicit și în indicatorul de anulări; veniturile, numărul vânzărilor și produsele vândute le exclud. Încasările și rambursările reale continuă să reflecte mișcările monetare, nu o vânzare presupusă.
- Dashboardul numără întregul istoric, indică explicit șase comenzi recente și intervalul graficului, afișează toate canalele cu comenzi sau active și păstrează celelalte canale într-o listă pliată. Canalele dezactivate fără istoric nu mai apar. Citirile și modul de sincronizare provin din stările Trendyol/eMAG existente, nu din eticheta generică „active”.
- `shipmentActivityCte` unifică expedierile native, coletele Trendyol și sursele eMAG. Prioritatea revine expedierii înregistrate; aceeași combinație comandă/AWB se numără o singură dată. Tipul transportului și compania rămân distincte de serviciul integratorului. Punctul de ridicare salvat identifică un locker chiar dacă eMAG raportează generic delivery_mode=courier.
- Contractul vechi al sumarului SmartShip rămâne disponibil pentru clienții deja încărcați, până la reîncărcare; nu se rupe forma răspunsului la deploy.
- Mini-dashboardul de livrare și cel financiar reutilizează același endpoint și aceleași chei React Query ca raportul de curierat. Sunt protejate prin `orders.read` și `operations.read`. Nu se introduc interogări externe sau polling nou.
- Livrare afișează până la 100 de AWB-uri din interval cu sumă, sursă, curier, tip, comandă și acces la registrul existent. Filtrul „Fără cost justificat” păstrează vizibile lipsurile. Costurile comune sunt afișate implicit; operațiile de predare, preluare, retur și ramburs rămân poziții separate.
- Costurile pe AWB folosesc registrul justificat (inclusiv corecțiile), apoi suma comunicată la emitere, apoi cotația păstrată. Fiecare sursă este etichetată; nu se adună sursele alternative. Valorile portalului apar separat și nu se contabilizează automat. Transportul facturat clientului este distinct de cheltuiala furnizorului.
- Estimarea financiară include toate costurile confirmate după data documentului/debitului, inclusiv pentru AWB-uri mai vechi, iar sumele neconfirmate/cotațiile folosesc cohorta AWB. Un document confirmat nu este adăugat încă o dată ca estimare. Se păstrează cheltuielile comenzilor anulate. Orice estimare incompletă este etichetată „parțială”; lipsa costului unui colet refuzat apare „De completat”, niciodată zero presupus. Contorul de lipsuri și explicația pliabilă arată limitele calculului.
- Coada curentă evidențiază comenzile fără AWB și expedierile fără AWB salvat, independent de interval. Un AWB sau predarea declarată nu dovedesc livrarea ori plata rambursului.
- Salvarea unui cost invalidează rapoartele de curierat, registrul, dashboardul și analizele existente. Nu se dublează tabele sau costuri.

## Limite reale

- SAMEDAY: AWB-urile din aplicație sunt salvate, dar accesul oficial API pentru contul C2C nu este confirmat. Noul sumar spune explicit acest lucru; nu pretinde confirmarea automată a ridicării și plății.
- eMAG: colectorul de pe Mac rămâne activ la 15 minute, condiționat de Mac/sesiune/Internet/IP autorizat. Accesul fiscal direct din Worker este o capabilitate separată. Endpointul order/read verificat nu furnizează automat AWB-ul acestei comenzi; asocierea istorică a utilizat portalul verificat.
- Celelalte canale de catalog, trafic sau comenzi asistate nu sunt declarate importatoare API complete fără probă. Starea lor se păstrează distinctă.
- Nu se inventează costuri individuale din prețul de 11,99 RON facturat clientului, din abonament sau din generic „DeductionInvoices”. Reținerile marketplace neclasificate necesită documentul pentru alocarea contabilă.
- Tarifele comerciale, gratuitatea de la 300 RON și facturile existente nu sunt modificate. Nicio migrare, resursă nouă cu plată, DNS, cron suplimentar sau schimbare a magazinului public.

## Verificări

Testele noi verifică toate canalele în dashboard, încercările de card neplătit, costuri păstrate pentru anulări, corecții, prioritatea documentului față de cotație, cost comun fără AWB, perioadă/monedă, lipsa unui cost și găurile din pipeline. Testele existente verifică și deduplicarea coletelor marketplace. La rularea completă locală inițială au trecut 927/929; două teste de e-mail au expirat la 5 secunde sub încărcarea simultană a buildului. Ambele au trecut izolat, fără schimbarea limitelor sau a codului de e-mail. Testul nou ulterior al pipelineului a trecut în suita dedicată. CI pentru revizia finală trebuie să valideze întreaga suită înainte de merge.

QA în Opera/Chromium, 1440 px și 390 px: autentificare sintetică, totaluri/canale, intervale, listă AWB și filtru, selectarea unui transport, corectarea costului unui colet anulat de la 14 la 15 RON, actualizarea registrului/curieratului/financiarului fără venit suplimentar. Fără overflow orizontal; explicația financiară este pliabilă. Baza QA este izolată în /tmp și nu conține clienți reali. Capturi: `/tmp/cm-ops-qa-screens`. Nu sunt teste pe dispozitive fizice și nu reprezintă certificare Safari/Android nativă.

Typecheck, lint (avertismentul CarrierMark existent), build și dry-run au trecut pe implementarea verificată; ultima revizie și rezultatul CI se confirmă în receipt-ul PR. Reversia folosește versiunea Worker anterioară, fără rollback D1: nu există migrare și nu se elimină asocierea AWB verificată. Totalurile se calculează peste întreaga cohortă; limita de 100 afectează numai lista. Costul este câte un endpoint administrativ la vizitarea secțiunii, cu patru citiri D1 în lot și cache de 45 secunde, fără API extern sau proces periodic suplimentar.

## Completarea costurilor reale și verificarea intervalului

Desfășurătorul SmartShip, verificat în contul DIGITAL ECOTECH SOLUTIONS SRL, confirmă debitarea 25,92 RON la 7 decembrie pentru AWB-ul refuzat, 20,74 RON la 11 decembrie pentru returul acestuia și 23,98 RON la 15 decembrie pentru livrarea finalizată. Au fost înregistrate prin `saveShippingCost`, cu referințe unice per AWB/data/etapă, audit și sincronizarea costurilor incidentului. Alimentările de cont nu sunt cheltuieli suplimentare de transport. Totalul confirmat, cu abonamentul SAMEDAY, este 150,59 RON în 30 zile; costul coletului refuzat este 46,66 RON.

În ultimele 7 zile (11–17 decembrie UTC), cheltuielile confirmate sunt 124,67 RON, inclusiv returul recent al unui AWB mai vechi. Testul nou verifică explicit un AWB în afara intervalului cu debit de retur în interval și o corecție ulterioară. Nu se omit costuri prin filtrarea după data emiterii AWB-ului.
