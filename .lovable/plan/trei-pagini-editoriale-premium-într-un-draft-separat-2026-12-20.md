# Trei pagini editoriale premium, într-un draft separat

## Rezultat și izolare

După aprobarea planului, creez un al doilea draft, „Pagini editoriale premium”, separat de proiectul principal și de „Magic Digital Experiences”. Construiesc trei pagini complete în română și engleză: design, text propus și interacțiuni de prezentare, nu wireframe-uri. Le vei putea parcurge și aproba pe telefon.

Nu schimb pagina principală, meniul, footer-ul, catalogul, ghidurile, produsele, Atelierul, coșul, checkout-ul sau administrarea. Nu reiau paginile „Cadouri de ultim moment, în stoc” și „Melodii”. Nu activez Cloud/AI, nu schimb date, API-uri, autentificare, analytics, DNS sau publicare. Codex primește separat integrarea și funcțiile comerciale.

Draftul existent apare în lista proiectului ca „Magic Digital Experiences”; nu îl reutilizez. Verificarea locală arată arbore curat și nicio diferență față de `codex/cutiuta-cloudflare-final`. Cele șase adrese propuse nu apar în căutarea efectuată în codul `src`.

Un draft nu garantează vizibilitate în GitHub pentru ceilalți agenți. Nu fac push și nu deschid PR fără aprobare distinctă; această verificare nu va bloca realizarea machetelor în draftul izolat. Dacă draftul este legat de datele live, nu le citesc și nu le modific pentru această etapă.

## Direcția vizuală

Identitate comună: Cormorant Garamond pentru titluri, Inter pentru text, hârtie caldă, lemn gravat, accente aurii și umbre fine. Aceste fonturi și tokenuri sunt prezente în stilurile proiectului.

Premium înseamnă compoziție, fotografii reale bine încadrate și ritm editorial, nu o acumulare de efecte. Folosesc lumină cinematică statică, suprafețe cu profunzime și tranziții discrete. Fără autoplay, introduceri care ascund conținutul sau carusele dificile.

Cele trei pagini vor avea structuri diferite:

- **Cadou de departe:** intimă, cu titlu și fotografie alăturate pe desktop, imagine încadrată pe mobil, o linie vizuală în trei pași și selecție compactă de cutiuțe.
- **Corporate:** sobră, tip revistă premium, spațiu generos și trei scene editoriale alternând fotografia cu textul. Fără grilă comercială și fără simulări prezentate ca livrări reale.
- **Arhiva:** galerie de colecție, detalii mari ale lemnului și ilustrației, etichete de muzeu și capitole cu atmosferă proprie. Nu copiază catalogul și nu devine o pagină de melodii.

Fotografiile existente au prioritate. Nu generez produse, ambalaje, accesorii sau imagini care pot induce în eroare. Dacă nu există un cadru în palmă, al manivelei ori al capacului, folosesc un cadru real disponibil și notez fotografia necesară în predare.

## Pagini și conținut

| Pagină | URL română | URL engleză | Acțiune principală |
| --- | --- | --- | --- |
| Cadou de departe, livrat în România | `/cadouri-din-strainatate` | `/en/send-a-gift-to-romania` | Vezi cutiuțele |
| Cadouri pentru echipe și evenimente | `/cadouri-corporate` | `/en/corporate-gifts` | Discută o ofertă |
| Arhiva Cutiuței Magice | `/arhiva-colectiilor` | `/en/collection-archive` | Descoperă un model existent |

### 1. Cadou de departe, livrat în România

Titlu RO: „Un cadou de departe. O melodie aproape.” Destinația coletului — România — este explicită în primul ecran.

Parcurs: alegi cutiuța → verifici în checkout opțiunile pentru destinație → destinatarul o primește prin metoda disponibilă. Urmează câteva modele reale, fiecare cu un motiv distinct de alegere, și întrebări despre destinație, easybox/curier, cost și estimare. Acțiune secundară: „Cum se face livrarea”.

Nu promit livrare internațională, acceptarea tuturor cardurilor străine, gratuitate, expediere în aceeași zi sau dată garantată. Costul și estimarea rămân cele comunicate în fluxul real.

### 2. Cadouri pentru echipe și evenimente

Titlu RO: „Un mulțumesc care se poate asculta.” Trei situații: aprecierea echipei, mulțumirea partenerilor și daruri pentru invitați, ilustrate prin modele existente.

