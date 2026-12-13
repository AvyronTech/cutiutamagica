# Decor cinematic pentru subsol

Bază `46d625b`, ramură `codex/cinematic-footer-scene`. Imagine originală generată cu instrumentul integrat imagegen, compoziție 3D fotorealistă de atelier nocturn, cu spațiu calm pentru navigare. Nu este o fotografie sau un model tehnic al unui produs din catalog.

## Imagini și integrare

- Master panoramic: `public/scenes/footer-story-v3-wide-2172.webp`, **2172 × 724 px**. Master portret: `public/scenes/footer-story-v3-mobile-1024.webp`, **1024 × 1536 px**. Acestea sunt dimensiunile reale generate, fără upscale sau pretenție de 4K nativ.
- Variante desktop 960/1600/2172 px și telefon 480/768/1024 px, AVIF și WebP. Sunt generate cu Sharp, fără decupare, deformare sau modificări creative; sursele PNG sunt păstrate local în `.local-artifacts/footer-cinematic/sources/` și în directorul imagegen original.
- AVIF: aproximativ **19–67 KB** pentru imaginea selectată, în funcție de ecran/DPR; WebP: 27–151 KB. Browserul alege o singură imagine, nu întreaga colecție. Inventar complet local: `.local-artifacts/footer-cinematic/assets.json`.
- `FooterScene.tsx` existent este reutilizat ca `picture` decorativ, cu imagine portrait sub 768 px. `Footer.tsx` îl montează o singură dată în subsolul comun; structura, textele, linkurile, contactele și bannerele rămân intacte.
- Poziționare absolută fără efect asupra dimensiunii subsolului. Straturi statice de umbrire și text secundar ușor luminat pentru contrast, `pointer-events: none`, `aria-hidden`, alt gol, lazy loading nativ și un IntersectionObserver care declanșează o singură dată încărcarea la 400 px de viewport, apoi se dezactivează; prioritate scăzută și decodare asincronă. Fără canvas, Three.js sau buclă de animație pentru subsol. Modulele 3D ale configuratorului și paginii Despre nu sunt modificate.
- High Contrast / forced colors și imprimarea ascund decorul. Dacă fișierul nu poate fi încărcat, rămâne gradientul tematic existent și navigarea funcțională. Nu se introduc dependențe sau servicii externe la runtime.

## Verificare și publicare

Verificări obligatorii: typecheck, toate testele, lint, build, dry-run; catalog, coș și navigare pe desktop/mobil. QA dedicat: nouă tipuri de pagini RO/EN la 320/390/540/768/1440/2560 px și WebKit 390, plus audit al tuturor paginilor din sitemap. Se verifică și imagini indisponibile, fără JavaScript, forced colors, orientare, text, contrast, lipsa unui canvas și dimensiunile subsolului față de baseline.

Rezultatele, capturile, măsurătorile și probele sunt în `.local-artifacts/footer-cinematic/`; receipt-ul PR-ului consemnează verificările efectiv trecute și publicarea. Nu se pretinde testare fizică pe orice dispozitiv sau garantarea tuturor scenariilor posibile. Fără migrări, modificări comerciale, DNS ori servicii cu plată. Rollback prin versiunea Worker anterioară.

## Prompturi finale — instrument integrat imagegen

### Panoramă

```text
Use case: stylized-concept. Asset type: decorative background for the footer of Cutiuța Magică, a premium wooden hand-cranked music box shop. A deeply cinematic, photorealistic 3D-rendered fairy-tale artisan workshop at night, believable aged walnut shelves, subtle antique brass tools and small unbranded wooden hand-cranked music boxes at the very edges, warm amber practical lights and a faint muted teal moonlit distance, a receding doorway and layered architectural depth, tactile natural materials, exquisite realistic indirect lighting and restrained volumetric haze. Quiet, intimate and elegant, not a toyshop or fantasy game. NO text, NO letters, NO logos, NO people, NO watermarks, NO UI. This will sit BEHIND real light cream website navigation: keep the broad central region dark, softly graded, visually calm, free of bright hotspots and fine high-contrast clutter. The periphery must still tell a clear workshop story. Do not generate any footer text or mockup; only the full-bleed environment artwork. Composition: very wide horizontal establishing shot, about 3:1 aspect ratio, maximum native resolution. Deep workshop perspective and negative space spanning the middle 75% of the frame; warm lamp glow and carefully crafted objects concentrated at extreme lower left and right edges, distant doorway slightly right of center. Dark walnut tabletop hinted along bottom corners. Intended footer height is 400px on a 1440px desktop page; use the full breadth deliberately.
```

### Portret pentru telefon

```text
Use case: stylized-concept. Asset type: decorative background for the footer of Cutiuța Magică, a premium wooden hand-cranked music box shop. A deeply cinematic, photorealistic 3D-rendered fairy-tale artisan workshop at night, believable aged walnut shelves, subtle antique brass tools and small unbranded wooden hand-cranked music boxes at the very edges, warm amber practical lights and a faint muted teal moonlit distance, a receding doorway and layered architectural depth, tactile natural materials, exquisite realistic indirect lighting and restrained volumetric haze. Quiet, intimate and elegant, not a toyshop or fantasy game. NO text, NO letters, NO logos, NO people, NO watermarks, NO UI. This will sit BEHIND real light cream website navigation: keep the broad central region dark, softly graded, visually calm, free of bright hotspots and fine high-contrast clutter. The periphery must still tell a clear workshop story. Do not generate any footer text or mockup; only the full-bleed environment artwork. Composition: tall portrait establishing shot, about 2:3 aspect ratio, maximum native resolution, designed specifically for a 390px-wide and 650px-tall mobile website footer. A narrow intimate workshop with layered shelves only at the very edges, subtle receding doorway high in the distance, center 80% kept quiet dark walnut/charcoal so navigation columns and contact links are readable. Warm practical light confined to the far bottom corner, no bright light behind central text. Same premium amber, walnut and muted teal atmosphere as a panoramic nighttime workshop.
```
