# Cadouri Corporate — previzualizare pentru aprobare

**Publicat 21 decembrie 2026:** [PR #204](https://github.com/AvyronTech/cutiutamagica/pull/204), runtime `1f1c6c8`, Worker `b5fd2231-b7be-4068-bd9b-e2abb30e3653` la 100%, D1 150, audit SEO live 85 URL-uri/zero probleme. Vezi [dovezile de publicare](../AGENT_HANDOFF.md). Textul de previzualizare de mai jos consemnează starea istorică înainte de release.

Ramură locală `codex/corporate-gifts-20261221`, bază `b44859b8742090d3c9650bf4bcd66493be60bd39`. Draftul Lovable `thr_x0wn5ax6icfn` a fost consultat din exportul original, iar implementarea a fost adaptată la runtime-ul Cloudflare actual. Publicarea este amânată până la aprobarea proprietarului.

## Experiența și oferta

- `/cadouri-corporate` și `/en/corporate-gifts`, cu hero cinematic original (sursă 1672×941), randări transparente bej/negru, imagini optimizate WebP și două previzualizări JPEG 1200×630.
- Expoziția cu cinci cutiuțe, trei cu monogramă fictivă și două cu nume ilustrative, urmată de cele trei categorii compacte. Fotografiile standard sunt ale modelelor reale. Playerul reutilizează biblioteca audio autorizată a magazinului.
- Configuratorul are cinci poziții vizibile simultan și navigare pentru toate exemplarele. Reutilizează verificarea fișierelor PNG/JPEG, cu imagine comună, reproporționare/poziționare, nume și până la cinci rânduri individuale. Previzualizarea este ilustrativă; încadrarea fizică se confirmă cu producția înainte de înregistrarea comenzii.
- 149 RON/unitate, transport gratuit în România de la 10 și discount 10% de la 20, calculate centralizat. Cantitatea este limitată la 250 în formular; proiectele mai mari se pot discuta prin contactul magazinului. Pentru cantitățile sub 10 transportul se confirmă în ofertă.
- Footerul și butonul B2B de pe homepage sunt adaptate în acest lot local. Corporate nu este în Menu User. Sitemap, hreflang, canonical, Open Graph, llms.txt, navigarea și statisticile de pagină folosesc mecanismele actuale.

## Pipeline comercial și securitate

- Migrare D1 aditivă 0149: `corporate_settings`, `corporate_requests`, audit al etapelor și setărilor. Fișierele clientului sunt validate și păstrate în R2 privat. Datele personale și logo-urile nu sunt în URL-uri publice.
- Cererea se salvează idempotent, cu limite pentru corp, număr de fișiere și frecvență, verificare same-origin și validare server-side. Adminul cu permisiuni de comenzi poate analiza, confirma oferta acceptată, închide sau converti. Adminul cu acces doar la citire poate consulta, fără modificare.
- Conversia acceptată creează o singură comandă în `orders`, `order_items`, `order_addresses`, `order_events` și `order_tags`, cu audit. Folosește catalogul existent pentru corp (Bej este Pisicuța și Luna, Negru este Sunshine), mecanism compatibil verificat și rezervarea stocurilor reale. Pentru mecanism distinct se rezervă și donatorul, în același flux de stoc. Facturarea și expedierea ulterioare rămân în fluxul curent; conversia nu solicită bani și nu emite documente fiscale automat. Adminul confirmă adresele, CUI, modalitatea de plată și acceptul clientului.
- Comanda are eticheta `corporate_b2b`, legături între fișa comenzii și proiect. Gestionarea ofertei este în `/admin/corporate`; nu există un magazin sau checkout duplicat.

## Verificări

- `npm run typecheck` și `npm run lint` verificate, un singur avertisment Fast Refresh existent în `CarrierMark.tsx`.
- Suita completă: 1016/1017 trecute inițial. Aserțiunea existentă a numărului de adrese sitemap a fost ajustată pentru ruta RO nouă. Reluare țintită a suitei SEO și a testelor Corporate: 42/42, inclusiv 11 teste Corporate. Praguri, autorizare, imagine privată, idempotentă, stoc de corp și mecanism, transport și comandă.
- Build de producție și `npm run cf:deploy:dry` cu final explicit `--dry-run: exiting now`.
- Chromium 1440×1000 și 390×844, WebKit 390×844. HTML SSR RO/EN 200, canonical propriu. Redare audio reală de 15 secunde; încărcare logo, 5 capace sincronizate, editor nume, cerere trimisă și aprobată în dashboard local. Comanda demo 20 cutiuțe: 2.980 lei brut, 298 lei reducere, 0 lei transport, 2.682 lei total, neîncasată, 20 rezervate și o singură linie. Zero erori FK în D1 local.
- Capturi în `.local-artifacts/corporate/`: desktop-hero.png, desktop-five-boxes.png, desktop-models.png, desktop-configurator.png, desktop-personalization.png, mobile-english-hero.png, mobile-configurator.png, mobile-webkit.png, desktop-admin.png, desktop-admin-converted.png, desktop-order.png.
- Preview local izolat pe `http://127.0.0.1:8193/cadouri-corporate` și `/en/corporate-gifts`. Datele QA sunt sintetice și se află în baza temporară `/tmp/cm-corporate-state`. Audio din catalogul public este copiat numai în R2 local pentru redare. Producția, DNS, GSC, Bing și conturile reale nu au fost modificate.

## După aprobare

Reverifică ramura de referință, rulează CI pentru commitul exact, aplică migrarea 0149 pe baza de producție cu backup și verifică publicarea celor două URL-uri. Solicită indexarea adreselor noi și confirmă preluarea lor prin instrumentele SEO existente. Verifică disponibilitatea reală a corpurilor și mecanismelor înainte de convertirea oricărei oferte. Păstrează linkul Corporate în footer și CTA B2B, fără intrare în Menu User.
