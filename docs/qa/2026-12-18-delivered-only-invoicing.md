# Facturarea automată numai după primirea coletului

## Cerință și audit

Mandatul din 18 decembrie cere emiterea în Oblio la confirmarea primirii de către transportator, apoi transmiterea electronică. Refuzurile, neridicările, retururile și anulările nu declanșează facturi. Butoanele și operațiile manuale se păstrează. Implementarea pornește din `a65da64` pe `codex/delivered-only-invoicing`.

Auditul a găsit două declanșatoare automate premature: captura plății online și importul unei comenzi marketplace verificate. E-mailul aștepta statusul livrat, însă numai acel status nu dovedea întotdeauna confirmarea transportatorului. Coada existentă, blocarea seriei CM, verificarea valorilor și firma, PDF-ul, idempotency și reconcilierea SPV sunt reutilizate.

## Regula implementată

- `invoice-eligibility.ts` centralizează eligibilitatea automată. Toate coletele active trebuie să fie livrate, cu AWB, dată și verificare a trackingului. Pentru SAMEDAY se cere și evenimentul existent `sameday_delivery_verified`, rezultat din API. Predarea la locker, emiterea etichetei, plata cardului și simpla modificare manuală a statusului nu sunt confirmări de primire.
- Trendyol poate confirma primirea prin starea `Delivered` a tuturor pachetelor importate din sursa autorizată. Un pachet încă în tranzit sau o stare de retur împiedică emiterea. eMAG `status=4` înseamnă finalizat/expediat, nu livrat; nu emite automat fără dovadă de livrare.
- Sunt excluse anulările, ciornele, rambursările, incidentele nerezolvate, refuzurile și cererile de retur active. Restricțiile financiare, de import, activare și verificarea plății online existente rămân valabile.
- Eligibilitatea se verifică la înregistrare, la punerea în coadă, la preluarea jobului și din nou în operația fiscală după verificările furnizorului, înainte de inițierea emiterii. Mesajele vechi de plată/import aflate în coadă nu ocolesc regula; așteaptă eligibilitatea nouă.
- O factură deja emisă se reutilizează. E-mailul obișnuit și cel cadou cer aceeași dovadă de livrare și lipsa incidentelor. Claimurile și cheile de livrare existente previn dublurile. Facturile marketplace păstrează transmiterea dedicată către platformă, fără adăugarea unor mesaje directe duplicate.
- Emiterea manuală și protecțiile ei existente rămân accesibile. Nu se introduc operații fiscale de test în producție. Un retur ulterior unei facturi emise necesită reconcilierea fiscală existentă; factura nu se șterge și nu se stornează automat prin această modificare.
- Oblio/SPV păstrează `spvExtern=1`, monitorizarea existentă și stările confirmate de furnizor. Nu sunt schimbate seriile, numerele, termenele, sumele, încasările sau avizele.

## Operare și limite

Interfața Facturare explică noul moment al emiterii. Accesul API oficial SAMEDAY C2C este încă necesar pentru confirmările automate; absența lui înseamnă așteptare și emitere manuală disponibilă, nu livrare presupusă. Același principiu se aplică eMAG când sursa nu furnizează dovada primirii. Nu sunt adăugate polling, servicii, tabele, migrări, dependențe sau costuri.

Auditul read-only D1 înainte de publicare a verificat cele 15 comenzi existente: zero eligibile pentru o emitere nouă prin noua regulă și zero joburi fiscale existente. Nu se face backfill al istoricului, nu se anulează documente existente.

## Verificări

Testele folosesc D1 sintetic și adaptoare Oblio/Resend simulate: ramburs și card după livrare, card plătit înainte de livrare, import marketplace, eMAG finalizat fără confirmare, SAMEDAY cu/fără eveniment verificat, colete multiple, retur/refuz/anulare/rambursare, job vechi, lipsa unui nou apel fiscal și livrare unică de e-mail. Emiterea manuală și SPV sunt verificate separat. Verificarea interfeței Facturare a trecut în Chromium desktop și mobil 390 px, pe D1 local sintetic, fără overflow orizontal; capturi în `/tmp/cm-invoice-qa-screens`. Nu sunt probe pe dispozitive fizice. Rezultatele finale de CI și versiunea publicată se consemnează în receipt-ul PR.

Rollback: Worker anterior `5d7c4cf4-e2c4-49e4-86cc-1a3821142262`, fără rollback D1 sau ștergerea documentelor. Atenție: rollbackul codului ar reactiva vechile declanșatoare; se folosește numai după evaluare administrativă.
