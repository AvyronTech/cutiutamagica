# Verificare și publicare Cutiuța Magică · 15 decembrie 2026

## Reconciliere

- Baza Git `85ca805`, ultima publicare de cod `0d68f7e`, deploy Cloudflare la 01:29 EET, Worker `c3f5699b-8f65-4818-b472-a67c7d97026e`, D1 121. PR #169 conține dovada publicării precedente și nu schimbă codul runtime.
- Seria locală `07e83a8..c60af84` include și primul commit `07e83a8`. Cele 13 commituri sunt descendenți direcți ai bazei canonice. Au fost verificate ramurile, worktree-urile și PR-urile. Nu exista un PR deschis la inventariere. Sursa release-ului este `codex/cutiuta-cloudflare-final`, indicată în AGENTS. Checkoutul istoric și materialele de marketing din lucru rămân separate.
- Lotul acoperă landing și carusele, catalog și produs, prețul de 95 lei pentru Halloween, galeria Harry Potter, scenele Despre și Personalizează, coș și checkout, returul în trei pași, ghiduri, pagini juridice și biblioteca Melodii fundal. Configuratorul păstrează starea „În curând”. Textele juridice care necesită o aprobare nouă rămân ciornă.

## Fluxuri și măsurare

| Zonă | Unde se verifică |
| --- | --- |
| Vânzări, refuzuri, rambursări și reconciliere | Prezentare generală, Comenzi, Retururi, Livrare și Facturare; verificare server și probe cu furnizori simulați în mediul local |
| Distribuire, audiții, mod cadou, extraopțiuni și vot | Evenimentele existente GA4 cu acord. Magazinul urmărește vizualizările, audițiile, galeria, coșul, checkoutul și comenzile. Sumele și statisticile reale ale comenzilor provin din backend. |
| Coșuri abandonate și comunicări | E-mail și rapoarte → Magic Cart Intelligence; pornirea campaniei se validează separat prin acord și configurarea furnizorului. |
| Sincronizări și conectori | Prezentare generală → Sincronizări cu probleme, Integrări, Securitate și acces, plus jurnalul Workerului. Melodii fundal are secțiune dedicată și jurnal de încărcare, activare și dezactivare. Pentru piesa indicată în brief lipsește fișierul audio autorizat pentru magazin. |
| Indexare și surse de trafic | SEO și indexare → sitemap și rapoarte; Statistici și trafic → Surse și conexiuni. GA4 și Search Console au surse și întârzieri distincte. Starea din Bing sau Google se confirmă în raportul fiecărui furnizor. |

## Porți de publicare și verificarea ulterioară

1. Verifică sursa și artefactul după CI. Workflow-ul existent rulează acum și dry run Wrangler, inclusiv buildul și controlul bindingurilor. Publicarea rămâne explicită.
2. Înregistrează ultima versiune Worker și punctul de restaurare D1. Testează incremental migrările 122–125 pe date locale. Migrarea 122 actualizează prețul și numele de produs folosind valori anterioare verificabile. 123 adaugă ridicarea opțională pentru retur, 124 biblioteca audio, 125 galeria.
3. Aplică 122–124 cu Workerul vechi încă activ. Publică artefactul validat păstrând bindingurile și variabilele existente. Aplică 125 după ce noile fișiere sunt servite, ca aplicația veche să nu afișeze linkuri către fotografii încă indisponibile. Verifică starea D1 și integritatea referințelor.
4. Rulează `CM_RELEASE_SCHEMA=125 npm run release:verify-live`. Comanda verifică health și schema, redirecturile, GET/HEAD ale sitemapului cu agenți Google/Bing/audit, protejarea rutei admin, erorile tematice și inventarul SEO. Verifică separat prețul, galeria și fluxul de coș din browser. După răspunsul corect din aplicație și sitemap, notifică doar URL-urile canonice schimbate.
5. Pentru regresie runtime, identifică și restaurează Workerul anterior. O revenire de Worker lasă schema și datele ulterioare disponibile. Un rollback D1 complet poate pierde comenzi intervenite și necesită evaluare separată. Pentru o problemă izolată la preț sau galerie, folosește o corecție înainte cu păstrarea istoricului.

Baseline SEO live: 53 de URL-uri canonice, 75 imagini, zero probleme obligatorii și zero pagini orfane. Recenziile absente din datele structurate rămân avertismente opționale. Baseline Chrome DevTools la acces desktop, fără limitare: LCP 771 ms, CLS 0,03, fără date de teren.

## Dovezi din producție și corecții după lansare

- [PR #170](https://github.com/AvyronTech/cutiutamagica/pull/170), commit `38f243e`, Worker `f397b03d-484c-40b3-be08-c4f654623ba8`, 15 decembrie, 04:55:38 EET. [CI](https://github.com/AvyronTech/cutiutamagica/actions/runs/49450015433) a trecut 797 de teste, auditul de dependențe și dry run. Două inițializări D1 din rularea locală au depășit limita hookurilor pe mașina încărcată. Ambele au trecut izolat, iar CI a trecut integral cu setările standard.
- Migrările 122–125 sunt aplicate. Verificarea referințelor D1 a returnat zero nereguli. Magazinul a servit cele nouă derivate ale galeriei înainte de migrarea care le publică în catalog. Fotografia principală a rămas prima, Halloween este 95 lei.
- Comanda de verificare live a trecut cu schema 125, 21 de redirecturi, 12 verificări ale sitemapului și acces anonim la datele atelierului respins cu 401. După actualizarea cacheului, 53 de URL-uri și 78 de imagini au trecut auditul, cu zero probleme obligatorii și zero orfani. IndexNow a acceptat 17 URL-uri actualizate cu HTTP 200. Fișierul de verificare Bing răspunde 200.
- [PageSpeed pagina principală](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu/wdhiw4kaccfv0ni9c7elnq?form_factor=mobile) a măsurat 97 pe mobil și 100 pe desktop, LCP 2,1 s și 0,5 s. [Ruta EN](https://pagespeed.web.dev/analysis/https-cutiutamagica-eu-en/urjyq8vumn7m1nzyrgfw5n?form_factor=mobile) a măsurat 99/100. Sunt rezultate de laborator și nu confirmă date de teren. Secțiunile Despre și Atelier au fost verificate în Chromium și WebKit, iar pagina 3D păstrează activarea la cerere și alternativa foto.
- Sesiunea Bing a afișat „User is unauthorized to access the site”. Ultima inspecție GSC consemnată anterior avea 42/53 de URL-uri indexate. Starea actuală a rapoartelor private și a sincronizării Lovable necesită acces la sesiunile respective. Primirea IndexNow nu confirmă indexarea. Checkoutul public a afișat Stripe ca opțiune online; NETOPIA nu a fost oferită în configurația verificată. N-a fost plasată o comandă reală.
- Verificarea WebKit a evidențiat o apăsare posibilă a butonului de coș înainte de inițializarea clientului. Butonul și selectarea cantității așteaptă acum starea existentă a coșului. În configurator, alegerea inițială se rezolvă la sosirea catalogului, astfel încât linkul Halloween păstrează melodia și corpul Bej. Alegerea explicită a utilizatorului rămâne prioritară.
