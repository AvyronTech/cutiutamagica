# eMAG RO — conectare, comenzi și colector cu ieșire restrânsă

## Verificare reală și import asistat

Contul oficial verificat: Digital Ecotech Solutions. API RO v4.5.2, autentificare Basic. IP-ul de diagnostic `82.77.245.153` a fost adăugat explicit cu aprobarea administratorului. API-ul a trecut de la `Invalid vendor ip` la `isError:false`. Parola existentă este salvată criptat prin integrarea magazinului; nu este inclusă în documentație, scripturi sau fișiere Git.

Au fost importate din API, în baza existentă, fără e-mailuri, emitere de facturi, AWB-uri ori schimbări în portal:

| Comandă   |   Produse | Voucher vânzător | Transport client |      Total |
| --------- | --------: | ---------------: | ---------------: | ---------: |
| 586940412 | 96,09 RON |        −9,61 RON |            0 RON |  86,48 RON |
| 586479825 |   129 RON |            0 RON |        12,99 RON | 141,99 RON |

A doua comandă era deja finalizată în eMAG; este păstrată pentru reconciliere, fără rezervare ori consum retroactiv de stoc. Prima are o singură rezervare. Repetarea citirii aceleiași revizii a păstrat exact câte o comandă per identificator extern. Portalul confirmă totalul de 141,99 RON; `cashed_co` include o sumă diferită și nu este folosit drept total comercial al vânzătorului. Nu se inventează încasări bancare din statusul cardului.

Locul de livrare și operatorul sunt preluate din `details.locker_id`, `locker_name` și adresa din comandă. `easybox` este identificat ca SAMEDAY, `FANbox` ca FAN Courier, fără atribuirea arbitrară a unui operator altor denumiri.

## Remedieri de cod

- Campania goală `{}` este acceptată ca lipsă de campanie.
- Voucherele finanțate integral de vânzător, cu TVA zero, sunt reconciliate per `voucher_id`, între antet și alocările produselor/transportului. Semnele, sumele, dublurile, depășirea prețului și finanțarea sunt validate înaintea scrierii. Datele neacoperite, inclusiv finanțarea eMAG și garanțiile, rămân la verificare, fără aproximări fiscale.
- Se păstrează prețul de vânzare, reducerea și totalul net distinct. Verificarea fiscală utilizează totalul după reducere.
- Importul istoric este o opțiune explicită a scriptului administrativ, cu `EMAG_HISTORICAL_REVIEW`; nu activează facturarea sau stocul retrospectiv.
- Eroarea de IP are cod separat, fără expunerea mesajelor arbitrare sau acreditărilor.

## Automatizare fără abonament nou

Cloudflare rămâne backendul, baza de date și registrul operațiunilor. Nu se autorizează intervalele IP partajate ale Cloudflare. Hostico arată zero servicii active de găzduire în contul verificat, deci nu există un server inclus confirmat pentru această funcție.

Varianta pregătită este un colector local, outbound-only, programabil la 15 minute pe un calculator controlat. Citește exclusiv `order/read` și `order/attachments/read` din API-ul oficial, apoi transmite către:

`POST /api/v1/admin/marketplace-fiscal/emag-collector`

Nu deschide porturi și nu acceptă cereri de la Internet. Nu folosește un token D1/Cloudflare în procesul periodic. Cheia dedicată `EMAG_COLLECTOR_SECRET` permite numai importul limitat al comenzilor, nu SQL, administrare, facturare, plăți, stocuri arbitrare sau AWB-uri. Credențialele API și cheia se furnizează prin mediul procesului dintr-un depozit securizat; nu se pun în plist, Git sau argumentele unui proces periodic.

Pe Worker, endpointul este dezactivat cu HTTP 404 dacă cheia nu este configurată. Verifică HMAC-SHA256 peste metodă, ruta exactă, timp, nonce și hash-ul corpului, expirare de două minute, contul și vânzătorul. Dimensiunea maximă este 512.000 octeți, cu maximum opt comenzi și 12 cereri semnate la 15 minute. Retrimiterile sunt deduplicate în `webhook_events`, fără copii ale corpului cu date personale. Comenzile folosesc importatorul și constrângerile existente. Un conector revocat/dezactivat nu poate fi reactivat prin colector.

Clientul salvează doar cursorul, nu datele clienților. Are ferestre de maximum șapte zile, cel mult opt pagini per rulare, suprapunere de o secundă și recuperare după întreruperi. Nu avansează cursorul la eșec temporar. Problemele comerciale permanente rămân în `emag_sync_issues`, fără să blocheze procesarea ulterioară a întregului catalog. Fiecare lot este consemnat în `sync_jobs`, cu numere reale și erori. Chitanțele de semnătură expiră după 30 zile, prin curățare limitată.

### Limită operațională explicită

Colectorul local rulează numai când calculatorul este pornit, sesiunea macOS este conectată și există Internet. IP-ul diagnostic este autorizat pentru verificare; nu este declarat IP static. Dacă acesta se schimbă, procesul se oprește la refuzul eMAG și necesită verificarea/adăugarea autorizată a noii adrese. Nu modifică singur lista IP.

Automatizarea locală nu este echivalentă cu un server disponibil permanent. Nu se activează un serviciu cu plată pentru această limitare. Dacă se dorește 24/7 independent de calculator, este necesar un server existent confirmat cu ieșire controlată sau altă facilitate aprobată.

