# Landing: compoziție desktop și mobil · 11 decembrie 2026

Ramură: `codex/landing-layout-20261211`, bază `af94472` din `codex/cutiuta-cloudflare-final`. Lot separat de optimizările Workers din `codex/workers-usage-20261211`. Ambele trebuie reconciliate cu referința curentă înainte de publicarea comună; niciun lot nu trebuie înlocuit cu versiunea celuilalt.

## Compoziție

- Desktop de la 1024 px: hero și 01 centrate, caruselul 02 la dreapta și 03 la stânga. Titluri, categorii, descrieri și legături centrate.
- Sub 1024 px: toate caruselele și cardurile centrale, cu spațiere laterală simetrică, păstrând fundalul vizibil pe margini.
- Personalizarea este o invitație editorială fără număr, centrată. „Următorul capitol” devine 04, fără numere duplicate.
- Cardul Despre noi și accesul său, titlurile FAQ, recenziile și calendarul cadourilor sunt centrate. Logoul AVYRON din subsol: 84 → 92,4 px (+10%).

## Imagini

Fundaluri decorative noi, generate prin instrumentul integrat imagegen, fără API extern sau abonament nou. Nu sunt fotografii documentare ale catalogului. Imaginile de produs rămân cele existente. Vechile fișiere sunt păstrate, inclusiv pentru rutele care le reutilizează.

Fișiere finale în `public/scenes/`:

- `landing-hero-atelier-v2.avif` și rezerva `landing-hero-atelier-v2.webp`: atelier recognoscibil, cutiuță deschisă și manivelă în stânga, lampă și fereastră în dreapta, centru liniștit pentru UI.
- `landing-hero-atelier-mobile-v2.avif` și rezerva `landing-hero-atelier-mobile-v2.webp`: compoziție portret dedicată, subiecte pe margini și spațiu central pentru card.
- `landing-dedicated-v2.webp`: fereastră rotundă, lună, pisică și felinar în dreapta, suprafață liniștită în stânga pentru carusel.
- `landing-dedicated-mobile-v2.webp`: compoziție portret cu elemente de poveste în jurul cardului central.

Prompts: fotografie cinematică de atelier vintage premium, lemn nuc, lumină caldă de alamă, albastru de seară, atmosferă de poveste realistă, fără text/logo/UI. Hero: cutiuță deschisă cu capac lună și stele și mecanism cilindru/pieptene în stânga, lampă și oraș de basm prin fereastră în dreapta, 45% spațiu central calm. Secțiunea 03: recompunerea decorului existent cu pisica pe cărți și fereastra cu lună în dreapta, jumătatea stângă liberă. Versiunile mobile: portret 9:16, centru vertical liber, obiectele recognoscibile distribuite în colțuri, păstrând paleta originală.

Sursele PNG de generare rămân în directorul local Codex `generated_images/01a2433a-ddb4-71e2-ab99-f4ed78616734`; runtimeul folosește exclusiv exporturile AVIF/WebP din repository. Hero este eager/high priority, celelalte scene se încarcă progresiv prin mecanismul existent. Nu s-au adăugat bucle de randare sau dependențe.

## Previzualizare și verificare

`CUTIUTA_DEV_STATE="$PWD/.wrangler/state" npm run dev -- --host 127.0.0.1 --port 8106`

`scripts/test-landing-layout.mjs` verifică geometria cardurilor/titlurilor la 360, 390, 768, 1024, 1440 și 1920 px, reduced motion și WebKit mobil; salvează rezultate și capturi în `.local-artifacts/landing-layout`. Se pot furniza `PLAYWRIGHT_CHROMIUM_EXECUTABLE` și `PLAYWRIGHT_WEBKIT_EXECUTABLE` pentru browserele locale existente. Catalogul de test local are produse existente repartizate în cele trei categorii și stoc de test, fără efecte în producție; nu folosi aceste date pentru publicare.

Publicarea rămâne pentru lotul comun de la final, conform instrucțiunii administratorului. Nu există migrații, modificări DNS, WAF sau servicii externe în acest lot. Rollback: revertul commitului vizual; vechile imagini sunt păstrate.

## Rezultate

- TypeScript, lint, build obișnuit, build producție și `cf:deploy:dry`: trecute. Ultimul dry run include exporturile AVIF și numerotarea navigării laterale.
- Vitest: 94 fișiere, 587 teste trecute, cu `--maxWorkers=1 --testTimeout=30000 --hookTimeout=30000` (545,97 s pe Mac cu alte verificări concurente). Prima rulare paralelă cu buildul a întâlnit timeouturi; rularea finală cu un singur worker a trecut. Codul serverului nu este modificat în acest lot.
- Geometrie browser: 360, 390, 768, 1024, 1440, 1920 px, reduced motion și WebKit mobil: trecute, fără overflow orizontal și fără erori JavaScript observate. Zonele suplimentare centrate au fost reverificate la 390 și 1440 px, inclusiv în engleză.
- Numerotarea laterală este sincronizată cu titlurile: 01, 02, 03, 04; personalizarea rămâne accesibilă separat. Navigarea pe capitole funcționează și pe `/en`.
- Hero AVIF: 79.361 bytes desktop, 43.420 bytes mobil; rezerve WebP: 191.326 și 88.648 bytes. Acestea sunt dimensiuni de fișiere, nu un scor Lighthouse; nu s-a măsurat un scor Lighthouse de producție pentru lotul local.
- Capturi și rezultate: `.local-artifacts/landing-layout/` și `.local-artifacts/landing-layout-en/`; prima matrice completă este păstrată în `results-eight-viewports.json`.
- Fără push, merge, deploy, migrații remote sau modificarea catalogului real. Previzualizarea folosește exclusiv catalogul de test local.
