# Publicare cumulativă storefront · 24 decembrie 2026

Administratorul a aprobat explicit push, merge și deploy pentru toate rafinările acumulate și a cerut eliminarea mențiunii de indisponibilitate de la estimarea FAN Courier.

## Lot integrat

Bază `9e298f4`; toate cele șase commituri ale ramurii `codex/storefront-back-control-20261224` sunt în [PR #222](https://github.com/AvyronTech/cutiutamagica/pull/222), merge `70e9deda4c072039fecfe377c8011c6f03edf8d5`. Arborele merge-ului este identic cu `d660a7f2db57446b1e89a7150682f688fe3175f3`, artefactul testat. Componentele sunt:

- `6d64050` — controlul Înapoi integrat în upbar; [handoff](../handoff/2026-12-24-storefront-back-control.md).
- `eebc2ca` — CSS pregătit înainte de schimbarea produsului și footer compact, navigare, monedă și banner ANPC; [handoff](../handoff/2026-12-24-storefront-transition-footer.md).
- `8b61316` — viewport dinamic și centrare capitol 04; [handoff](../handoff/2026-12-24-landing-viewport-chapter04.md).
- `63304a2` — suprafața de fundal închisă la capătul scrollului; [handoff](../handoff/2026-12-24-storefront-footer-edge.md).
- `c467e81`, `d660a7f` — referințe de livrare în Atelier, curier 25 lei, SAMEDAY din politica publică (11,99 lei verificat live), FAN Courier 14,99 lei, fără mențiunea eliminată; [handoff](../handoff/2026-12-24-atelier-shipping-estimates.md). FANbox rămâne o preferință de livrare în cont, iar checkoutul stabilește metodele realmente disponibile și tariful final.

## Validări

- CI PR [51488856647](https://github.com/AvyronTech/cutiutamagica/actions/runs/51488856647) și merge [51489780897](https://github.com/AvyronTech/cutiutamagica/actions/runs/51489780897): 147 fișiere, 1.111/1.111 teste, typecheck, lint (avertismentul preexistent `CarrierMark.tsx`), control securitate, audit npm 0 vulnerabilități, build de producție și Wrangler dry-run. Local, prima rulare integrală a fost afectată de timeouturi și ENOSPC; cele două CI independente ale aceluiași arbore au trecut integral. După recuperarea spațiului, 134/134 teste relevante au trecut local. Buildul de producție este verificat; buildul local redundant a fost evitat din cauza spațiului limitat.
- Preview D1 sintetic: 54 combinații de rute/device și cont conectat, 6 scenarii de tranziție și footer, 6 scenarii de viewport/capitol 04, 27 de probe ale marginii footerului, 7 scenarii de coș și checkout (fără comenzi sau plăți), dashboard admin RO pe desktop/mobil și 4 scenarii ale estimărilor Atelier RO/EN. Capturile locale se găsesc în `.local-artifacts/release-back-20261224/`, `.local-artifacts/release-transition-20261224/`, `.local-artifacts/release-viewport-20261224/`, `.local-artifacts/release-edge-20261224/`, `.local-artifacts/magic-cart/` și `.local-artifacts/atelier-rates-20261224/`. efectul elastic nativ pe un iPhone fizic rămâne distinct de emulare.
- D1 161 validată, fără migrare; backup protejat și verificare FK fără încălcări. 42 snapshoturi anonime pregătite din artefactul de release, 759 referințe de resurse și verificare a absenței identificatorilor privați în HTML; toate 42 cheile confirmate în KV înainte de comutare. Reviziile catalog/shipping/commerce/home 32/0/5/103 au rămas identice. Buget KV rezervat 44/200 la comutare; planul Workers Free păstrat.

## Producție verificată

- Worker `dd08a8d7-7941-4881-acab-11d7740085c1` activ la 100%, deployment `d8a717e7-bbb0-4251-ae2c-3536b7eced51`, 24 decembrie 2026, 02:21:20 UTC. Verificat prin `wrangler deployments status`.
- În WebKit 390 și Chromium 1440, 12 probe RO/EN pentru homepage, Harry Potter și Atelier au răspuns HTTP 200; toate cele 3 titluri de capitol 04 sunt centrate, footerul compact, controlul Înapoi în upbar și canvasul închis. Cele patru rânduri din rezumatul Atelier sunt corecte. Proba separată de navigare reală prin click landing → produs → Înapoi a verificat 72/39 cadre mobile/desktop și nicio eroare. În proba inițială care reutiliza aceeași pagină pentru salturi directe, WebKit a raportat importuri/fetch întrerupte la trecerea între documente; reluarea cu documente independente și navigarea reală au trecut.
- `release:verify-live`: 21 redirecturi, 16 verificări sitemap, 10 verificări domeniu; 84 URL-uri canonice, 84 metadate sociale, șase oferte Merchant, 126 imagini, zero orfani, 10 pagini excluse, 22 căi inexistente/retrase, zero probleme obligatorii; acces API admin neautentificat 401. Cele două atenționări de recenzii opționale pentru Falling in Love RO/EN rămân justificate. Structura sitemapului și semnalele de indexare sunt neschimbate; raportarea providerilor externi nu a fost actualizată prin retrimitere pentru acest lot.

Fără schimbări ale stocurilor, tarifelor efective, estimărilor curierilor, comenzilor, plăților, providerilor externi sau planului Cloudflare. Documentul consemnează exact runtime-ul publicat și înlocuiește starea locală/amânată a celor cinci handoff-uri din 24 decembrie.
