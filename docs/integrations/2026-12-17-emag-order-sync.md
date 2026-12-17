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

Varianta activată este un colector local, outbound-only, programat la 15 minute pe acest Mac. Citește exclusiv `order/read` și `order/attachments/read` din API-ul oficial, apoi transmite către:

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

Importul asistat al celor două comenzi este executat și verificat în producție. PR #193 este integrat și publicat: commit `29f1814`, Worker `d7648b0d-cd5b-46f0-aec7-5e9dd62d3a96`. Cheia dedicată este configurată în Worker și în Keychain. Programarea macOS este instalată și a finalizat prima rulare cu exit code 0 la 18 decembrie, 00:19 EET. Corecția contractului de anexe este în ramura scurtă `codex/emag-attachment-contract`; publicarea acesteia se confirmă separat în receipt-ul PR. Nicio migrare, schimbare DNS sau cost nou.

Referințe: [API eMAG](https://marketplace-api.emag.ro/api-doc), [Cloudflare — egress dedicat](https://developers.cloudflare.com/workers-vpc/configuration/vpc-networks/), [D1 batch](https://developers.cloudflare.com/d1/worker-api/d1-database/).

### Programarea locală instalată

`run-emag-collector-keychain.mjs` citește în memorie două intrări Keychain: `eu.cutiutamagica.emag.api` (obiectul JSON de autentificare) și `eu.cutiutamagica.emag.collector` (cheia HMAC). Nu scrie aceste valori în fișiere. Scripturile verificate, inclusiv `lib/emag-attachments.mjs`, sunt copiate în `~/Library/Application Support/CutiutaMagica/bin`, cu directoare private și fără dependență de worktree. Cursorul privat conține numai timpul și pagina. Jurnalele conțin numai contoare și timp, nu comenzi ori credențiale.

LaunchAgent: `~/Library/LaunchAgents/eu.cutiutamagica.emag-collector.plist`, `StartInterval=900`, `RunAtLoad=true`, Node `/usr/local/bin/node`. `launchctl print gui/$(id -u)/eu.cutiutamagica.emag-collector` verifică ultima execuție. Starea `not running` cu exit code 0 între intervale este normală; nu reprezintă un proces permanent. Oprire reversibilă: `launchctl bootout gui/$(id -u)/eu.cutiutamagica.emag-collector`. Reluare: `launchctl bootstrap gui/$(id -u) ~/Library/LaunchAgents/eu.cutiutamagica.emag-collector.plist`. Nu porni manual o a doua instanță cât jobul rulează. Dezinstalarea păstrează comenzile. Rotația cheii trebuie realizată coordonat între Keychain și secretul Worker, fără valori în terminal sau documentație.

## QA final și dovada stărilor

- Suită completă: **917/917 teste, 126 fișiere**. După ultimele remedieri: **66/66 teste țintite**, inclusiv clientul în subprocess cu rețea sintetică, semnături false/expirate, replay, cont diferit, conector revocat, reduceri, istoric, operatori locker și cursorul păstrat la erori temporare. Rezultatele se suprapun; nu se adună ca teste independente.
- `npm run typecheck`, `npm run lint`, buildul de producție și `npm run cf:deploy:dry`: trecute. Lint păstrează singurul avertisment preexistent din `CarrierMark.tsx`. Scanarea surselor: zero constatări. Sintaxa celor trei scripturi și șablonul plist au fost validate.
- Cloudflare D1: schema 142, zero migrări noi; citirea finală confirmă exact două comenzi eMAG, totaluri de 8.648 și 14.199 bani, o rezervare pentru comanda activă, zero rezervări pentru istoric și zero facturi pe ambele. Istoricul păstrează `EMAG_HISTORICAL_REVIEW`; nu s-a înregistrat o încasare bancară.
- UI live: comenzile și reducerea verificate pe desktop și la 390×844; identificarea Easybox SAMEDAY este corectă, iar în D1 este confirmat FAN Courier/FANbox pentru istoric. Catalogul, coșul și contul sunt accesibile la 1321 px și 390 px, fără overflow orizontal; sesiunea și coșul utilizatorului nu au fost modificate. Override-ul de viewport a fost resetat.
- La pregătirea inițială, ramura pornea din `d0077e1`, identic cu ramura Cloudflare de referință după fetch. Worktree-ul inițial cu modificări fără legătură este păstrat. Aceasta era verificarea anterioară publicării; autorizarea și probele execuției live sunt consemnate în secțiunile ulterioare.

Înaintea configurării cheii, endpointul răspunde 404; după configurare, cererile nesemnate sunt respinse cu 401. Probele live au confirmat respingerea cererilor nesemnate și importul unui lot real semnat, fără dubluri. Testarea unităților nu dovedește singură instalarea programării sau funcționarea API-ului din Worker; fluxul fiscal direct rămâne distinct.

## Autorizare de publicare — 18 decembrie 2026

Administratorul a aprobat push, PR/merge, deploy și programarea pe acest Mac la 15 minute, cu cheie dedicată în Keychain. [PR #193](https://github.com/AvyronTech/cutiutamagica/pull/193) păstrează verificările CI și receipt-ul final al publicării. La preflightul de activare s-a adăugat limitarea explicită a clientului la cel mult o citire eMAG la 400 ms, inclusiv pentru loturile cu răspunsuri foarte rapide. Testul de subprocess respinge rafalele peste limita sigură. Nu se extind operațiile API dincolo de citire și nu se schimbă permisiunile din eMAG.

## Contractul de anexe confirmat live — 18 decembrie 2026

Prima execuție a fost oprită sigur înaintea scrierii deoarece furnizorul a returnat grupuri `{order_mkt_id, order_type, attachments}`, nu o listă plată. Documentația publică v4.5.2 indică filtrul `order_id`, însă citirea reală cu acesta a returnat anexele altei comenzi. Citirile comparative cu `order_mkt_id` au confirmat lista goală pentru comanda fără documente și numai grupul corect pentru comanda cu document. Cererea de **salvare** rămâne la `data[].order_id`, conform contractului separat; nu a fost executată nicio salvare de document.

Adaptorul Worker, colectorul și importul asistat reutilizează același normalizator `scripts/lib/emag-attachments.mjs`. Fiecare anexă primește explicit ID-ul verificat al comenzii; grupurile altor comenzi ori fulfillment type 2 sunt excluse. Formatele ambigue sau contradictorii sunt respinse, iar cursorul nu avansează la eroare. Tipul 13 observat nu este confundat cu factura vânzătorului, tip 1. Testele includ răspunsul grupat real, documente străine, proprietate contradictorie, format invalid și limita de 40 documente.

Cele **70 de teste țintite** au trecut. Tipurile, lint, scanarea de securitate și simularea de deploy au trecut; lint păstrează avertismentul existent din CarrierMark. Primul lot real semnat a confirmat o comandă citită, zero modificări și zero erori; primul RunAtLoad a citit zero actualizări noi, cu exit code 0 și stderr gol. D1 păstrează exact cele două comenzi, 86,48 / 141,99 RON, o singură rezervare activă, nicio rezervare istorică și zero facturi pe ambele. Rularea completă, CI și versiunea finală a adaptorului se verifică în receipt-ul PR, fără a le deduce din aceste probe țintite.
