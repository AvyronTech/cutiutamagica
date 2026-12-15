# Atelierul de pe pagina Despre cutiuță

## Referințe din catalog

Am comparat galeriile pentru cele cinci modele disponibile și valorile publice din `/api/v1/catalog/products`. Mai jos sunt valorile afișate de catalog, în ordinea originală. Infograficele nu definesc consecvent axele și poziția capacului. Modelul păstrează separat proporțiile vizuale reconstruite din fotografii, aproximative și nepotrivite pentru fabricație.

| Model | Dimensiuni | Detalii preluate din fotografii |
| --- | --- | --- |
| Pisicuța și luna | 6,4 × 3,6 × 5 cm | Lemn natur, îmbinări întunecate în dinți, ornament pe exterior, ilustrație pe capacul interior. |
| You Are My Sunshine | 6,5 × 3,8 × 5 cm | Lemn închis și gravură deschisă, ornament exterior, muchie frontală cu urechiușă vizibilă în fotografia deschisă. |
| Halloween | 6,4 × 3,8 × 5 cm | Placaj închis cu muchii stratificate, ornamente diferite frontal și lateral, exterior simplu și interior ilustrat. |
| Harry Potter WB | 6,5 × 5 × 4 cm | Lemn închis, panou frontal floral și grafică albastru-aurie pe fața interioară a capacului. Se păstrează dimensiunile publice, chiar dacă graficul unei fotografii indică alte valori. |
| Winter Is Coming | 6,5 × 4 × 5 cm | Placaj închis, emblemă pe față, inscripții distincte pe capacul interior și exterior. |

Fotografiile arată punctele de pivot la extremitățile capacului, sprijinite în urechile de lemn ale lateralelor. Modelul nu atribuie celor cinci cutii balamale exterioare sau încuietori neverificate. Diametrul axului, grosimile, unghiul de deschidere și jocurile de închidere sunt estimate pentru vizualizare. Galeria Harry Potter nu oferă o referință suficientă pentru ornamentul exterior al capacului. Fața interioară și panoul frontal provin din imaginea frontală de produs. Contact sheet QA: `.local-artifacts/assembly-workshop/catalog-reference.jpg`.

## Scenă și resurse

- `assembly-profiles.ts` păstrează măsurile și particularitățile fiecărui model. `assembly-model.ts` reutilizează mecanismul existent, construiește laturile, locașul axului, capacul și manivela, plus bancul, suportul și instrumentul din scenă.
- Texturile de detaliu provin din galeriile magazinului (`card.webp` și fotografiile cu capacul închis). Au fost rectificate pentru suprafața 3D. Pisicuța și Sunshine reutilizează și materialele existente ale atelierului.
- Decorul este o imagine generată pentru prezentare, cu lumină caldă, scule, menghine și sertare pentru piese. Asamblarea, bancul și camera sunt în Three.js. Originalul decorului are 1536 × 1024 px. Derivata AVIF mare are 4096 × 2731 px și este redimensionată din original. Mobilul primește o variantă de 768 px. Generarea nu este o fotografie a unei locații comerciale și nu este un master nativ 4K/8K.
- Three.js se încarcă după apropierea de scenă și randarea se oprește în afara cadrului. Scena statică folosește fotografia selectată când grafica este indisponibilă sau mișcarea este redusă. Secvența audio existentă rămâne disponibilă prin gest explicit.
- Gesturile de derulare conduc asamblarea și demonstrația de așezare a capacului. Ultimul capitol oferă și control manual de deschidere/închidere.

## Verificări

- Chromium 1440 px și 390 px: canvas WebGL, parcurgerea etapelor, selectarea celor cinci modele, închidere și redeschidere, redare și oprire a fragmentului aprobat, fără overflow sau erori JavaScript. Capturi în `.local-artifacts/assembly-workshop/`.
- WebKit 390 px pe ruta EN și Chromium 320 px: preferința de mișcare redusă folosește fotografiile și păstrează selectorul și navigarea pe etape. Emularea nu poate confirma viteza fiecărui dispozitiv fizic.
- Browser la 2048 px și densitate 2×: se selectează AVIF de 4096 px. La 390 px se selectează AVIF de 768 px. Assetul de 4096 px are aproximativ 258 KiB, iar cel mobil 43 KiB.
- 788 teste, typecheck, lint, build și dry run trecute. Verificarea manuală a geometriei este vizuală și nu substituie măsurarea fizică.

Previzualizare izolată pe `http://127.0.0.1:8095/despre-cutiuta`. Fără migrare, comenzi sau publicare în producție pentru acest lot.
