# Magic Referral, urmărire și SEO — lot în lucru

## Surse de adevăr

Activitatea `referral_completed` din registrul existent Magic Rewards acordă **30 de stele** după prima livrare eligibilă. Migrarea append-only 120 actualizează activitatea; câmpul legacy `magic_rewards_program.stars_for_referral` (limitat la 20 și neutilizat de motorul actual) nu este rescris și nu justifică reconstruirea tabelei. Evenimentele și registrul istoric rămân intacte. Configurarea voucherului existent necesită decizia administratorului; nu presupuneți că această documentație dovedește activarea.

Calificarea verifică livrarea, anularea, rambursarea și retururile deschise; evenimentul existent este unic pe cont/activitate/sursă. Sincronizarea SmartShip acordă și recompensele după confirmarea livrării, pe lângă acțiunea administrativă. Autorecomandarea și regulile primei comenzi rămân în validatorul existent. Un cont creat ulterior recuperează evenimentul la reconciliere. Recompensele istorice nu sunt recalculate retroactiv. Regulile generale de cheltuire a stelelor nu se schimbă.

## Urmărirea comenzilor fără cont

`/urmareste-comanda/:token`, API `GET /api/v1/order-tracking/:token`. HMAC SHA-256 cu domeniu `order-tracking`, secret Cloudflare existent, ID UUID, termen de 180 de zile de la comandă și tokenul privat al comenzii ca material semnat, fără expunerea lui. Link stabil la retry, incompatibil cu autorizarea plăților ori recuperarea coșului. Rotația cheii invalidează linkurile existente. Nu se creează o tabelă ori o sesiune paralelă.

E-mailurile existente de confirmare/expediere includ linkul; nu se trimite o nouă secvență. Pagina arată numai numărul, statusul, produsele/cantitățile și linkul validat al curierului. Nu expune numele, telefonul, adresa, e-mailul, prețuri sau instrumente de modificare. HTTP private/no-store/noindex/no-referrer, limită 60 citiri/minut/IP prin infrastructura existentă. Nu intră în sitemap, GA4, Metricool sau cache PWA. Deținerea linkului permite citirea acestei proiecții; cumpărătorul trebuie să îl păstreze privat.

## Livrare și preferințe

Checkoutul compară numai oferte reale, neexpirate, cu preț valid; recomandă minimul, preferă oferta live în egalitate cu fallbackul și apoi estimarea mai apropiată. Clientul poate selecta alt curier. Nu presupune un cost easybox fără ofertă reală și nu schimbă automat destinația. Debounce-ul și validarea server-side existente se păstrează; datele destinatarului cadoului sunt incluse.

Catalogul păstrează local numai colecția și disponibilitatea, maximum 30 zile de inactivitate. Căutările libere nu se salvează. Parametrii expliciți din URL au prioritate, ștergerea filtrelor se memorează. Preferințele limbă/RON/EUR/accesibilitate folosesc sistemele existente.

## PWA administrativă

Manifestul public static este eliminat. `/manifest.webmanifest` și `/api/v1/admin/pwa/manifest` cer sesiune administrativă; manifestul este privat, fără cache. Linkul manifest este introdus numai în layoutul administrativ autentificat și eliminat la ieșire. Service Worker v4 păstrează fallbackul public offline, fără HTML administrativ, API ori date personale. Instalarea nu păstrează autentificarea și nu acordă acces după logout. Browserele pot oferi separat salvarea oricărei pagini ca scurtătură; această funcție a sistemului de operare nu poate fi interzisă de site.

## Date structurate și descoperire

OnlineStore și MerchantReturnPolicy existente rămân sursele unice. ShippingService pe pagina Livrare folosește politica verificată din D1 și pragul de 300 RON după reduceri. OfferShippingDetails cu `hasShippingService` era o asociere incorectă și a fost eliminată: ofertele cu tarif calculat după adresă nu declară un cost universal fictiv. Product/Offer publică prețul și stocul reale în RON, inclusiv în EN; OG pentru produse folosește fotografia curentă din catalog în ambele limbi și metadate comerciale SSR.

VideoObject apare numai când există un videoclip activ, public, aprobat, cu drepturi confirmate și poster aprobat, data reală a încărcării și configurația ready. Nu se fabrică videoclipuri sau date. La auditul de pornire, cele cinci produse nu au animații publicate; nu se așteaptă VideoObject pe aceste pagini. Marcajul nu garantează indexare video, mai ales când pagina are produsul ca subiect principal.

Sitemapurile publice păstrează structura și canonical/hreflang existente; cache v9. Paginile private sunt excluse. `llms.txt` descrie numai funcțiile reale, fără promisiuni de indexare sau trafic. Modificările juridice Gift/Vote sunt documentate separat și necesită validarea cerută anterior.

## Publicare și revenire

Înainte de deploy: gateurile repository-ului, QA local izolat desktop/mobil/WebKit, CI pe commitul exact, reconciliere cu ramura canonică, backup D1 privat, apoi migrările 119 și 120. Nu resetați date și nu modificați migrări aplicate. Rollback de cod la versiunea Worker anterioară; schema extinsă se păstrează. Pentru recompensă, o nouă modificare de configurare restabilește valoarea viitoare, fără ștergerea registrului istoric.

Receipt-ul final va consemna separat testele, commitul, versiunile publicate și rezultatul observat în GSC. Faptul că acest document există nu dovedește publicarea.
