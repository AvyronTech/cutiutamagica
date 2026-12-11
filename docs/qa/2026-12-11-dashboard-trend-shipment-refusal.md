# 11 decembrie 2026 — grafic dashboard și refuz la primire

## Starea livrării

Corecția comenzii `CM-20261204-F1987C60`, de 144,92 RON, a fost aplicată și verificată în D1 producție și în pagina live Comenzi din Opera. Comanda apare „Anulată”. Aceasta este o reconciliere operațională după refuzul destinatarului, nu o anulare trimisă curierului sau o operațiune fiscală.

Sursa verificată: istoricul SmartShip/Cargus conține „Expediere refuzata” la 9 decembrie 2026, 14:39:13, deși statusul general SmartShip a rămas „În livrare”. O notificare generică ulterioară de avizare nu dovedește o livrare reușită și nu anulează refuzul.

- Comanda: `pending/unfulfilled` → `cancelled/shipped`, versiune 1 → 2. Ultima parte păstrează faptul că produsul a fost expediat; nu declară returul fizic primit.
- Expedierea: `in_transit` → `exception`.
- Etichete interne: `delivery_refused`, `customer_email_suppressed`, `review_email_declined`.
- Rezervarea existentă, încă activă deși coletul fusese colectat, a fost consumată. Nu s-a readăugat produsul în stoc. Recepția și verificarea unui retur fizic rămân operațiuni separate.
- Eveniment de comandă și audit cu stare înainte/după și motiv, fără date de contact în documentație.
- Nicio trimitere e-mail, nicio apelare a API-ului de plată/facturare și nicio modificare a adresei, produsului, curierului sau totalului. `paid_bani=0`, `refunded_bani=0`, `payment_status=unpaid`, total 14492 bani păstrate.
- Cele două evenimente outbox preexistente erau deja completed și au rămas completed. Nu s-a recreat o confirmare sau o invitație la recenzie. Nu s-au modificat setările globale de e-mail pentru ceilalți clienți.

Fișierele temporare cu citirile SQL și corecția punctuală sunt în `/tmp/cm-refused-*`, nu în Git. Nu se reexecută reparația pentru alte comenzi. Nu este necesară migrare sau publicare pentru corecția de date deja verificată.

## Corecția permanentă a sincronizării — cod local

Parserul SmartShip recunoaște explicit descrierile de refuz, inclusiv cu diacritice. Prioritatea unui rezultat final delivered/returned este păstrată. Un mesaj negativ precum „nu a refuzat” nu declanșează refuzul. Statusurile finale nu sunt degradate de un răspuns în tranzit întârziat.

`refreshSmartShipTracking` reconciliază expedierea și comanda într-un batch D1, cu gardă pe versiunea comenzii și starea/timestampul expedierii. Conflictele expedierii sunt raportate, nu prezentate ca succes. Evenimentele de tracking rămân deduplicate. Sunt salvate evenimentele modificărilor comenzii. O sincronizare repetată fără schimbare nu crește versiunea comenzii și nu dublează evenimentul de tranziție.

- În tranzit: `processing/shipped` dacă nu există deja o stare finală.
- Livrat: `completed/delivered` numai după livrarea tuturor coletelor relevante.
- Returnat: `returned` numai după confirmarea transportatorului pentru toate coletele relevante; fără restocare automată.
- Refuz: la expedierea unică, comanda este închisă ca anulată, cu fulfillment shipped și motivul explicit. Un singur colet refuzat dintr-o comandă cu mai multe colete nu anulează întreaga comandă.
- O comandă anulată nu este redeschisă automat. Refuzurile continuă să fie urmărite până la confirmarea rezultatului fizic al coletului.
- Snapshotul pentru toate cele trei e-mailuri ale comenzii exclude etichetele de suspendare/refuz, suplimentar condiției existente de anulare. Joburile customer aflate în așteptare sunt închise cu motivul `ORDER_EMAIL_SUPPRESSED` la reconcilierea refuzului. Refreshul administrativ nu trimite și nu retrimite e-mailuri.

În Comenzi apare și motivul „Refuzată la primire”, iar detaliile diferențiază refuzul de returul fizic confirmat. După actualizarea trackingului, dialogul primește statusul și versiunea actuală a comenzii. Se invalidează cacheurile dashboard/comenzi/livrare și noul grafic, nu doar badge-ul curierului.

## Graficul din prezentarea generală — cod local

`DashboardOrderTrend` apare imediat sub primul card. Folosește o singură interogare D1 agregată și limitată la perioada selectată, prin infrastructura existentă analytics. Nu descarcă o listă de clienți sau comenzi individuale și nu interoghează furnizori externi.

