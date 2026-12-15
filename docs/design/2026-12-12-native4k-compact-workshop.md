# Atelier 4K nativ și configurator compact

## Cerința și baza

Ramură `codex/workshop-compact-4k-20261212`, pornită din `bb0417a` (PR #131). Administratorul a ales explicit **randare 3D locală**. Conexiunea Runway necesită reautentificare și nu a fost folosită pentru generare; nu s-au consumat credite, activat abonamente sau adăugat servicii externe. Fundalul anterior de 1672×941 este păstrat pentru compatibilitatea sesiunilor vechi, dar noua pagină folosește un master distinct.

## Mastere native și surse

Atelierul este construit procedural în Blender 4.5.9 LTS, cu geometrie proprie: podea din scânduri, dulapuri cu sertare și mânere, rafturi, cărți cu coperte și inscripții, fereastră arcuită, unelte, lămpi și siluete de sat la amurg. Lemnul și pielea au materiale procedurale, metalul reflectă luminile, iar iluminarea este calculată în Cycles. Decorul este o scenă creată pentru brand, nu o fotografie a unei locații fizice.

- Pagina: **3840×2160**, randare directă, fără mărirea unei imagini mai mici.
- Panorama 360°: **4096×2048**, randare equirectangulară separată. Aceasta este rezoluția întregii panorame, nu 4K pentru fiecare direcție a camerei.
- Surse PNG și `.blend`: `docs/design/sources/workshop-native-v2-*`.
- Generare reproductibilă: `scripts/design/render-workshop.py`.
- Export/verificare: `scripts/design/export-workshop-assets.py`; refuză mastere cu dimensiuni greșite și exporturi mai mari decât sursa.
- Inventar cu rezoluții și dimensiuni efective: [manifest](workshop-native-v2-manifest.json).

Comenzile se rulează din rădăcina repository-ului, cu Blender și Pillow cu suport AVIF disponibile local:

```sh
blender --background --python-exit-code 1 --python scripts/design/render-workshop.py -- --final
python scripts/design/export-workshop-assets.py
```

Randarea este offline și folosește doi threads pentru traseele Cycles; denoiserul are propriul consum temporar de memorie. Blender, scripturile și scena de lucru nu sunt livrate browserului și nu sunt executate în Worker. Fișierul `.blend` și PNG-urile rămân surse de proiect; numai derivatele AVIF/WebP din `public/scenes` sunt publicate ca assets.

## Calitate adaptivă și realism

Pagina livrează 640 px pe telefon, 960 px pe ecrane compacte, 2048 px pe desktop obișnuit și masterul 3840 px pe afișări mari, cu AVIF și fallback WebP. Exemple efective: AVIF 640 ~15 KB, 2048 ~63 KB și 3840 ~167 KB. Nu se livrează 4K unui telefon doar pentru că are DPR ridicat.

Scena interactivă mapează panorama într-o sferă, fără repetarea unei fotografii plane de trei ori. Rafturile decorative simplificate din implementarea anterioară sunt înlocuite prin decorul randat; masa transparentă rămâne geometrie 3D interactivă. Aceasta reduce numărul de obiecte desenate în timp real. Produsul, manivela, capacul și mecanismul rămân modelul 3D existent, construit după referințele catalogului. Sunt adăugate microrelief discret pentru lemn și gravură, fără schimbarea geometriei comerciale sau a dimensiunilor profilurilor.

Panorama se încarcă progresiv: 1024 px inițial, 2048 pentru dispozitive potrivite și 4096 numai la afișări mari/fullscreen. Limita raportată de GPU este respectată. Prima textură rămâne vizibilă pe durata upgradeului sau dacă acesta eșuează. Pe software rendering, dispozitive slabe ori cu preferințe restrictive se păstrează nivelul economic. Randarea la cerere, pauza în afara ecranului/fila ascunsă, reduced motion, limitele de framebuffer și fallbackul fără WebGL sunt păstrate. Masa se retrage la vederea inferioară, pentru inspecția cutiuței și a etichetei.

## Configurator și audiție

Pe mobil, Model și finisaj ocupă 94 px, lângă Melodia. Numele lungi ale melodiilor pot ocupa două rânduri; selectorul nativ rămâne operabil prin tastatură și cititor de ecran. Play/Stop folosește un buton cu stare accesibilă, fără playerul nativ ori download.

„Învârte manivela” este lângă controlul capacului și folosește **același element audio** ca selectorul. Pornirea, oprirea, finalul melodiei, schimbarea melodiei/culorii și ascunderea filei păstrează stările sincronizate. Numai manivela este animată; nu se rotește întreg mecanismul. Audiția folosește înregistrările publicate și aprobate ale magazinului. În perioada de previzualizare se pot asculta Pisicuță/Lună, Sunshine și Noapte de Halloween; melodiile speciale Harry Potter/Winter rămân excluse. Nu există autoplay audio.

Imaginile Atelierului sunt într-un singur rând cu derulare tactilă, tastatură și săgeți. Se încarcă miniaturi, nu toate originalele. Încărcarea fotografiei rămâne imediat sub rând, inclusiv după alegerea unui design. Selectarea unui fișier comută pe fotografia proprie; eliminarea golește și inputul. Instrumentele de decupare se ascund când este activă o imagine din atelier și redevin disponibile pentru fotografia proprie. Brief-ul pentru design manual și detaliile suplimentare sunt pliante, pentru economie de spațiu.

## Pauza comercială din publicarea inițială

Starea de mai jos descrie publicarea inițială. Redeschiderea comenzilor din 15 decembrie este documentată în [handoff](../AGENT_HANDOFF.md#redeschiderea-comenzilor-personalizate-și-masa-fixă--15-decembrie-2026).

`src/lib/workshop-availability.ts` este sursa comună a pauzei comerciale. Pagina, configurațiile locale, audițiile și ciornele autentificate rămân accesibile. CTA-ul, contul și eventualele configurații existente în coș arată „În curând”.

Backendul refuză crearea unei configurații comandabile și cotația/plasarea unor linii `studio-*` cu 409, înainte de operațiuni comerciale. Reordonarea din cont este blocată inclusiv pentru bundle-uri vechi, prin răspunsul 409 al verificării disponibilității. Produsele standard nu sunt afectate, iar comenzile istorice nu sunt modificate. Nu se trimit notificări, nu se rezervă stoc și nu se emit plăți, facturi sau AWB din această schimbare.

Redeschiderea necesită o decizie explicită și o nouă publicare a flagului. Atunci revin opțiunile din matricea verificată de compatibilitate și toate verificările comerciale existente; redeschiderea nu activează automat servicii, stocuri sau profiluri nevalidate. Textele publice, metadata și llms urmează aceeași stare, fără documente juridice modificate.

## Landing și celelalte fundaluri

Ordinea paginii, a navigării și a straturilor de fundal este **03 → 04 → Personalizează**. Fundalurile încărcate la cerere folosesc surse responsive și se schimbă la rotirea/redimensionarea dispozitivului. Secțiunea 04 are și fallback portret propriu, iar focalizarea fundalului Emoții este ajustată pentru telefon. Tranzițiile existente, preîncărcarea apropiată și variantele reduced motion/save-data sunt păstrate; nu se adaugă un loop WebGL pe landing. URL-urile și canonical/hreflang sunt păstrate; sitemapul reflectă schimbarea reală a homepage-ului RO/EN.

## Verificări și starea livrării

- 614 teste în 97 fișiere: trecute, inclusiv pauza comercială; scenariile comerciale istorice sunt păstrate cu redeschidere simulată strict în teste.
- Typecheck, lint și build standard: trecute; ultimele ajustări vizuale și exporturile se verifică și prin buildul de producție/dry run final.
- Probe inițiale desktop și WebKit iPhone: alinierea controalelor, un singur rând de imagini, upload/clear, Play/Stop și controlul manivelei trecute. Fișierele audio folosite în browserul local sunt octeții înregistrărilor aprobate din producție, serviți prin fixture de test; nu sunt melodii sintetice și nu sunt scrise date în producție.
- Matricea finală Chromium desktop/mobil, WebKit iPhone/iPad și Firefox: trecută, inclusiv fallback fără WebGL, fotografii, rotire, capac și alegerea melodiei din linkul produsului. Alte patru scenarii au trecut pentru controalele compacte, uploadul prin butonul tematic, audiția/manivela și EN 320 px / profil economic. Niciun profil mobil nu a cerut fișierele 4K.
- Landing: desktop, iPhone, tabletă și reduced motion + save-data trecute; ordinea 03 → 04 → Personalizează și schimbarea sursei la rotirea ecranului sunt confirmate. Capturile sunt păstrate în `.local-artifacts/workshop-native4k/qa`.
- Securitate: 1.426 fișiere, 108 funcții server, 0 constatări. Buildul de producție și dry runul au trecut; ultimul build/dry run după retușurile de încadrare, notificare și fallback CSS a trecut. Fullscreen într-un viewport 4K: framebuffer 3838×2060, sursa panoramei 4096 px cerută și randată, fără erori JavaScript. Cele patru scenarii pentru controale au fost repetate și au trecut pe această versiune. CLS local Chromium: ~0,013 desktop / 0 mobil, fără echivalare cu un audit Lighthouse sau date de teren.
- Finalizare: 13 decembrie 2026. Capturile finale și verificarea independentă live sunt identificate în receipt-ul PR-ului.

Nu se pretind dispozitive fizice iOS/Android testate, imprimare calibrată, dimensiuni măsurate suplimentar sau fidelitate fizică certificată 1:1. Fidelitatea vizuală și corectitudinea funcțională sunt verificări distincte.

## Revenire

Revertul acestui lot readuce scena și aranjarea anterioare; fără migrații ori rollback de date. Nu redeschideți accidental personalizarea la un rollback vizual: păstrați flagul comercial închis dacă decizia administratorului nu s-a schimbat. Păstrați assets versionate din sesiunile precedente până la expirarea cacheurilor.


Capturi versionate: [scena implicită](native4k-qa/studio.webp), [controale mobil](native4k-qa/mobile-controls.webp), [controale desktop](native4k-qa/desktop-controls.webp), [04 pe mobil](native4k-qa/chapter-04-mobile.webp). [Controale și resurse cerute](native4k-qa/controls-results.json) · [Landing și surse responsive](native4k-qa/landing-results.json).
