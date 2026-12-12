# Personalizează Cutiuța — atelier de poveste

## Scop și bază

Lot vizual pornit din `ac85f0d` (PR #130), pe `codex/workshop-story-studio-20261212`. Înlocuiește studioul alb al configuratorului cu un atelier cald, păstrând cutiuța în prim-plan, corpurile Bej/Negru, desenele, mecanismul, imaginile personale și validarea comercială existente. Nu adaugă migrații, servicii, costuri, secrete sau dependențe.

## Scena interactivă

`src/components/workshop/story-studio.ts` construiește decorul reutilizând Three.js: încăpere panoramică, rafturi și cărți cu paralaxă, felinare fără lumini/shadow maps suplimentare, pardoseală procedurală și masă rotundă reală cu trei picioare subțiri din alamă. Masa folosește `MeshPhysicalMaterial` cu transmisie, IOR 1,46 și reflexii discrete pe dispozitivele potrivite; varianta adaptivă folosește sticlă transparentă mai economică. Decorul este în afara zonei de orbitare/zoom/deplasare a camerei.

Masa se retrage când camera ajunge sub cutiuță, inclusiv prin orbitare liberă, astfel încât eticheta inferioară să rămână vizibilă. Nu există soclu opac. Camera implicită încadrează capacul întreg, iar lumina principală este temperată pentru a păstra imaginea de pe capac lizibilă. Nu s-au modificat geometria produsului, dimensiunile fizice sau compatibilitățile.

`model.ts` păstrează randarea la cerere, pauza în afara viewportului și când fila nu este vizibilă, reduced motion, încărcarea dinamică și eliminarea resurselor GPU. Texturile întârziate sunt eliminate și după demontarea scenei. Limitele DPR sunt 2 pe desktop și 1,45 pe mobil, cu maximum 8.294.400 pixeli de framebuffer în modul complet și 2.073.600 în modul economic, inclusiv fullscreen. Sticla fizică utilizează buffer de transmisie la jumătate de rezoluție. Software rendering folosește varianta economică. Fallbackul fotografic și toate controalele formularului rămân utilizabile fără WebGL.

## Imagine originală și livrare

Generare prin instrumentul integrat `image_gen`; fără API cu plată activat de proiect. Master: [workshop-story-v1.png](sources/workshop-story-v1.png). Rezoluția nativă livrată de instrument este **1672 × 941**, nu 4K/8K. Nu este mărită artificial și nu este prezentată ca fotografie a atelierului fizic. Cerința de claritate este tratată prin calitatea sursei și randare 3D adaptivă; nu impunem texturi 8K dispozitivelor mobile.

Promptul de producție: interior original de atelier artizanal pentru cutiuțe muzicale, premium, cinematic și de poveste; dulapuri și sertare din nuc închis, rafturi cu cărți vechi, unelte de alamă, fereastră arcuită cu un orășel la amurg și lămpi calde; centru liniștit pentru un produs separat și detalii la margini; lemn și metal credibile, fără produs, cutiuță, masă, persoane, text, logo, particule, neon sau elemente SF. Compoziție lată solicitată la 3840 × 2160; sursa nativă efectivă este cea consemnată mai sus.

Exporturi versionate în `public/scenes/`:

| Lățime | AVIF aproximativ | WebP aproximativ | Utilizare |
| --- | --- | --- | --- |
| 640 | 27 KB | 32 KB | Fundal mobil |
| 960 | 51 KB | 71 KB | Fundal tabletă / textură 3D economică |
| 1672 | 111 KB | 208 KB | Fundal desktop / textură 3D completă |

Pagina livrează AVIF prin `image-set`, cu fallback WebP. Scena folosește WebP compatibil pentru textura GPU, încărcat doar când se activează 3D. Sursele grafice de producție nu intră în bundle. Decorul nu conține date despre clienți și nu folosește fotografiile personale în fundal. Nu schimbă retenția ori publicitatea fișierelor clienților.

## Pagina și SEO

Stilurile sunt limitate la `.workshop`: fundal dedicat, titlu editorial centrat, previzualizare dominantă, formular crem lizibil, focus vizibil și controale tactile. Pe mobil scena este compactă și poate fi restrânsă; decorul rămâne vizibil în jurul produsului. Aceeași implementare deservește RO și EN, inclusiv eticheta accesibilă a scenei. URL-urile, canonical, hreflang, schema și fluxul comercial sunt păstrate. `lastmod` este actualizat pentru ambele URL-uri ale personalizării în sitemapul dinamic și fallbackul static.

## Verificare și publicare

TypeScript și lint: trecute. Suita unitară/de integrare: **613 teste în 97 fișiere**, toate trecute (219,38 s, maximum doi workers). Verificarea de securitate a sursei: 1.402 fișiere, 108 funcții server, **0 constatări**. Buildul standard, buildul de producție și dry runul Cloudflare au trecut. Suita browser a trecut pe Chromium desktop/mobil, WebKit iPhone/iPad și Firefox: 3D opt-in, rotire, capac, schimbare corp, fotografii și fallback fără WebGL. Patru scenarii vizuale suplimentare au trecut fără erori JavaScript, inclusiv RO/EN la 320 px și ramura de shader a sticlei fizice (exercitată în Chromium software prin semnale QA; nu este certificat un GPU fizic). Testarea a identificat CLS desktop ~0,13–0,16 la schimbarea fontului. Ajustarea lățimii titlului și rezervarea spațiului descrierii au redus deplasările măsurate local la **~0,011 desktop și 0 mobil**; nu sunt rezultate Lighthouse pe 4G ori date de teren. Ultimul build/dry run după aceste ajustări a trecut. Modulul scenei are 5,84 KB gzip și rămâne separat de încărcarea inițială.

Probe finale: [Desktop](workshop-story-qa/desktop.webp), [Mobil](workshop-story-qa/mobile.webp), [Vedere inferioară](workshop-story-qa/underside.webp), [Pagina](workshop-story-qa/page.webp), [datele scenariilor](workshop-story-qa/results.json). Publicarea este urmărită prin PR-ul acestui lot către `codex/cutiuta-cloudflare-final`; receipt-ul final consemnează versiunea live. Testele în browsere emulate nu certifică dispozitive fizice iOS/Android, imprimare sau fidelitate dimensională măsurată. Modificarea este vizuală și nu activează servicii suplimentare ori opțiuni comerciale indisponibile.

## Revenire

Revertul acestui lot readuce studioul precedent; nu necesită rollback D1. Păstrați fișierele versionate publice până la expirarea cacheului și a sesiunilor cu bundle vechi. Verificați întotdeauna arborele publicat față de commitul testat și bindingurile standalone înainte de deploy. Nu resetați checkoutul istoric din Documents, care conține lucrări independente.
