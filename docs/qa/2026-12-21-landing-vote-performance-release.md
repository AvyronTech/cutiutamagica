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

## Publicare și verificarea producției

- **PR [#206](https://github.com/AvyronTech/cutiutamagica/pull/206)**, merge `af8424bb057a499bdda6a6aabf5fefca65bd41e0`, arbore identic cu revizia testată `b061e44`. [CI PR](https://github.com/AvyronTech/cutiutamagica/actions/runs/50853490116) PASS. Suită locală completă: 141 fișiere, 1043/1043 teste. Monitorizarea merge-ului: [CI](https://github.com/AvyronTech/cutiutamagica/actions/runs/50854283124).
- Worker `4c6347ff-adc2-4f3a-948d-109dc711a22f`, 100% în producție, deployment `eeff0f29-f3e5-4f8a-80d0-a14828d87eb2` la 17:09:10 UTC. D1 151, zero migrații restante, zero încălcări FK; 16 comenzi, 19 linii, 11 rânduri de stoc păstrate. Toate cele trei propuneri active, zero voturi la verificare. API-ul public returnează cele trei modele, API-ul administrativ răspunde 401 fără autentificare. HTML-ul inițial RO/EN include cele șase modele localizate; 24 fișiere media verificate HTTP 200.
- Auditul live complet înainte și după release: 21 redirecturi, 16 probe sitemap, 10 probe domeniu, 85 URL-uri canonice, 121 imagini, 8 produse, 6 produse comerciale în feed, zero pagini orfane și zero probleme obligatorii. `robots.txt`, toate cele patru sitemapuri și `llms.txt` răspund 200. Două observații opționale de review pentru același produs fără evaluare publicată. Nu au apărut URL-uri noi, deci nu este necesară retrimiterea sitemapurilor sau solicitarea de indexare. Auditul local pe catalogul de test (89 URL-uri, produse fictive fără toate fișierele OG) a semnalat metadate/imagini incomplete ale fixture-ului; inventarul și fișierele reale au trecut în ambele audituri live.
- Chromium desktop și WebKit iPhone 390 px, câte 10 probe publice, trecute după deploy. Capturi efective: [04 desktop](landing-vote-2026-12-21/desktop-ro-in-curand.jpg), [04 mobil](landing-vote-2026-12-21/webkit-ro-in-curand.jpg), [05 desktop](landing-vote-2026-12-21/desktop-ro-decide-magia.jpg), [05 mobil](landing-vote-2026-12-21/webkit-ro-decide-magia.jpg). Nicio comandă, plată sau vot real de test.

## Măsurători după optimizare

Trace local repetat identic (EN, 390×844, DPR 2, Slow 4G, CPU 4×): LCP **2076 → 1713 ms** (−17,5%), CLS 0 în ambele. Două probe locale, fără pretenție de măsurătoare statistică.

Google PageSpeed Insights, 21 decembrie 2026 19:09 EET, după activarea migrării:

| Adresă | Dispozitiv | Performanță | LCP | TBT | CLS | FCP | Speed Index |
| --- | --- | ---: | ---: | ---: | ---: | ---: | ---: |
| [Homepage](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/bcpl9fb7bu1h7owdfs0gou?hl=ro&form_factor=mobile) | Mobil | 94 | 2,1 s | 200 ms | 0 | 2,0 s | 3,3 s |
| [Homepage](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/bcpl9fb7bu1h7owdfs0gou?hl=ro&form_factor=desktop) | Desktop | 97 | 0,5 s | 140 ms | 0,001 | 0,4 s | 0,9 s |
| [/en direct](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/tdd830d26n271wuushmd1c?hl=ro&form_factor=mobile) | Mobil | 99 | 1,9 s | 50 ms | 0,004 | 1,4 s | 1,7 s |
| [/en direct](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/tdd830d26n271wuushmd1c?hl=ro&form_factor=desktop) | Desktop | 99 | 0,4 s | 10 ms | 0,004 | 0,3 s | 1,4 s |

Toate cele patru rapoarte au 100 la SEO, accesibilitate și bune practici. Pagina principală mobilă a variat 96→94, cu LCP încă sub 2,5 s și tranziția de limbă semnalată de Google. EN mobil a urcat 98→99, TBT 100→50 ms. Estimarea desktop pentru economii suplimentare de imagini a scăzut de la 74 la 42 KiB. Rămân recomandările CSS/JS, cache pentru media editabilă și câteva animații decorative; eliminarea generalizată ar afecta interacțiunile, designul ori prospețimea catalogului. Nu există suficiente date CrUX pentru valori reale INP/LCP/CLS. Rezultatele PSI sunt de laborator; auditul tehnic nu echivalează cu o confirmare de indexare din GSC.
