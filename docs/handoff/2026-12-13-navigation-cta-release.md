# Navigare, CTA-uri și verificarea publicării · 13 decembrie 2026

**Actualizare:** asocierea CTA-urilor Calendar/Magic Rewards este înlocuită de [corecția curentă](2026-12-13-benefits-header-glass.md): Calendar → creare cont, Rewards → Magic Star. Restul auditului istoric rămâne aplicabil.

Ramură `codex/navigation-cta-release-20261213`, bază remote `3a2e947` (PR #139 publicat). Produsul rămâne independent de AVYRON. Nu există migrații, tabele, servicii sau costuri noi.

## Cerințele implementate

- Calendarul cadourilor din landing: „Către Magic Star” → pagina publică existentă `/magic-rewards`, fără trimitere la crearea contului. Programul își păstrează numele și funcțiile existente.
- Invitația de subsol care folosea „Găsește un cadou pe gustul său”: „Vezi toate cutiuțele” → `/produse`, cu catalogul EN prin infrastructura de localizare existentă. Celelalte invitații specifice paginii rămân păstrate.
- Meniul utilizatorului: „Ghid cadou” imediat sub „Retur” → `/ghid-cadouri-personalizate`. Este mutată în navigare o destinație existentă, fără pagină duplicată. Etichetele CTA/menu sunt disponibile în EN; Magic Rewards și ghidul rămân la rutele publice RO, conform limitei existente de traducere.

Fișiere de aplicație: `GiftCalendarSpotlight.tsx`, `Footer.tsx`, `Header.tsx`, `src/i18n/en.json`. Nu se modifică scenele, încărcarea, politica butoanelor plutitoare, prețuri/stocuri, comenzi sau sesiuni.

## Reconcilierea repository-ului

Inventarul inițial a verificat **296 referințe Git și 22 worktree-uri**; nu exista niciun PR deschis. Cele 20 de nume de referințe neintegrate reprezintă 13 ramuri locale istorice și șapte copii remote, nu 20 loturi recente de publicat. Commiturile lor sunt datate 4 octombrie–14 noiembrie. Inventarul complet, cu statusurile nemodificate ale worktree-urilor, este în `.local-artifacts/navigation-release-20261213/git-inventory.json`.

Nu se face merge automat al acestor ramuri. Loturile recente de storefront, producție, SEO, Workers, dashboard, profiluri de produs și controale plutitoare sunt deja în referință; starea este confirmată prin ancestry și rapoartele/receipturile PR-urilor #128–#139. Ramurile istorice se împart astfel:

| Lot istoric                                   | Tratament în această publicare                                                                                                                        |
| --------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hero/recompense din octombrie                 | Compozițiile au fost dezvoltate ulterior; CSS-ul vechi nu înlocuiește poziționarea actuală.                                                           |
| Sitemap/SEO și audit storefront               | Funcțiile există în implementarea curentă și au verificări recente; nu se reintroduc versiunile vechi ale componentelor, consentului sau sitemapului. |
| Securitate, sesiuni, backup și AI Studio      | Modulele și migrările sunt deja în versiunea curentă; sunt păstrate regulile actuale, inclusiv restaurarea autorizată a conturilor.                   |
| Metricool, social manager și carusele sociale | Implementările actuale și drafturile editoriale se păstrează; nu se dublează trackerul sau automatizările sociale și nu se execută publicări sociale. |
| Documente vechi Oblio/SmartShip/social        | Sunt instantanee istorice; nu suprascriu stările și documentația curentă.                                                                             |
| Alerte marketplace                            | Migrarea/notificările există în versiunea integrată; nu se aplică o a doua migrare 0097.                                                              |

Șapte alte worktree-uri conțin modificări necomise distincte, păstrate integral. Ele includ marketing/outreach, un refactor de autentificare, retragerea drafturilor sociale și prototipuri de furnizori. Nu sunt introduse în producție în acest lot și nu sunt declarate finalizate doar pentru că fișierele există. Unele folosesc numere de migrare care sunt deja ocupate în schema actuală; necesită reconciliere și validare proprie înaintea oricărei publicări. Nu se șterg sau se resetează aceste ciorne.

Excepție verificată concret: copia veche de queue-guard are `trendyol.ts`, `commerce-consumer.ts`, `trendyol-stock.ts` și `trendyol-sync.ts` identice byte-for-byte cu versiunea actuală. Apelul `enqueueTrendyolPolls(env, controller.scheduledTime)` este deja prezent. Migrarea veche 0113 este aceeași structură cu actuala 0114, diferind numai marcajul versiunii 113/114; nu este o migrare lipsă și nu se reaplică sub vechiul nume.

## QA și publicare

Se rulează typecheck, suita completă, lint, build și build production/deploy dry-run. Verificarea browser acoperă navigarea efectivă a celor trei CTA-uri RO/EN, ordinea meniului, destinațiile fără autentificare forțată, viewporturi înguste/scunde și WebKit, plus coș/checkout/autentificare și protecția endpointurilor private. Nu se trimit comenzi, plăți sau mesaje reale.

Probe/capturi în `.local-artifacts/navigation-release-20261213/`; rezultatele finale, commitul sursă, merge-ul și Workerul sunt identificate în receipt-ul PR-ului. Înainte de deploy se verifică din nou referința remote și egalitatea arborilor; după deploy, health/schema, rutele și hashurile resurselor publice. Rollback: republicarea Workerului anterior verificat `f31987b1-a90b-490c-944c-ebfb9579e3c4`, fără restaurarea bazei de date.

Această publicare nu certifică rezolvarea unor examinări externe Google ori activarea unui furnizor. Stările externe se verifică separat; nu sunt deduse dintr-un build sau dintr-un deploy.
