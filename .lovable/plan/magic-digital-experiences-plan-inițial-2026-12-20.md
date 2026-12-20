# Magic Digital Experiences – plan inițial

## Scop
Patru instrumente gratuite, bilingve (RO/EN), construite separat de magazin și activate doar după aprobarea ta: Magic Gift Finder, Magic Message, Magic Cards, Biblioteca de mesaje. Nimic din ce se vede azi pe site nu se schimbă până la aprobarea finală.

## Cum țin lucrul separat
1. Creez o versiune separată a proiectului (un draft Lovable numit „Magic Digital Experiences”) și lucrez numai acolo. Ramura comună `codex/cutiuta-cloudflare-final` rămâne neatinsă.
2. Primul pas în draft: verific dacă draftul apare ca ramură în GitHub, vizibilă pentru Codex și Claude. Nu pot crea sau schimba eu ramuri Git direct; dacă draftul nu apare în GitHub, îți spun imediat și alegem împreună altă cale, înainte să scriu cod.
3. Ca a doua protecție, cele patru instrumente au fiecare un comutator propriu, oprit implicit în producție: paginile nu apar în meniu, în harta site-ului sau în Google până nu le pornim.
4. Notez scopul, fișierele și verificările în `docs/AGENT_HANDOFF.md`, ca ceilalți agenți să poată continua.

## Ce nu ating
Pagina principală, coșul și comanda, plata și livrarea, catalogul și administrarea lui, panoul de admin, paginile de ghiduri, adresele deja indexate, datele existente, migrațiile D1. Fără Lovable Cloud, fără Lovable AI, fără servicii cu cost, fără publicare.

## Direcția de design
- Identitatea Cutiuța Magică existentă: tonuri calde de aur, ambră și lemn, titluri Cormorant Garamond, text Inter, suprafețe „liquid glass”, culorile și spațierile deja definite în site.
- Fundal cinematic propriu pentru fiecare instrument, cu adâncime în straturi, lumină caldă și particule fine: Gift Finder – atelier la lumina lumânării; Magic Message – cerneală, hârtie și scrisori; Magic Cards – masă de lucru cu hârtie și panglici; Biblioteca – rafturi cu cărți vechi și lumină aurie.
- Efecte moderne cu rol funcțional: tranziții fluide între pașii chestionarului, apariția recomandării ca o cutiuță care se deschide, carduri cu reflexie la atingere, previzualizare live a felicitării, confirmări vizuale la copiere și salvare.
- Fluiditate pe mobil și desktop, contrast bun peste fundaluri, respectarea setării de mișcare redusă; efectele grele se încarcă doar pe paginile instrumentelor.
- Fundalurile le construiesc din imaginile existente ale brandului și din grafică desenată în cod. Imagini noi generate cu AI aș folosi doar cu aprobarea ta, pentru că ai cerut ca Lovable AI să rămână oprit; spune-mi la aprobarea planului dacă le permiți doar pentru aceste patru fundaluri.

## Etape de lucru
**Etapa 0 – Audit scurt (fără cod):** catalogul real și atributele produselor, playerul de melodie, regulile comerciale active (Magic Rewards, Duo/Trio, prag transport gratuit), mecanismul RO/EN, SEO, evenimentele de statistică. Rezultatul: lista exactă de piese refolosite.

**Etapa 1 – Fundația comună:** localizare RO/EN pentru instrumente, transferul local de context între instrumente (fără date personale în adresă), favorite locale cu ștergere, distribuire (WhatsApp, partajare nativă, copiere), comutatoarele de activare, antetul comun de navigare între instrumente.

**Etapa 2 – Biblioteca de mesaje:** 300–500 de mesaje originale scrise de mine, în română și engleză, clasificate după destinatar, ocazie, stil, ton, lungime, sezon. Pagină cu căutare instantanee, filtre combinate, copiere, favorite, trimitere către Magic Message și Magic Cards. O selecție reprezentativă este în pagina inițială; restul se încarcă la cerere.

**Etapa 3 – Magic Message:** motor local de selecție și personalizare (prenume, semnătură, ton, lungime), variante multiple fără repetare, editare, copiere, favorite, distribuire, „Deschide în Magic Cards”, 1–2 cutiuțe recomandate discret doar când se potrivesc.

**Etapa 4 – Magic Gift Finder:** chestionar vizual în pași (cu revenire și omitere), intervale de buget din prețurile reale, motor de recomandare pe reguli și ponderi din catalogul real, panou cu recomandarea principală + maximum două alternative, preț și disponibilitate reale, melodie la apăsare, link către pagina produsului, salvare locală, distribuire, „Scrie o dedicație”. Fără procente inventate; dacă nimic nu se potrivește, spune asta.

