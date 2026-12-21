# Vot Magic · capitolul 05

Lot implementat inițial pe `codex/upcoming-collection-20261221`, după commitul `db66166` al capitolului 04. Cele trei propuneri sunt Zodia Leu, Pirații Caraibilor (modelul cu portret pe capac) și La mulți ani. Sunt propuneri editoriale, fără fișe comerciale sau URL-uri individuale. RO și EN folosesc denumiri localizate. Caruselul rămâne compact, cu imagini AVIF/WebP de 480 px și swipe verificat. Două fotografii au fost generate din referințe, iar cea a piraților a fost curățată pornind de la fotografia furnizată. Fișierele finale se află în `public/produse/vot/`.

## Date și acces

Migrarea aditivă `0151_magic_vote_next_collection.sql` actualizează cele trei sloturi originale numai dacă sunt ciornele inițiale fără voturi, păstrând istoricul. Citirea publică înaintea lucrului a confirmat cele trei ciorne și zero voturi. Sloturile au fost reverificate înainte de aplicare, iar schema 151 a fost confirmată în producție. Refolosim `magic_vote_candidates` și `magic_vote_ballots`, cookie-ul semnat HttpOnly, limitarea pe conexiune, auditul administrativ și retenția de 90 de zile. Un vizitator poate vota o singură propunere și poate retrage numai votul propriu, cu verificare de origine și deduplicare atomică între propuneri. Nu se persistă voturi de test în producție.

Secțiunea privată `/admin/magic-vote` folosește `catalog.read`/`catalog.write` și apare în meniul Comerț. Afișează totalul, cota fiecărui model, liderul/egalitatea, ultimele 7 și 30 de zile și ultimul vot. Configurarea reutilizează editorul existent, iar titlul și fotografia sunt protejate după vot. Pagina publică și API-ul reutilizează aceleași date D1. Politica de confidențialitate descrie retragerea votului.

Componente principale: `src/components/site/MagicVote.tsx`, `src/styles/gift-vote.css`, `src/server/api/magic-vote.ts`, `src/lib/magic-vote.functions.ts`, `src/admin/pages/MagicVotePanel.tsx`, `src/routes/_authenticated/admin/magic-vote.tsx`, `src/lib/admin-access-policy.ts`. Testele de vot, migrare, retragere și deduplicare sunt în `src/server/checkout.test.ts`.

Capturi locale în `.local-artifacts/magic-vote/`: `desktop-ro.png`, `mobile-ro-collection.jpg`, `mobile-en-2.png`, `admin-desktop.png`, `admin-mobile.png`. Browser QA Chromium desktop și mobil, WebKit la 390 px, HTML inițial RO/EN, persistență după reload, vot/reset, limitarea voturilor multiple, statistici D1 și acces autenticat admin. Voturile de probă din copia D1 locală au fost retrase; totalurile sunt zero. Aceste probe preced publicarea; confirmarea publicării este consemnată mai jos.

Verificări: typecheck, lint (avertismentul existent din `CarrierMark.tsx`), build, `cf:deploy:dry` și `security:check` (0 constatări) trecute. Suita completă a rulat 1.043 de teste: 1.038 trecute și cinci timeout-uri de 5 secunde în timpul compilării paralele. Reluarea celor trei fișiere afectate cu un singur worker și timeout de 20 secunde a trecut 18/18 teste, inclusiv cele cinci timeout-uri; testele specifice votării 17/17 trecute. Migrarea aplicată pe copia locală a confirmat schema 151 și zero încălcări FK.

## Publicare confirmată

PR [#206](https://github.com/AvyronTech/cutiutamagica/pull/206), Worker `4c6347ff-adc2-4f3a-948d-109dc711a22f` la 100%, D1 151. Toate cele 1043 de teste au trecut ulterior într-o singură rulare completă, alături de CI PR. API public: trei propuneri active; API privat 401 fără autentificare. Vezi [raportul de release, PageSpeed și capturi web/mobil](../qa/2026-12-21-landing-vote-performance-release.md).