Secțiune „Ce ne trimiți pentru o ofertă”: ocazia, numărul aproximativ de bucăți, data și localitatea. Butonul folosește contactul existent, verificat înainte de predare; codul footer-ului include deja `contact@cutiutamagica.eu` și helper-ul WhatsApp.

Nu adaug formular. Nu inventez prețuri de volum, cantități minime, stoc pentru loturi mari, clienți, testimoniale sau personalizări disponibile. Opțiunile neconfirmate sunt prezentate ca subiecte de discutat.

### 3. Arhiva Cutiuței Magice

Titlu RO: „Mici lumi de colecționat.” Fotografii de detaliu, povestea ilustrației și a ediției, apoi capitolele „Disponibile”, „Ediții trecute” și „În pregătire”.

Stările se folosesc numai dacă au sursă verificată. Exemplele demonstrative poartă o etichetă vizibilă; când nu există date confirmate pentru un capitol, acesta explică lipsa confirmării, fără a inventa modele. „Stoc epuizat”, „ediție retrasă” și „în pregătire” rămân distincte. Fiecare model verificat trimite la pagina sa canonică existentă.

## Ordinea de lucru

1. Creez draftul după aprobarea planului și verific izolarea sa. Citesc regulile și documentele proiectului în acel draft.
2. Compar site-ul public cu codul: homepage, catalog, ghiduri, livrare, `/en` și produsele alese. Notez diferențele, fără corecții. Compararea live nu este încă efectuată în această rundă.
3. Inventariez fotografiile, modelele, destinațiile CTA și informațiile confirmate; separ verificat / demonstrativ / de confirmat.
4. Construiesc toate cele trei compoziții și cele șase versiuni RO/EN în spațiul izolat, fără legături noi din magazin. Asigur acces direct și trecere între limbi pentru evaluare.
5. Verific paginile în browser pe telefon și desktop, acțiunile de prezentare, linkurile existente, contrastul, tastatura și mișcarea redusă.
6. Predau paginile și mapa de integrare pentru Codex. Nu accept draftul și nu activez paginile la final.

## SEO pregătit, fără activare

Fiecare versiune primește H1, title, descriere, imagine OG reală cu alt text și `noindex`. Pregătesc separat canonical-ul final și perechile hreflang, fără a simula existența lor în producție. Helper-ul actual `seoHead` omite hreflang când pagina este noindex; păstrez comportamentul magazinului și documentez perechile pentru activare.

Conținutul răspunde la trei intenții diferite: trimit cadou în România, cadouri pentru echipe și colecții de cutiuțe muzicale. Propun WebPage/BreadcrumbList numai dacă reflectă pagina; fără Product/Offer inventat, ratinguri sau promisiuni de indexare.

Nu adaug URL-uri în sitemap, robots, llms.txt, Search Console sau IndexNow. Legăturile viitoare din `/cadouri`, `/livrare`, contact și catalog rămân propuneri selective pentru runda de integrare aprobată.

## Detalii tehnice

- React/TanStack Start și componentele existente; module de prezentare noi, izolate de instrumentele Magic Digital Experiences.
- Stiluri limitate la paginile editoriale, folosind tokenurile existente; fără rescrierea stilurilor globale ale magazinului.
- Refolosesc preview-ul Vite și fixture-urile locale existente, fără comenzi, conturi sau stocuri reale. Nu creez catalog sau baze de date noi.
- Imagini cu dimensiuni rezervate, prima imagine prioritară, cele inferioare încărcate amânat; fără biblioteci noi dacă nu sunt necesare.
- Mobile-first la 320, 390/402 px, tabletă și desktop la 1280/1440 px; fără depășiri orizontale și cu focus vizibil.
- Testez paginile noi și confirm că paginile existente reprezentative nu au fost schimbate. Rulez testele, lint, build și `cf:deploy:dry` dacă mediul permite; typecheck conform verificării disponibile în editor. Dry-run nu publică nimic.

## Predare și limita aprobării

Predau accesul la cele șase versiuni, capturi mobil/desktop, fișierele modificate, baza de lucru și un tabel cu URL-uri, CTA-uri, sursele imaginilor și legăturile propuse. Raportez exact verificările executate și ce rămâne la Codex.

Aprobarea planului permite crearea draftului și realizarea paginilor de evaluat. Nu autorizează push, PR, merge, deploy, schimbări în navigație, indexare sau integrare în magazin. La final precizez explicit dacă vreuna dintre aceste acțiuni a avut loc.