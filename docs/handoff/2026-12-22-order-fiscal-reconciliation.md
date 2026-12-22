# Reconciliere comenzi și nomenclator fiscal

## Cod

- Numele și codul fiscal al cutiuței Atelier folosesc produsul existent `Cutiuță muzicală personalizată` / `CM-ATELIER-PERS`, atât pe aviz, cât și pe factură. Snapshoturile comerciale, serviciile, prețurile și documentele emise rămân intacte.
- Reconcilierea eMAG păstrează o livrare FAN confirmată și sincronizează livrările SAMEDAY asociate, independent de confirmarea plății marketplace și a decontului. Statusul eMAG Finalizată nu este singur dovadă de livrare. Verificarea istorică și protecțiile pentru facturi duplicate rămân obligatorii.
- AWB-urile SAMEDAY înregistrate după trecerea cursorului comun au o recuperare de istoric izolată pe expediere, în ferestre de maximum două ore, maximum două pagini per solicitare și maximum șapte zile de istoric. Se păstrează doar evenimentele AWB-ului asociat. Nu se modifică cursorul comun, stocurile, tarifele, API-ul curierului sau planul Workers Free.
- Diferențele de ramburs înregistrate ca ajustări nereconciliate sunt afișate separat la marjă, cu semn și stare explicită. Nu sunt scăzute ca o cheltuială și nu sunt adăugate la venit până la reconciliere.

## Operațiuni confirmate separat de livrarea codului

- Două încasări ramburs confirmate de SAMEDAY, identice cu valorile comerciale, au fost reconciliate prin acțiunea administrativă existentă și confirmate în Oblio; facturile existente au fost păstrate.
- Au fost asociate expedițiile verificate din portaluri, cu audit și fără facturi duplicate. Pentru o expediere cu predare la locker, confirmarea administratorului este distinctă de scanarea în rețeaua curierului. Un aviz existent/automat la înregistrarea AWB a fost verificat; facturarea la livrare rămâne supusă regulilor existente.
- Facturile platformei eMAG (tip 13) sunt distincte de cele ale magazinului. Dacă există o astfel de factură și transport facturabil în comandă, emiterea automatizată a facturii magazinului se oprește până la reconcilierea transportului, prevenind facturarea dublă.
- O diferență pozitivă între rambursul declarat și factura emisă a fost identificată prin oferta de curier selectată, comparată cu transportul facturat clientului. Este înregistrată intern ca ajustare de transport nereconciliată și notificare administrativă. Nu s-au modificat comanda, factura sau încasarea respectivă, iar clienta nu a primit comunicări din această operațiune. Viramentul în cont necesită extras/borderou verificabil.
- Modelul nou `CM-FALLING-IN-LOVE` a fost adăugat în nomenclatorul Oblio conform catalogului. Pentru factura eMAG lipsă s-a pregătit reconcilierea fiscală, fără emitere și fără transmitere; aprobarea pentru emiterea sa nu a fost dată.

Fișa SAMEDAY precizează suma exactă a rambursului de încasat și costul de transport separat. Nu există migrație D1 sau configurare externă nouă. Datele clienților și identificatorii de plată nu sunt incluse în repository.
