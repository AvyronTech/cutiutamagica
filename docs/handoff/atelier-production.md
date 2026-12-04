# Atelierul de personalizare · audit de intrare și registru de verificare

Ramura dedicată pornește din referința cc44ccb și include prin fast-forward revizia publicată bccb4d1. Baseline 5 decembrie: 566 teste, D1 99. În Chrome desktop, cu cache rece, CPU 1× și rețea neîncetinită, pagina de așteptare a avut LCP 581 ms, TTFB 142 ms și CLS 0. Un singur traseu de laborator. Nu există INP de teren disponibil pentru această pagină.

| Domeniu | Implementare găsită | Extindere și dependență |
|---|---|---|
| Magazin | TanStack Start, Worker, R2 privat și media aprobată, D1, Queues, KV | Rută existentă /personalizeaza. Nicio infrastructură separată |
| Configurator | Pagină de așteptare, cereri legacy 0032/0041 și scenă decorativă PersonalizationSpaceStage | Separarea solicitărilor istorice cu preț fix de comenzile comerciale |
| Catalog | Produse, variante, melodii, price lists, dimensiuni text | Profil dimensionat pentru fiecare corp și confirmarea separată a compatibilității |
| Experiență | Audio public autorizat în API-ul experience, galerii și animații | Refolosirea URL-urilor media. Fără copierea înregistrărilor |
| Identificare | Registre SKU/GTIN, coduri interne, loturi, product_serials și personalization_identifiers | Token public independent, serie per exemplar și selecție publică explicită de câmpuri |
| Stoc | inventory_levels, reservations, movements, locații și politica de rezervare | O variantă consumată pentru corpul donator trebuie scăzută din stocul disponibil și pentru produsul original |
| Vânzare | Coș cu linii agregate după slug, prețuri și promoții recalculate în Worker, plăți, Oblio, SmartShip | Identitate distinctă de linie configurată, servicii în service_offerings/billing_prices, snapshot pe order_items |
| Cont și administrare | review_accounts, sesiuni private și roluri existente, atelier de achiziții și fișă tehnică | Configurații personale cu controlul proprietarului, operațiuni de atelier cu roluri |
| Producție | PDF fiscal, QRGenerator, pdf-lib, qrcode și fflate | Documente dimensionate după profil și registru pe exemplar. Niciun model GLB fizic validat găsit în arbore |
| Retur | /retur și /retragere publicate, confirmare electronică și protecția conformității | Beneficiul voluntar de 14 zile inclusiv la personalizate necesită validarea textelor de administrator |
| SEO | Canonical și noindex pentru atelierul în pregătire, URL-uri canonice ale fișelor de produs | Parametrii de configurare nu creează pagini canonice distincte. Tokenurile individuale trebuie excluse de la indexare |
| Date private | Prefixuri R2 private, limite și rate limiting pentru încărcări, retenție cu prefixul protejat private/personalizations/ | Politică dedicată de ștergere pentru fotografii. Un QR public nu poate expune fișierele private |
| Resurse | Three.js deja instalat, Analytics Engine și logare, fără R3F | Randare la cerere și import pe rută. Generarea locală de PDF evită un serviciu cu plată |

## Inventar public verificat

| Model | Melodie publică | Înregistrare |
|---|---|---|
| Pisicuță și Lună, kitten | La Vie en Rose | 15 s |
| Halloween | This Is Halloween | 15 s |
| You Are My Sunshine | You Are My Sunshine | 15 s |
| Winter Is Coming | Game of Thrones - Main Theme | 15 s, exclusă din alternative |
| Intro Harry Potter WB, hp-keeper | Hedwig's Theme | 15 s, exclusă din alternative |
| One Ring, Pirații din Caraibe | In Dreams, He's a Pirate | Fără înregistrare publică în răspunsul verificat, în curând |

Dimensiunile pentru Pisicuță și Lună sunt descrise în catalog ca aproximative, 6,4 × 3,6 × 5 cm. Produsul fotografiat are lemn deschis, îmbinări în dinți, capac cu pisică și lună, manivelă în dreapta și mecanism metalic vizibil. Dimensiunile utile ale celor două suprafețe, toleranțele, compatibilitatea adezivului și profilul Canon necesită măsurare fizică. Sistemul de operare a raportat zero imprimante configurate.

## Validări externe

Administratorul verifică identitatea operatorului, informațiile de trasabilitate, instrucțiunile și avertismentele aplicabile înainte de comercializare. Pentru documentele publice se pregătește formularea beneficiului voluntar separat de drepturile legale. [Directiva 2011/83/UE, art. 11a și 16](https://eur-lex.europa.eu/legal-content/EN/ALL/?uri=CELEX%3A02011L0083-20260927) · [Regulamentul (UE) 2023/988, art. 9 și 19](https://eur-lex.europa.eu/eli/reg/2023/988/oj)

