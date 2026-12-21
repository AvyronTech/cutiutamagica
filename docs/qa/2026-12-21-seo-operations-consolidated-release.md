# Consolidare catalog, SEO, măsurare și operațiuni — 21 decembrie 2026

## Proveniență și scop

Bază verificată `83aef785b60774e5a92f31f61ba827f612a18e5c`, `codex/cutiuta-cloudflare-final`. Integrăm în ordinea dependențelor cele patru patchuri locale `63bcf31`, `39c5431`, `09ef651` și `d29985a` (aplicat în `5b63df7`). Referințele și verificările individuale rămân în documentele de handoff din 21 decembrie și `GA4_MOBILE_JOURNAL_HANDOFF_20261221.md`. Lansarea cumulativă a fost autorizată explicit în conversația curentă.

## Raport Google, Bing și Merchant înaintea lansării

- GSC domeniu (cont Cutiuța Magică) 56 indexate, 12 neindexate, ultima actualizare 18 dec. GSC HTTPS prefix (cont AVYRON) 56 indexate, 11 neindexate. Ambele: 5 exemple 404, 2 noindex, 1 alternativă corect canonică, 1 accesată dar neindexată, 1 canonical ales de Google diferit; domeniul are două redirecturi, prefixul unul. Descoperite, neindexate: 0. Canonicalul diferit este `/en`, validare începută în 17 dec.; raportul agregat avea crawl din 16 dec. Inspecția individuală ulterioară a confirmat pagina indexată, crawl mobil 21 dec. 14:41:49, canonical declarat și ales `/en` (preluare reușită). Favicon.ico este raportat ca accesat/neindexat, fiind un fișier de imagine. Coșul EN și înregistrarea contului sunt noindex conform scopului. Alternativa canonică este o căutare internă cu șablon de parametru. Cele 4 șabloane URL istorice sunt 404 corect; încă un șablon root `/$` a fost identificat cu 307 și corectat la 404. Aliasul `/en/music-box/` redirecționează 301 spre catalogul EN. Audit public anterior: 85 URL-uri, 8 produse publice, 6 în feed, zero probleme obligatorii.
- Ambele proprietăți: 7 fragmente de produs valide, 0 nevalide; 7 înregistrări comerciale valide, 0 nevalide, avertismentele raportate au 0 elemente afectate (20 dec.). Ambele: 17 breadcrumbs, 18 fragmente recenzii valide și zero nevalide; HTTPS zero non-HTTPS; date reale CWV insuficiente. Proprietatea domeniului confirmă zero probleme de securitate sau acțiuni manuale. Cinci sitemapuri în fiecare proprietate cu succes (21 dec.), text 85, core 28, produse 16, ghiduri 41, variantă istorică index 77.
- Bing: `sitemap.xml` succes, 85 URL-uri descoperite, zero erori și avertismente. Merchant Center cont 5860088366: șase produse aprobate, zero limitate/neaprobate/în examinare, sursa unică populată `Cutiuța Magică · Catalog oficial RO` (6 produse, ultima preluare 21 dec. 05:13 EET).

Raportul AI generativ din domeniu, 20 sept.–19 dec.: 26 clicuri, 150 afișări, CTR 17,3%, subset al totalului web (76 clicuri, aproximativ 1.140 de afișări). Atelierul, pagina principală și catalogul conduc lista de pagini.

## Îmbunătățiri suplimentare de lansare

- Migrarea aditivă 0155 retrage cele două fișe comerciale vechi din capitolul 04 (`lotr-rings`, `pirates`) numai dacă încă sunt active, viitoare, fără precomandă și fără listare activă pe niciun canal. Ambele condiții au fost confirmate în D1. Identitățile, variantele, prețurile, stocurile și istoricul rămân în baza de date. Cele șase produse actuale, cele trei concepte editoriale și cele trei propuneri Vot Magic rămân în fluxurile lor. Cele patru URL-uri RO/EN retrase răspund 404 și sunt urmărite de audit.
- Melodii primește previzualizări de partajare distincte RO/EN de 1200×630, realizate din fotografiile aprobate ale celor două modele cu aceeași melodie. Imaginile, hreflang, sitemapul static/dinamic și legătura din `llms.txt` sunt sincronizate. Auditul include verificarea de unicitate a imaginilor OG și dimensiunile reale.
- Recomandările oficiale Google din decembrie pentru [căutarea generativă](https://developers.google.com/search/docs/fundamentals/ai-optimization-guide) sunt abordate prin date comerciale consecvente, HTML SSR informativ, legături interne reale, pagini bilingve distincte și conținut util existent. `llms.txt` este o resursă auxiliară pentru consumatori care o folosesc. Pentru Google nu constituie o cerință de indexare. Nu se inventează schema, recenzii, cuvinte-cheie în masă ori termene de livrare.

## Verificări înainte de publicare

- Suită cumulativă: 145 fișiere, 1065/1065 teste; testul suplimentar al migrării 0155 verificat individual. Typecheck, lint (un avertisment Fast Refresh existent la CarrierMark), build de producție, dry-run, audit npm (0 vulnerabilități) și verificare de securitate (0 constatări).
- Export D1 privat și repetiție SQLite izolată 151→155: 16 comenzi, 19 linii, 11 rânduri de stoc păstrate, prețuri și inventar identice, zero încălcări FK. Configurările pragurilor de atenție sunt inițial NULL; activarea trimiterilor Vot Magic rămâne acțiune administrativă distinctă.
- Preview loopback `http://127.0.0.1:8200`, `X-Robots-Tag: noindex, nofollow`; 83 URL-uri canonice, șase pagini de model per locale, șase produse Merchant, 118 imagini, zero orfani și zero probleme obligatorii. 30 de probe de rută desktop Chromium și mobil WebKit (390 px) au trecut după așteptarea hidratării. Fixture-ul local are recenzii absente; avertismentele opționale se consemnează separat. Test de stoc comercial izolat: 1→0→1, preț 119→117 în fixture, cache MISS→HIT, HTML SSR, JSON-LD, checkout și Google XML concordante, produs retras exclus. Nu s-au efectuat comenzi sau plăți reale.

Dovada publicării și sincronizării externe este consemnată în raportul de finalizare după verificarea live.
