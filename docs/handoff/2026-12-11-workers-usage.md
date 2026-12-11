# Consum Workers și trafic automat — 11 decembrie 2026

## Baseline verificat

- Contul Cloudflare comun are plan Workers Free: 100.000 de cereri/zi, resetate la 00:00 UTC. Pragul de 10.000 nu este limita de cereri Workers.
- Pentru 10 decembrie, 00:00–24:00 EET, panoul Worker a indicat aproximativ 3.550 invocări `cutiuta-magica-store` și 8.380 `avyrontech`. Aceste valori sunt metrice rotunjite, nu facturare.
- Cutiuța Magică a avut aproximativ 1.470 subcereri externe către Trendyol. Subcererile nu sunt invocări HTTP noi ale magazinului.
- Interogarea datasetului `cutiuta_magica_production` a agregat 1.380 de cereri GET 200 în categoria `/other`. Telemetria veche ascundea în această categorie atât `/_serverFn/<hash>`, cât și `/media/<id>`; nu este corect să fie tratată ca trafic abuziv.
- Sondele observate separat includ `/wp-login.php` și variantele sale, plus căi `.env`; acestea nu aparțin aplicației.

## Schimbări în această ramură

1. Regula WAF de zonă **„Sonde WordPress și fișiere .env”** este activă pe `cutiutamagica.eu`: blochează numai căile care conțin `/wp-login.php` sau `/.env`, respectiv calea exactă `/xmlrpc.php`. Cloudflare a estimat 24.320 cereri potrivite în ultimele 30 de zile, circa 18,9% din trafic; aceasta este o estimare istorică, nu o reducere deja măsurată. După activare, `/wp-login.php` a răspuns 403, iar `/` și `/produse` au răspuns 200. Regula este independentă de deployul Workerului.
2. Telemetria grupează separat `/media/*` și `/_serverFn/*`, fără a salva identificatorii individuali. După publicarea codului, comparați volumele noilor grupe înainte de alte reguli WAF.
3. Cronul Trendyol păstrează patru verificări de comenzi pe oră, dar programează sincronizarea generală de stoc și financiară o singură dată pe oră. O comandă nouă poate declanșa și reconcilierea imediată a stocului. Automatizarea dezactivată nu mai adaugă mesaje inutile în coadă. Nu s-a schimbat paginarea `size=1`: fiecare pagină poate implica import, D1 și verificări comerciale, iar mărirea ei cere o măsurare separată a timpului CPU.
4. Paginile editoriale anonime `/despre-cutiuta`, `/despre-noi`, `/livrare`, `/retur` și echivalentele EN existente folosesc cache privat de browser timp de 60 de secunde. Cererile cu cookie, autorizare, parametri URL, răspunsuri cu `Set-Cookie`, alte statusuri și toate rutele comerciale sau private nu intră în această politică. Nu s-a activat `cache.enabled` pentru întregul Worker: Cloudflare ar număra atunci și cererile de assets statice, care acum sunt gratuite.

## Verificare după publicarea codului

- Comparați invocările pe 24 de ore înainte/după la trafic similar și verificați erorile Worker, rata de cache și volumele `/media/*`, `/_serverFn/*`, `/other`.
- Verificați ora ultimei comenzi și ultimului import Trendyol, stocurile reconciliate, intrările financiare și coada de mesaje nereușite.
- Verificați o vizită RO/EN la paginile editoriale și absența cacheului pe cont, coș, checkout, admin și API.
- Regula WAF se poate dezactiva din **Security → Security rules** dacă apare un fals pozitiv. Codul se poate reveni prin revertul commitului acestei ramuri; nu există migrație D1.

## Stare de livrare

Regula WAF este activă și verificată live. Schimbările din cod sunt locale în ramura `codex/workers-usage-20261211`; nu sunt publicate în producție. Nu s-au schimbat DNS, conturi Cloudflare sau planuri cu plată.

## Reconciliere pentru lansarea comună

Lotul `codex/final-release-20261211` include varianta mai recentă din worktree-ul `cutiuta-queue-guard-20261211`. Aceasta înlocuiește programarea simplă descrisă mai sus: revendicare atomică a intervalelor de cron/consum, checkpointuri D1 pentru comenzi și financiar, fără autoînmulțirea mesajelor, reluare la intervalul următor pentru erori ale furnizorului, stoc paginat în loturi de maximum 20 SKU/oră și fără creșteri automate. Mecanismele de telemetrie/cache privat și regula WAF sunt păstrate.

Migrarea neaplicată `0113_trendyol_sync_slots.sql` din worktree-ul sursă este integrată ca **0114_trendyol_sync_slots.sql**, pentru a păstra separat 0113 pentru detaliile produselor. Nu se modifică nicio migrare deja aplicată. Testele folosesc toate migrațiile în ordine. Codul original din celelalte worktree-uri nu este șters sau rescris.
