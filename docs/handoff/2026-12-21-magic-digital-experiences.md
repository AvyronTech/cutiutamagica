# Magic Digital Experiences — previzualizare pentru aprobare

**Publicat 21 decembrie 2026:** [PR #204](https://github.com/AvyronTech/cutiutamagica/pull/204), runtime `1f1c6c8`, Worker `b5fd2231-b7be-4068-bd9b-e2abb30e3653` la 100%, D1 150, audit SEO live 85 URL-uri/zero probleme. Vezi [dovezile de publicare](../AGENT_HANDOFF.md). Textul de previzualizare de mai jos consemnează starea istorică înainte de release.

Ramura locală `codex/magic-digital-experiences-20261221` continuă lotul Corporate (`f1f1eb0`) din ramura de referință Cloudflare. Sursa Lovable a fost exportul real al draftului `thr_gqe231irextm`. Cele patru instrumente sunt reunite în trei pagini bilingve.

| Funcție | Română | English |
| --- | --- | --- |
| Asistent de cadouri | /asistent-cadouri | /en/gift-finder |
| Bibliotecă și generator | /mesaje-si-urari | /en/messages-and-wishes |
| Felicitări personalizate | /felicitari-personalizate | /en/greeting-card-maker |

Asistentul este intrarea principală. Recomandările folosesc prețurile, disponibilitatea și fotografiile catalogului curent, cu audio când există. Transferul către mesaje și felicitări păstrează modelul selectat și contextul. Biblioteca are peste 300 de mesaje originale bilingve, filtre și compunere locală după persoană, ocazie și ton, cu previzualizare și editare.

Felicitările oferă 12 șabloane, palete, fonturi, text, aliniere, dimensiune și export PNG/PDF. Fișierul A6 are 105 × 148 mm (1240 × 1748 px), iar o felicitare imprimată costă 45 lei pentru fiecare exemplar de cutiuță ales. Opțiunile digitale gratuite rămân funcționale. Costul separat de 25 lei pentru felicitarea serviciului Cadou de departe este păstrat.

## Navigare, SEO și performanță

- Intrare publică în ultima poziție a grupului Informații din footer. Instrumentele au navigare între ele și butonul Cutiuțe în upbar; nu sunt destinații în Menu User. Arhiva Cutiuței urmează Despre Cutiuță în meniurile care o afișează.
- Șase URL-uri canonice, hreflang RO/EN, meta description, imagine Open Graph proprie 1200×630, SSR, date structurate WebApplication și BreadcrumbList, conținut explicativ vizibil și întrebări utile. Vechile căi separate pentru generator și bibliotecă au redirect către pagina combinată. Sitemap core, llms.txt, monitorizarea de trafic și SEO reutilizează registrul existent.
- Fundalurile au variante AVIF la 960/1920/3840 px și fallback WebP. Bibliotecile de mesaje și exportul PDF se încarcă la cerere. Asistentul și compunerea mesajelor funcționează local, fără serviciu AI extern. Nu se transmit numele, dedicațiile sau mesajele către analytics.

## Coș, checkout și administrare

Migrarea D1 aditivă 0150 introduce serviciul `magic-personalised-card` și SKU `CM-MAGIC-CARD-A6`, cu prețul de 4500 bani în registrul comercial existent. Un design se asociază individual cu un exemplar de produs. Configurația este validată pe server, salvată în sesiunea criptată a coșului, în selecțiile coșului și în personalizarea liniei serviciului din comandă. Prețurile, reducerile, plata și facturarea folosesc mecanismele existente. Operatorul găsește previzualizarea și PDF-ul A6 în fișa comenzii. Corpul cererii este limitat la 192 KB pentru fluxurile care acceptă configurații de coș; se păstrează limitele stricte pe numărul de produse și caractere.

## Verificări și starea livrării

- Suita completă: 141 fișiere, 1040 teste trecute. După ultimele ajustări de interfață, 31 de teste țintite trecute și două teste checkout dedicate felicitărilor trecute. Typecheck și lint fără erori (avertismentul Fast Refresh din CarrierMark este preexistent). Build de producție și dry-run Cloudflare au trecut, cu confirmarea `--dry-run: exiting now`. Verificare HTTP SSR pentru toate cele șase adrese (200), patru redirecturi (301) și canonicele proprii. Testare țintită a motorului de mesaje, criteriilor de recomandare, metadatelor, linkurilor și coșului. Testele checkoutului confirmă prețul de 45 lei, reluarea sesiunii, configurația exactă în comandă, lipsa dublurilor și refuzul configurațiilor sau serviciilor nevalide.
- Teste de browser Chromium desktop 1440 px, Chromium EN mobil 320 px și WebKit RO mobil 390 px, fără overflow sau erori JavaScript. Selectarea recomandării, transferul către editor, adăugarea în coș și redeschiderea coșului sunt verificate cu date sintetice locale. Capturi în `.local-artifacts/magic-digital/`.
- Previzualizare locală: `http://127.0.0.1:8194/asistent-cadouri`. Baza de test este izolată sub `/tmp/cm-magic-state`. Publicarea, aplicarea migrației în producție și solicitarea indexării externe a celor șase URL-uri rămân pentru aprobarea proprietarului.