Colectorul **nu emite și nu transmite automat facturi**. Verificarea fiscală live și încărcarea documentelor din Worker necesită separat acces direct autorizat sau o soluție de transport dedicată; cheia colectorului nu extinde această capabilitate.

## Operare

- Import asistat: `EMAG_API_CREDENTIALS` în mediul procesului, apoi `node scripts/emag-assisted-import.mjs --orders=<ID-uri>`. Implicit doar verifică. Scrierea necesită `--apply`; istoricul necesită suplimentar `--history-review`. Folosește autentificarea administrativă Wrangler, fără a o copia în procesul periodic. Nu păstrează datele clienților sau tokenuri în fișiere.
- Colector: `node scripts/emag-collector.mjs`, cu `EMAG_API_CREDENTIALS`, `EMAG_COLLECTOR_SECRET` și, opțional, `EMAG_COLLECTOR_STATE_FILE` într-un director privat. Originea de producție este fixată la magazin; doar loopback-ul local este permis pentru QA.
- Monitorizare: Comenzi → Sincronizare și documente marketplace → eMAG. Ultima execuție, numărul citirilor/modificărilor/erorilor provin din jurnal. Problemele individuale rămân în lista existentă.
- Oprire: dezactivează programarea locală și elimină cheia Worker. Endpointul revine la 404. Datele comenzilor se păstrează; nu se șterg și nu se recreează. Nu se modifică migrații sau infrastructura AVYRON.

## Stări de livrare

Importul asistat al celor două comenzi este executat și verificat în producție. Codul corectat, endpointul și colectorul sunt pregătite local în `codex/emag-sync-20261217`; publicarea și instalarea programării locale necesită aprobarea administratorului. Nicio migrare, schimbare DNS sau cost nou.

Referințe: [API eMAG](https://marketplace-api.emag.ro/api-doc), [Cloudflare — egress dedicat](https://developers.cloudflare.com/workers-vpc/configuration/vpc-networks/), [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/).

### Programarea locală pregătită, neinstalată

`run-emag-collector-keychain.mjs` citește în memorie două intrări Keychain: `eu.cutiutamagica.emag.api` (obiectul JSON de autentificare) și `eu.cutiutamagica.emag.collector` (cheia HMAC). Nu scrie aceste valori în fișiere. Șablonul `emag-collector-launchagent.plist` nu conține secrete și nu este încă încărcat în launchd. Instalarea trebuie să copieze scripturile verificate într-un director privat persistent din Application Support, să pregătească Keychain, să configureze aceeași cheie în Worker și să publice codul după autorizare. Nu lega programarea de un worktree temporar. Plistul validat țintește utilizatorul și Node existente; acestea se verifică din nou la instalare. Dezinstalarea oprește jobul și elimină cheia dedicată, păstrând comenzile.

## QA final și dovada stărilor

- Suită completă: **917/917 teste, 126 fișiere**. După ultimele remedieri: **66/66 teste țintite**, inclusiv clientul în subprocess cu rețea sintetică, semnături false/expirate, replay, cont diferit, conector revocat, reduceri, istoric, operatori locker și cursorul păstrat la erori temporare. Rezultatele se suprapun; nu se adună ca teste independente.
- `npm run typecheck`, `npm run lint`, buildul de producție și `npm run cf:deploy:dry`: trecute. Lint păstrează singurul avertisment preexistent din `CarrierMark.tsx`. Scanarea surselor: zero constatări. Sintaxa celor trei scripturi și șablonul plist au fost validate.
- Cloudflare D1: schema 142, zero migrări noi; citirea finală confirmă exact două comenzi eMAG, totaluri de 8.648 și 14.199 bani, o rezervare pentru comanda activă, zero rezervări pentru istoric și zero facturi pe ambele. Istoricul păstrează `EMAG_HISTORICAL_REVIEW`; nu s-a înregistrat o încasare bancară.
- UI live: comenzile și reducerea verificate pe desktop și la 390×844; identificarea Easybox SAMEDAY este corectă, iar în D1 este confirmat FAN Courier/FANbox pentru istoric. Catalogul, coșul și contul sunt accesibile la 1321 px și 390 px, fără overflow orizontal; sesiunea și coșul utilizatorului nu au fost modificate. Override-ul de viewport a fost resetat.
- Ramura pornește din `d0077e1`, identic cu ramura Cloudflare de referință după fetch. Worktree-ul inițial cu modificări fără legătură este păstrat. Nu s-au efectuat push, PR, merge, deploy, instalare launchd, creare de chei sau activare a colectorului. Aceste etape așteaptă aprobarea explicită.

La publicare, se verifică din nou API-ul privat fără cheie (404), respingerea unei semnături false, primul lot real semnat, jurnalul din dashboard și absența dublurilor. Testarea unităților nu dovedește singură instalarea programării sau funcționarea API-ului din Worker; fluxul fiscal direct rămâne distinct.

## Autorizare de publicare — 18 decembrie 2026

Administratorul a aprobat push, PR/merge, deploy și programarea pe acest Mac la 15 minute, cu cheie dedicată în Keychain. [PR #193](https://github.com/AvyronTech/cutiutamagica/pull/193) păstrează verificările CI și receipt-ul final al publicării. La preflightul de activare s-a adăugat limitarea explicită a clientului la cel mult o citire eMAG la 400 ms, inclusiv pentru loturile cu răspunsuri foarte rapide. Testul de subprocess respinge rafalele peste limita sigură. Nu se extind operațiile API dincolo de citire și nu se schimbă permisiunile din eMAG.
