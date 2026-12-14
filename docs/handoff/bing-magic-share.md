# Bing Webmaster Tools și Magic Share

Bază Cloudflare: `d44c5b1`. Ramură dedicată `codex/bing-magic-share`. Nu include PR #162 (recuperare coșuri / texte juridice încă neaprobate), nu modifică stocuri, prețuri, plăți sau migrații. Nu înlocuiește modificările din alte worktree-uri.

## Bing și IndexNow

Fișierul furnizat de administrator este copiat exact în `public/BingSiteAuth.xml`; identificatorul este o dovadă publică de proprietate, nu o parolă. Se servește la rădăcină, HTTP 200 / XML, cache o oră și noindex; nu intră în sitemap. Înaintea acestei publicări URL-ul răspundea 404. Contul Bing existent este Cutiuța Magică / `cutiutamagicaofficial@gmail.com`, iar proprietatea era deja adăugată, neverificată. Nu este necesar un cont duplicat sau acces nou la GSC. Profilul regional/profesional folosește România și identitatea reală DIGITAL ECOTECH SOLUTIONS S.R.L., Retail (E-Commerce and Offline), fără adresă publicată.

IndexNow era deja implementat: `public/indexnow-ownership.txt`, scriptul `scripts/notify-indexnow.mjs` și comanda `npm run seo:indexnow`. Dovada era deja publicată HTTP 200. Nu se generează o altă cheie, serviciu, cont, cron sau infrastructură. Protocolul permite numele existent folosind `keyLocation`; nu trebuie redenumit. Comanda verifică inventarul canonic public, HTTP 200, canonical exact și absența noindex înainte de POST. După publicare se notifică o singură dată paginile produselor modificate, în RO/EN. HTTP 200 confirmă primirea, 202 confirmă primirea cu validarea cheii în curs; niciunul nu garantează indexare sau poziție.

Publicarea fișierului trebuie urmată de Verify în Bing, trimiterea sitemapului index `https://cutiutamagica.eu/sitemap.xml`, verificarea rapoartelor și a controlului automat de crawl. Nu se forțează crawl maxim, nu se blochează Bingbot și nu se adaugă proprietăți http/www redundante. Nu se șterg URL-uri legitime și nu se fabrică recenzii/statistici pentru avertismente.

## Distribuire și compatibilitate

`ProductShare` existent este extins, nu înlocuit. Magic Share este un singur buton către meniul nativ oferit de sistem: iOS/Android și desktopuri compatibile. API-ul este apelat imediat din gestul utilizatorului, înainte de orice cerere de Rewards. Nu există aplicație mobilă separată, SDK ori imagini descărcate pentru share. Butonul apare doar când payloadul este acceptat; browserul fără suport păstrează canalele directe și copierea linkului. Interfața păstrează stilul produsului și oferă un rând întreg butonului principal.

URL-urile RO/EN rămân canonice, fără UTM, adrese private sau tokenuri. Mesajul și subiectul e-mailului urmează limba paginii. Anularea nu este raportată ca succes și nu acordă stele; o eroare păstrează fallbackul manual. Rezolvarea Web Share este o predare către sistem, nu dovada că o rețea socială a publicat conținutul. Regulile existente Magic Rewards și limitele lor sunt păstrate, inclusiv comportamentul Facebook existent; nu se acordă beneficii pentru simpla deschidere a panoului sau copierea linkului.

`Permissions-Policy` permite explicit `web-share=(self)`, fără acces la cameră, microfon ori geolocație. Aceasta explicitează politica implicită same-origin, fără iframe-uri externe autorizate.

## Tracking relevant, cu acord

Transportul GA4 existent și alegerea de cookie-uri sunt reutilizate. Nu se introduce alt tracker sau alt ID. Evenimentele comerciale deja prezente (view_item, add_to_cart, begin_checkout, purchase, audio_play) nu se dublează.

Evenimente noi: `share_panel_open`, `share_intent`, `share` (predare nativă), `share_cancel`, `share_error`, `copy_link`. Parametri fixați: method, content_type=product, item_id. Canalele directe sunt intenții, nu publicări confirmate.

Navigarea comercială către pagini publice folosește `navigation_click` (destination fără query/hash, placement cu valori finite). Contactele folosesc `contact_click` (phone/email/whatsapp, placement). Linkurile deja instrumentate din panoul de share sunt excluse din listenerul general, prevenind dublarea. Nu se colectează textul butoanelor, câmpuri de formular, destinatarul mesajului, numere de telefon, e-mailuri, parametri URL sau conținutul mesajelor. Fără acord pentru analiză nu pleacă evenimente. Datele administrative și conturile private rămân excluse.

## Verificare și revenire

726 teste / 106 fișiere au trecut, inclusiv activare tranzitorie, suport absent, payload refuzat, anulare, RO/EN, respectarea acordului și eliminarea datelor private din tracking. Typecheck, lint, build production, cf:types:check, cf:deploy:dry și verificarea sursei de securitate sunt obligatorii înainte de publicare. Capturi și rezultate locale în `.local-artifacts/bing-magic-share`, ignorate Git.

Probele automate de browser folosesc Chromium/WebKit, desktop/320/390 px și payloaduri native controlate. Acestea nu dovedesc livrarea reală prin AirDrop/Quick Share sau o postare în aplicații sociale. Nu se trimit mesaje reale în QA. Codul pentru browser fără suport și anulare rămâne funcțional independent de Analytics/Rewards.

Rollback: revenire la buildul anterior, fără migrații DB. Dacă este retrasă interfața, păstrează fișierele publice Bing/IndexNow în releaseurile următoare pentru continuitatea verificării. Cazul unei probleme de provider nu impune oprirea coșului sau a plăților.

Surse: [Web Share API / MDN](https://developer.mozilla.org/en-US/docs/Web/API/Navigator/share), [IndexNow](https://www.indexnow.org/documentation), [Bing Webmaster Guidelines](https://www.bing.com/webmasters/help/webmaster-guidelines-30fba23a). Receipt-ul PR-ului consemnează separat publicarea și starea confirmată în portal.
