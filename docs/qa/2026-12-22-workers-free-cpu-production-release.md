# Publicare Workers Free · 22 decembrie 2026

[PR #215](https://github.com/AvyronTech/cutiutamagica/pull/215), merge `c61496026168ea48d7c3cef4bc405cda16f90fdd`, tree `7f061333ec0c12351d9613373a91e84e861afa65`. Worker `7f044220-8f50-4866-bdad-685fe2ca7fa3` servește 100% din trafic din 22 decembrie 2026, aproximativ 16:48 UTC. D1 schema 160. Planul Free păstrat conform deciziei administratorului.

## Verificări și lansare

- CI PR [51112819687](https://github.com/AvyronTech/cutiutamagica/actions/runs/51112819687) și CI ramură [51113601836](https://github.com/AvyronTech/cutiutamagica/actions/runs/51113601836) au trecut. Suita finală: 1.102 teste, 146 fișiere, typecheck, lint (un avertisment preexistent), control securitate, build și dry-run. Incompatibilitatea secundară din prima revizie a fost corectată înainte de merge.
- [Raportul tehnic](2026-12-22-workers-free-cpu-optimization.md) documentează 84 de pagini canonice cu semnale SEO identice, 63 de rute API cu status și tip de conținut identice, 22 verificări desktop/mobil și testul stoc/preț 1 → 0 → 1 și 119 → 117 → 119 RON pe date izolate. Sitemapul și XML Merchant au rămas identice în comparația locală. Rutele private păstrează `noindex, nofollow` și `no-store`.
- Backup privat înainte de migrare. Repetiția migrației pe copie a păstrat 16 comenzi, 19 linii, 11 poziții de inventar, 6 conturi, 8 intrări de stele, 12 recenzii și 12 materiale, zero încălcări FK. Schema 160 a fost aplicată și verificată în producție; cele 24 de unități de materiale au rămas prezente.
- Versiunea Worker a fost încărcată fără trafic. Înainte de comutare au fost încălzite și verificate 43/43 snapshoturi HTML/XML publice, cu canonicele, resursele și revizia comercială exactă. Numai datele anonime publice au fost încărcate în cache-ul KV. Bugetul inițial a rezervat 43 de scrieri din plafonul intern zilnic de 200; TTL șase ore. Revizia D1 a fost reverificată înaintea activării.

## Producție

30 de probe HTTP cu user-agent de browser au returnat 200, inclusiv homepage RO/EN, catalog RO/EN, produse, Melodii, Jurnal, Corporate, ghiduri, livrare, documente sitemap, Merchant XML, sănătate API, autentificare, cont și coș. Din primele 20, 14 au folosit snapshoturile `SHARED`. Sitemapul live conține 84 URL-uri canonice, XML Google Merchant șase oferte, health confirmă schema 160. Autentificarea, contul și coșul au păstrat semnalele de neindexare. O cerere separată cu user-agent implicit Python a primit 403; acest răspuns nu este 1102 și nu a fost inclus în probele browser. Nu a fost modificată configurația WAF în acest lot.

Telemetria Workerului exact activ a înregistrat 28 invocări de test, toate `ok`, HTTP 200. La reîncărcare, homepage RO/EN, catalog și cele două versiuni Pisicuță și Lună au raportat câte 2 ms CPU, sitemapul 1 ms. Prima rundă pe snapshoturile comune a măsurat 2–9 ms CPU. Rutele fără snapshot și cele private au raportat și valori de 26–93 ms, cu răspuns 200 în aceste probe. Nu se presupune că toleranța observată se va repeta. O randare rece, o nouă revizie sau un flux privat poate încă depăși limita documentată de 10 ms a planului Free și poate produce 1102/503. Monitorizați distinct `exceededCpu` și rata erorilor după expirarea cache-ului, actualizări de catalog și trafic normal.

Nicio comandă sau plată reală de test. Nicio activare cu cost, schimbare DNS, modificare a feedului sau retrimitere a sitemapului către furnizori pentru această optimizare. Semnalele SEO au fost comparate local și documentele de descoperire verificate live; acest rezultat nu reprezintă un nou crawl Google.

[Limite Workers](https://developers.cloudflare.com/workers/platform/limits/) · [Limite KV](https://developers.cloudflare.com/kv/platform/limits/)