- Intervale 7 / 30 / 90 zile.
- Sursă: toate, magazin online, marketplace-uri.
- Indicator: comenzi neanulate sau valoare netă a comenzilor; monede separate și selector când sunt mai multe.
- Indicatori mici: comenzi neanulate, livrate, anulate/refuzate.
- Fără checkouturi card neconfirmate sau drafturi în vânzări. Valoarea include livrarea și scade rambursările; nu este etichetată drept profit sau încasare.
- Zilele fără comenzi sunt completate cu zero. Lipsa datelor/eroarea nu este prezentată ca un total real zero.
- Perioada și zilele folosesc UTC, conform rapoartelor existente, afișat explicit. Starea livrării este cea curentă pentru comenzile plasate în interval.
- SVG ușor, animație de trasare 650ms, fără buclă continuă și fără biblioteci noi. Respectă reduced-motion. Valorile zilnice au etichete și focus prin tastatură.
- Componentă încărcată la cerere numai în dashboard. Query staleTime 60s, fără polling și fără refetch la focus; respectă activitatea workspace-ului.
- Autentificare existentă și permisiunea `dashboard.read`; intervalul și criteriul sunt validate pe server. Nu sunt cacheuri publice sau date private în PWA.

## QA

- Suită completă: 96 fișiere, 593 teste trecute. Sunt acoperite parserul de refuz, confirmarea finală, idempotența, blocarea e-mailurilor, urmărirea returului, comenzile cu mai multe colete, intervalele, sursele, monedele și checkouturile card provizorii.
- La ultima consolidare au trecut din nou cele 29 de teste țintite pentru serviciul modificat, typecheck, lint și dry-run de producție. Buildul obișnuit a trecut. Dry-run nu publică.
- Browser pe date locale de test, Chromium 1440px / 390px și WebKit 390px: poziție sub primul card, filtre funcționale, curbă SVG, fără overflow și zero erori JS. Înălțime grafic desktop 254px față de 278px pentru „Necesită atenție”; mobil Chromium 348px / 579px și WebKit 334px / 579px.
- Sesiunea QA a fost creată doar în D1 local, cu token temporar, fără reutilizarea unei sesiuni de producție. Sesiunea și utilizatorul de test au fost șterse după verificare. Nu s-au trimis mesaje ori comenzi reale în browserul de test. Două comenzi artificiale, identificabile `dashboard-qa-*`, există numai în baza locală de previzualizare.
- Capturi: `.local-artifacts/dashboard-overview/{desktop,mobile,webkit}.png`; rezultate JSON alături. Capturile nu prezintă date de client reale.
- Verificare suplimentară la build: eliminate 64 reguli CSS fără selector, rămase din curățarea vechilor controale flotante. Nu erau reguli aplicabile; sunt eliminate avertismentele „Invalid empty selector”. Această curățare nu modifică selectori valizi.

Capturi păstrate în repository: [desktop](2026-12-11-dashboard-overview-desktop.png) și [mobil](2026-12-11-dashboard-overview-mobile.png). În verificarea finală a compilării au trecut și badge-ul de refuz din lista Comenzi, explicația din dialog și lipsa overflowului pe desktop/mobil/WebKit.

## Integrare și publicare

Ramură `codex/dashboard-order-status-20261211`, peste loturile locale anterioare `de5a91c` și `0990c76`; baza remote verificată `af94472`. Fără migrare, dependență nouă sau serviciu plătit. Worktree-ul inițial cu marketing și ramura separată de optimizare Workers sunt păstrate.

Corecția punctuală de date este live. Graficul, eticheta vizuală și mecanismul permanent de sincronizare sunt locale, pentru publicarea comună cerută de administrator. Nu s-au făcut push, PR, merge sau deploy în această rundă.

La release: reconciliază și `codex/workers-usage-20261211` (`1cfe84e`, `908b4b9`), verifică commitul exact, apoi dashboard/comenzi pe desktop și mobil. Nu retransmite confirmarea acestei comenzi pentru a testa fluxul. Nu emite un AWB nou și nu declara fizic primit un colet doar pe baza unui refuz.

Rollbackul codului revine la commitul anterior, fără migrare. Corecția de date se păstrează; un rollback de frontend nu justifică redeschiderea comenzii sau restocarea produsului. Dacă transportatorul confirmă ulterior o livrare reușită, este necesară reconciliere administrativă explicită a comenzii închise, fără redeschidere automată.