**Etapa 5 – Magic Cards:** 10–15 șabloane originale desenate în cod, editor cu previzualizare live (text, font, mărime, culoare, palete, aliniere, poziționare controlată, potrivire automată), formate pătrat / story / WhatsApp / A6, descărcare PNG și PDF generate în browser, salvare locală a variantei în lucru.

**Etapa 6 – SEO, AEO, GEO:** pentru cele opt adrese (denumite în română pentru RO și în engleză pentru EN) – titlu, descriere, H1, întrebări frecvente reale, canonical, hreflang ro/en/x-default, Open Graph, date structurate (WebApplication gratuit, BreadcrumbList, ItemList), imagini de previzualizare proprii. Totul pregătit, dar neindexabil până la lansare.

**Etapa 7 – Statistici:** evenimentele din document, prin sistemul existent și cu respectarea consimțământului; fără nume, semnături sau texte personale.

**Etapa 8 – Testare și prezentare:** teste pentru motorul de recomandare, motorul de mesaje și regulile de confidențialitate; verificare desktop și mobil în RO și EN; toate testele proiectului; simularea Cloudflare. Apoi îți prezint instrumentele în previzualizare și raportul, și cer aprobarea.

**Etapa 9 – Lansare (numai după aprobare):** pornirea comutatoarelor, linkuri discrete în navigare și în ghiduri, harta site-ului, IndexNow, verificare publică, cale de revenire rapidă. Publicarea se face prin Cloudflare, prin pull request.

## Ordinea livrării
Lucrez etapele 0–2 la rând, apoi îți arăt Biblioteca în previzualizare ca primă verificare a direcției vizuale. Continui cu 3, 4, 5, apoi 6–8.

## Detalii tehnice
- Adrese cu denumiri în limba fiecărei versiuni, pentru căutările locale (niciuna nu există acum în `src/routes`):

  | Instrument | Română | Engleză |
  | --- | --- | --- |
  | Magic Gift Finder | `/asistent-cadouri` | `/en/gift-finder` |
  | Magic Message | `/generator-mesaje` | `/en/message-generator` |
  | Magic Cards | `/felicitari-personalizate` | `/en/greeting-card-maker` |
  | Biblioteca de mesaje | `/biblioteca-mesaje` | `/en/message-library` |

  Numele de marcă (Magic Gift Finder, Magic Message, Magic Cards) rămân în titluri și în pagină; doar adresa folosește termenul căutat. Documentul tău cerea `/magic-gift-finder`, `/magic-message`, `/magic-cards` în ambele limbi; le înlocuiesc cu cele de mai sus. Adresele se pot schimba liber până la lansare; după indexare rămân fixe.
- Cod izolat în `src/features/magic/` (motoare, date, componente) și fișiere de rută noi; în fișierele existente intră doar adăugiri mici la lansare: perechile de limbă din `src/lib/store-languages.ts`, harta site-ului, numele noi de evenimente în `src/lib/growth-events.ts`.
- Refolosiri confirmate în cod: `framer-motion` și `gsap` (deja instalate), `pdf-lib` pentru PDF, `src/lib/growth-events.ts` (are deja `gift_finder_started` / `gift_finder_completed`), `src/components/site/MelodySample.tsx`, `src/lib/native-product-share.ts`, `src/lib/whatsapp.ts`, `src/lib/seo-head.ts`, `src/lib/commerce-structured-data.ts`, `scripts/notify-indexnow.mjs`.
- De confirmat în etapa 0: de unde vin atributele produselor pentru recomandare și dacă metadatele suplimentare pot sta într-un fișier de cod, fără migrare D1.
- Editorul de felicitări și exportul PDF se încarcă doar pe pagina Magic Cards; biblioteca completă doar pe paginile care o folosesc.
- Fără endpointuri noi pe server pentru mesaje sau felicitări; totul rulează în browser.
- Fonturi pentru felicitări: doar fonturi cu licență deschisă, găzduite local.

## Limitări cunoscute dinainte
- Țintele Lighthouse și Core Web Vitals le raportez doar din măsurători reale.
- Monitorizarea în GSC/Analytics (secțiunea 14) are date abia după lansare; până atunci pregătesc doar includerea celor opt adrese în monitorul SEO existent.
- Imaginile de previzualizare socială le desenez în cod, deoarece generarea cu AI rămâne oprită.
