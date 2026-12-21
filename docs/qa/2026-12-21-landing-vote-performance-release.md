# Capitolele 04–05, performanță și publicare controlată · 21 decembrie 2026

Ramura `codex/upcoming-collection-20261221` cumulează `db66166` (cele trei prezentări din capitolul 04), `8fb2bc5` (Vot Magic, rezultate și administrare) și optimizările de mai jos. Detalii funcționale și migrare în [handofful Vot Magic](../handoff/2026-12-21-magic-vote.md). Cele trei propuneri din 05 rămân exclusiv în carusel; inventarul URL-urilor canonice și catalogul comercial nu primesc fișe noi pentru ele.

## Măsurătorile Google înainte de publicare

Rapoarte PageSpeed Insights solicitate direct în interfața Google în 21 decembrie, 18:48–18:50 EET. Endpointul public API a răspuns 429 (cotă zilnică), dar interfața oficială a generat ambele rapoarte. Date de laborator Lighthouse 13.8, fără suficiente date CrUX pentru valori pe utilizatori reali.

| Adresă | Dispozitiv | Performanță | LCP | TBT | CLS | FCP | Speed Index |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Homepage](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/6trsihecb5u57f5x5ys0v1?hl=ro&form_factor=mobile) | Mobil | 96 | 2,0 s | 80 ms | 0,004 | 2,0 s | 3,7 s |
| [Homepage](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/6trsihecb5u57f5x5ys0v1?hl=ro&form_factor=desktop) | Desktop | 97 | 0,5 s | 80 ms | 0,002 | 0,4 s | 1,7 s |
| [/en direct](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/qzojnkof09bywiwrk61xp9?hl=ro&form_factor=mobile) | Mobil | 98 | 1,8 s | 100 ms | 0,003 | 1,4 s | 2,3 s |
| [/en direct](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/qzojnkof09bywiwrk61xp9?hl=ro&form_factor=desktop) | Desktop | 99 | 0,4 s | 80 ms | 0,002 | 0,3 s | 1,1 s |

Accesibilitate, bune practici și SEO: 100 pe toate cele patru probe. Google suprinde alegerea client-side a limbii la accesul inițial pe `/`; testul direct `/en` elimină această tranziție pentru o măsurare distinctă. Semnalele canonice RO/EN nu se modifică. Trace DevTools public EN, desktop fără throttling: LCP 937 ms și CLS 0,01. Trace local înaintea optimizărilor, EN, viewport 390×844, DPR 2, Slow 4G, CPU 4×: LCP 2076 ms, CLS 0. Aceste măsurători locale nu sunt comparate direct ca scoruri cu PSI.

## Optimizări implementate

- PSI a identificat fotografii de card supradimensionate. Falling in Love primește derivate AVIF la 384 și 544 px pentru carusel, păstrând variantele originale de 640 și 1120 px. Corectăm `sizes` în funcție de lățimea reală a cardului, inclusiv limita din dreapta butoanelor plutitoare. Sursa comercială și fișierele originale din feeduri rămân cele existente.
- Previzualizările capitolului 04 primesc variante AVIF/WebP de 384 px, iar votul capitolului 05 de 256 px. Cele trei AVIF mici din 04 însumează 45.667 B față de 97.901 B (−53,4% pentru dispozitivele care aleg variantele mici), iar în 05 însumează 28.119 B față de 82.711 B (−66%). Variantele 640/1120 și 480 px sunt păstrate pentru densitate ridicată. Încărcarea rămâne lazy, denumirile și dimensiunile sunt declarate.
- Tranzițiile de border/background și shadow semnalate la carduri devin actualizări discrete, cu mișcarea `transform`, iluminarea și apariția animată păstrate. Efectele din hero și decor continuă să funcționeze cu throttlingul și respectarea `prefers-reduced-motion` existente.
- CSS-ul critic și componentele React, Motion și interacțiunile inițiale sunt necesare pentru încărcător și navigație. PSI estimează ~29–32 KiB de CSS și ~197–198 KiB JS neutilizat în timpul unei singure încărcări, dar aceste date nu justifică eliminarea funcțiilor folosite la scroll, în coș și în navigarea ulterioară. Nu schimbăm profilul cache al fotografiilor comerciale editabile pentru a evita afișarea unei versiuni vechi după o modificare de produs. Fundalul de atelier rămâne la calitatea disponibilă.

## Migrare și siguranța datelor

D1 producție, înaintea publicării: schema 150, singura migrare restantă 0151; cele trei sloturi sunt ciorne cu zero voturi. Export privat de 3.242.818 B și repetiție SQLite izolată: schema 150 → 151, 16 comenzi, 19 linii și 11 rânduri de stoc păstrate, trei propuneri active, zero încălcări FK înainte și după. Importul de repetiție a necesitat dezactivarea FK doar pe copia izolată, datorită ordinii declarațiilor din export; integritatea a fost verificată cu FK reactivate. Pentru această migrare de conținut se publică mai întâi fișierele și codul compatibil cu schema 150, apoi se activează propunerile prin 0151, evitând o fereastră cu fotografii inexistente sau votare prin logica veche.

## Verificări locale înainte de publicare

- Typecheck, lint (avertismentul existent CarrierMark), build de producție, dry-run Cloudflare, verificare de securitate și audit npm: trecute, zero vulnerabilități.
- 36 scenarii de afișare în Chromium și WebKit, desktop 1440 px, tabletă 768 px, mobil 390 px și 320 px, RO/EN. Verificate imaginile, textele, navigarea, capitolele 04/05, catalogul, personalizarea, Despre, coșul, checkoutul și autentificarea, fără overflow sau erori de script.
- Votarea, persistența după reload, resetarea, rezultatele administrative și accesul autentificat au trecut pe copia locală. Nu s-au efectuat voturi de test în producție.
- Inventarul SEO, sitemapurile și directivele pentru crawlere rămân cele existente; cardurile de preview și vot nu creează URL-uri de produs.
