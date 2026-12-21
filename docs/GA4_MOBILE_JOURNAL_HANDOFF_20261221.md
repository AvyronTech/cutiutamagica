# Atribuire GA4, fotografie de produs pe mobil și CTA editorial

## Scop și bază

- Ramură locală `codex/ga4-mobile-journal-20261221`, pornită din `origin/codex/cutiuta-cloudflare-final` la `83aef785b60774e5a92f31f61ba827f612a18e5c`.
- Runda de catalog, Merchant, indexare și FAQ de livrare rămâne în worktree-ul său, cu commitul local `63bcf31`. Nu există dependență de acel patch sau de migrarea lui.
- Schema D1 existentă este suficientă pentru această rundă.
- Validare în preview local cu copie izolată a fixture-ului D1/R2. Nicio publicare ori modificare a proprietăților GA4, a conturilor externe sau a stocului comercial.

## GA4 Facebook și Instagram

În implementarea de referință, iframe-ul statistic primea `page_location` curățat de query și nu avea câmpuri de campanie. Testul nou cu consimțământ a reprodus patru eșecuri de atribuire, inclusiv Facebook și Instagram. Același transport procesează acum `campaign_source`, `campaign_medium` și, dacă identificatorul este cunoscut, `campaign_name` prin comanda documentată `gtag('set', ...)` înainte de `config` și de primul `page_view`.

Sursele acceptate sunt `facebook` și `instagram`. Canalul este `organic_social`, inclusiv vechile valori documentate `story` și `reel`. Identificatorii aprobați în cod sunt `halloween_2026` și `cadouri_dec2026`, confirmați în documentația marketingului și în calendarul din worktree-ul de marketing. Campaniile ulterioare se pot adăuga în aceeași listă de identificatori. Pentru identificatorii necunoscuți se transmit numai sursa și canalul validate. Parametrii repetați sau valorile de sursă/canal nepermise sunt respinși. `utm_content`, e-mailul, tokenurile și fragmentele URL nu intră în datele GA4. Acordul trebuie acordat înaintea inițializării, iar navigarea internă păstrează campania primei pagini măsurate în cadrul iframe-ului. Testele folosesc un `dataLayer` simulat și nu contactează GA4.

