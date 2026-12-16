# Despre cutiuță

Hero-ul și scena derulabilă au decoruri separate. Hero-ul prezintă un prim-plan de produs cu lumina caldă pe lemn și mecanism. Scena 3D păstrează bancul de atelier. Ruta română, perechea engleză și datele structurate rămân cele existente.

## Imagini

ImageGen integrat a generat două surse cu încadrare proprie. Versiunea orizontală are 1672 × 941 px, iar cea verticală are 941 × 1672 px. Din ele am exportat variante AVIF și fallback WebP în `public/atelier/about-hero`. Derivatele maxime au 3840 × 2160 px pe desktop și 2160 × 3840 px pe mobil. Ele sunt redimensionate din sursele originale. Browserul alege lățimea potrivită din `srcset`. Hero-ul are prioritate la încărcare, iar panorama atelierului se încarcă lazy.

Prompturile ImageGen au cerut un prim-plan editorial fotorealist al unei cutiuțe muzicale din mesteacăn, cu gravură discretă, capac deschis, cilindru, pieptene metalic și manivelă în dreapta. Compoziția lată pune cutiuța în dreapta și lasă umbră liberă pentru text în stânga. Compoziția verticală coboară cutiuța în jumătatea inferioară, cu întregul mâner în cadru și spațiu pentru titlu în partea de sus. Ambele folosesc lumină caldă de studio și un blat de nuc închis, fără text integrat în imagine.

## Montaj

`assembly-profiles.ts` definește intervale consecutive pentru bază, panoul din spate, latura stângă, latura dreaptă, panoul frontal, mecanism, capac și manivelă. Fiecare piesă ajunge în poziție înainte să intre următoarea. Mișcarea aliniază piesa înainte de contact. Camera urmărește îmbinările, se apropie de mecanism și revine la cutiuța completă. Derularea înapoi parcurge aceeași secvență în sens invers.

Three.js se încarcă la apropierea de scenă. Randarea se oprește în afara cadrului și când fila este ascunsă. Rezoluția și ritmul de randare rămân adaptate la resursele disponibile. Varianta foto și navigarea pe etape sunt disponibile pentru mișcare redusă și în lipsa graficii 3D. Dimensiunile modelului selectat sunt imediat sub toată scena, în ordinea afișată în catalog.

## Verificări și previzualizare

- 822 de teste au trecut. Verificarea TypeScript, lintul, buildul Vite și simularea publicării Cloudflare au trecut. Lintul raportează avertismentul existent din `CarrierMark.tsx`.
- Chrome a parcurs fiecare piesă în ordine, a revenit la o latură prin derulare înapoi și a verificat comenzile capacului și dimensiunile după schimbarea modelului. Scena a rămas în 3D pe desktop și în emularea mobilă. Cazurile de mișcare redusă și redarea audio au fost verificate separat, inclusiv în WebKit.
- Hero-ul a fost verificat la 320 px, pe mobil Chrome, pe iPhone emulat cu ruta engleză și pe ecran de 2048 px cu densitate 2×. La 320 px s-a încărcat AVIF de 480 px. La 2048 px cu densitate 2× s-a încărcat AVIF de 3840 px. Capturi în `.local-artifacts/about-cinematic-assembly`.
- Previzualizare locală la `http://127.0.0.1:8161/despre-cutiuta`. Lotul are doar schimbări de prezentare și nu necesită migrare sau configurare externă.
