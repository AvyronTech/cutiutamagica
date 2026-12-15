# Verificare și publicare Cutiuța Magică · 15 decembrie 2026

## Reconciliere

- Baza Git `85ca805`, ultima publicare de cod `0d68f7e`, deploy Cloudflare la 01:29 EET, Worker `c3f5699b-8f65-4818-b472-a67c7d97026e`, D1 121. PR #169 conține dovada publicării precedente și nu schimbă codul runtime.
- Seria locală `07e83a8..c60af84` include și primul commit `07e83a8`. Cele 13 commituri sunt descendenți direcți ai bazei canonice. Au fost verificate ramurile, worktree-urile și PR-urile. Nu exista un PR deschis la inventariere. Sursa release-ului este `codex/cutiuta-cloudflare-final`, indicată în AGENTS. Checkoutul istoric și materialele de marketing din lucru rămân separate.
- Lotul acoperă landing și carusele, catalog și produs, prețul de 95 lei pentru Halloween, galeria Harry Potter, scenele Despre și Personalizează, coș și checkout, returul în trei pași, ghiduri, pagini juridice și biblioteca Melodii fundal. Configuratorul păstrează starea „În curând”. Textele juridice care necesită o aprobare nouă rămân ciornă.

## Fluxuri și măsurare

| Zonă | Unde se verifică |
| --- | --- |
| Vânzări, refuzuri, rambursări și reconciliere | Prezentare generală, Comenzi, Retururi, Livrare și Facturare; verificare server și probe cu furnizori simulați în mediul local |
| Distribuire, audiții, donație de cadou, extraopțiuni și vot | Evenimentele existente GA4 cu acord; evenimentele proprii pentru vizualizări, audiții, galerie, coș, checkout și comenzi. Sumele comerciale și statisticile reale ale comenzilor provin din backend. |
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