Documentația oficială relevantă este [GA4 configuration](https://developers.google.com/analytics/devguides/collection/ga4/reference/config), [Set custom campaign data](https://support.google.com/analytics/answer/11259997).

## Performanță mobilă și design

Fotografia Pisicuță și Lună era deja în HTML-ul SSR, cu AVIF/WebP, `loading="eager"`, prioritate ridicată și raport de aspect rezervat de CSS. Am păstrat aceeași imagine și aceeași selecție de variante și am adăugat un singur preload AVIF, derivat din aceleași surse ca `<picture>`. Miniaturile primesc prioritate redusă. Modelul media este încărcat la cerere, iar audio are în continuare `preload="none"`. Foaia CSS specifică paginilor de produs este generată din foaia existentă prin filtrarea selectorilor care aparțin exclusiv altor pagini, folosind aceeași abordare PostCSS ca homepage-ul. Regulile comune, galeria, playerul, conținutul, recenziile și coșul rămân incluse. Dimensiunea foii globale minificate este 620.255 bytes, iar cea de produs 491.239 bytes, o reducere de 20,8% pentru această resursă înainte de compresia de transfer.

Profilul de test a folosit Chrome desktop emulat mobil, viewport 390 × 844, DPR 2, CPU 4× încetinit, RTT 150 ms, download 200.000 B/s, upload 93.750 B/s, cache rece, aceeași pagină EN și același fixture pentru ambele build-uri. Sunt trei perechi alternate de navigări pe build-ul final, plus o comparație precedentă pe implementarea identică a optimizării produsului. Toate valorile din tabel sunt în ms de la începutul navigării, cu excepția CLS.

| Rulare  | LCP înainte | LCP după | Start foto înainte / după | Sfârșit foto înainte / după | Prima miniatură înainte / după |
| ------- | ----------: | -------: | ------------------------: | --------------------------: | -----------------------------: |
| 1       |        5044 |     4232 |                 433 / 487 |                 3831 / 3690 |                    4336 / 3981 |
| 2       |        5136 |     4172 |                 393 / 244 |                 3757 / 3469 |                    4864 / 3829 |
| 3       |        5252 |     3992 |                 399 / 419 |                 3717 / 3625 |                    4949 / 3665 |
| Mediană |        5136 |     4172 |                 399 / 419 |                 3757 / 3625 |                    4864 / 3829 |

În rularea asupra build-ului final, LCP median s-a redus cu 964 ms (18,8%) și fiecare pereche are LCP mai mic. O primă comparație a aceleiași optimizări de produs a indicat 4752 ms înainte și 4348 ms după (8,5%), tot cu trei perechi favorabile. Ambele seturi de măsurători sunt păstrate în artefactele locale.

Elementul LCP a rămas aceeași fotografie de 59.086 bytes, cu o singură descărcare în fiecare rulare. Începutul descărcării nu s-a îmbunătățit repetabil (mediană finală 399 ms înainte, 419 ms după). TTFB median final 169 / 165 ms. Durata mediană a transferului fotografiei a fost 3364 ms înainte și 3206 ms după. În HTML-ul inițial există o singură preîncărcare AVIF cu prioritate ridicată, iar fotografia rămâne înaintea miniaturilor. În aceste rulări nu s-a descărcat Three.js pentru produs. CLS maxim 0,00129 înainte și 0,00137 după. Timpul median de blocare din sarcini lungi a variat de la 1500 la 2080 ms. Datele nu constituie măsurare INP sau date CrUX și nu demonstrează atingerea LCP de 2,5 s.

Comandă de reproducere cu două preview-uri locale și Chromium disponibil.

```sh
node scripts/test-product-mobile-perf.mjs http://127.0.0.1:8194 http://127.0.0.1:8196
```

Capturile desktop RO (1440 × 940) și mobil EN (390 × 844, cu mișcarea redusă) sunt identice la nivel de fișier PNG înainte și după. În browser au funcționat alegerea fotografiei secundare, zoom, redarea primei apăsări a playerului, adăugarea în coș și trecerea la foaia de stiluri generală în coș, fără erori JavaScript observate. Nu există un model 3D configurat pentru Pisicuță și Lună în fixture-ul local.

## Jurnal

CTA-ul păstrează referința stabilă a produsului din catalog, iar serviciile folosesc identificatorii și rutele deja folosite de navigația magazinului. Tipurile istorice `workshop` și `delivery` se citesc în continuare. Editorul permite o destinație incompletă în ciornă, verifică ambele limbi și marchează referințele invalide. Serverul repetă validarea la publicare, inclusiv pentru actualizările articolelor. Rutele RO/EN sunt rezolvate separat prin maparea existentă. Un produs public epuizat temporar își menține legătura, cu formulare neutră și fără promisiune de achiziție imediată. Dacă referința nu mai e publică, blocul CTA lipsește din articolul public, iar editorul semnalează eroarea. Articolul, adresa, canonicalul și legăturile din conținut rămân disponibile. Articolele editoriale din cod cu destinații devenite invalide sunt semnalate în editor. Datele istorice rămân în JSON-ul existent.

## Verificări

- Au trecut 33 de teste de regresie GA4, surse imagini, CTA și Jurnal și 5 teste server native-social/editorial, inclusiv ciorna incompletă, produs public, epuizare, retragere și serviciu, cu D1 in-memory.
- Typecheck final și build local/production reușite. Verificarea Cloudflare `cf:deploy:dry` a confirmat bindingurile și a terminat în dry-run. Lint complet fără erori, cu avertismentul preexistent `CarrierMark.tsx`. Lint țintit după ultimele ajustări fără erori.
- Browser pe preview-ul final: articole de test bilingve în starea activă, temporar epuizat, retras și serviciu valid. CTA-urile au folosit URL-urile locale corecte și navigarea SPA, iar editorul a afișat problema pentru produsul retras. Articolele fictive și sesiunile de test au fost eliminate după verificare, iar fixture-ul produsului a fost restaurat.
- Atelier 3D pe desktop și mobil: fixture-ul comun nu conținea profiluri de atelier nici în build-ul de referință, nici în patch. Testul browser standard a rămas în așteptarea configuratorului. Într-o a doua copie strict locală am populat profilurile și compatibilitățile folosind datele de preview ale migrațiilor existente. Testul dedicat a confirmat vizualizarea 3D efectivă după apăsare (fără încărcare automată a scenei), controlul capacului, selectarea perspectivei, încărcarea și eliminarea unei fotografii și încadrarea desktop/mobil. Nu a fost inițiată nicio comandă. Fixture-ul de referință a rămas separat. După măsurători am adăugat aceleași profiluri de test în copia locală folosită de preview-ul final, astfel încât atelierul poate fi deschis și acolo.
- Suita completă `npm test -- --maxWorkers=2 --testTimeout=60000 --hookTimeout=60000 --reporter=dot` a trecut cu 1.053 de teste în 143 de fișiere. Prima rulare cu timpul implicit a fost oprită după depășirea timpului la testele D1 sub încărcarea simultană. Rularea reușită a folosit aceleași teste, cu timeout explicit și doi workeri, fără modificarea testelor vechi pentru a masca erori.
- Preview local final pe `http://127.0.0.1:8196`, cu produsul, Jurnalul bilingv și editorul. Capturile și măsurătorile se găsesc în `.local-artifacts/ga4-mobile-journal/` (artefacte locale, în afara Git).

## Fișiere

- `src/lib/google-analytics.ts`, `src/lib/google-analytics.test.ts`.
- `src/lib/product-image-source.ts`, `src/lib/product-image-source.test.ts`, `src/components/site/ProductImage.tsx`, `src/routes/produs-cutiuta-muzicala-{$slug}.tsx`, `src/routes/__root.tsx`, `src/styles-product.css`, `vite.config.ts`, `scripts/test-product-mobile-perf.mjs`.
- `src/features/journal/cta.ts`, `src/features/journal/cta.test.ts`, `src/features/journal/types.ts`, `src/features/journal/editorial-contracts.ts`, `src/features/journal/components/JournalArticlePage.tsx`, `src/features/journal/components/JournalLinks.tsx`, `src/lib/journal-editorial.functions.ts`, `src/admin/pages/JournalEditor.tsx`, `src/server/services/journal-editorial.ts`, `src/server/native-social-editorial.test.ts`.

## Limite

Proprietatea GA4 de producție nu a primit evenimente de test. Atribuirea din rapoartele GA4 și performanța pe Android real nu sunt verificate. Preview-ul este local. Publicarea în producție și interacțiunile cu conturile externe rămân în afara livrării autorizate.
