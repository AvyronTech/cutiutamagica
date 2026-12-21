# Operare socială zilnică

## Ritmul editorial curent

Construiește un `campaign_id` comun și variații native pentru:

- zilnic: un story pe Instagram și Facebook Page; pentru Facebook profile creează o variantă personală distinctă numai dacă profilul este autorizat;
- zilnic: o postare feed pentru Instagram și Facebook, cu copy și CTA adaptate;
- la fiecare trei zile: un Reel pentru Instagram și Facebook și un video TikTok nativ, fără watermark din alt canal;
- zilnic: o notă scurtă pentru platformele care oferă funcția contului, numai dacă poate fi publicată legitim.

Reelul și TikTok-ul pot porni din același concept și același master fără text, dar au montaj, hook, sunet, copertă și descriere native. Intervalul de trei zile este determinist și se păstrează în platforma internă, ca să nu existe dubluri după o rulare ratată.

Fiecare piesă trebuie să aibă o diferență editorială demonstrabilă față de ultimele 30 de materiale: produs, audiență, ocazie, întrebare, dovadă, hook, cadru dominant ori CTA. Schimbarea fundalului sau reformularea primelor cuvinte nu este suficientă. Calculează un scor de noutate înainte de review și blochează duplicarea mecanică.

## Pachet video TikTok și Reel

- master vertical `1080×1920`, raport `9:16`, minimum 720p; păstrează produsul și mesajele importante în zona sigură, departe de bara de sus, descrierea de jos și acțiunile din dreapta;
- durata de test este 12–24 secunde pentru organic; adapteaz-o după retenția reală. Structura minimă este `hook → detaliu/probă → emoție/ocazie → CTA`;
- primele 1–3 secunde trebuie să arate produsul ori gestul de rotire a manivelei, nu o introducere de logo;
- pornește din 4–7 cadre ale produsului real: ansamblu, capac, mecanism, manivelă, dimensiune și cadru final. Poți simula mișcare prin pan/zoom lent, dar nu anima părțile produsului și nu inventa funcționarea lui;
- TikTok primește montaj mai direct, subtitrări mai scurte și sunet nativ; Reel poate avea ritm mai cinematic și copertă editorială. Niciunul nu este exportat cu watermark-ul celuilalt;
- sunetul se alege din biblioteca comercială/licențiabilă a contului la momentul publicării. Caută întâi tema exactă confirmată a produsului; dacă nu este disponibilă pentru utilizare comercială, alege o piesă apropiată ca atmosferă, un sunet original de mecanism/ambianță cu drepturi clare sau publică fără muzică. Nu încorpora în fișier o melodie protejată doar pentru că lipsește din biblioteca platformei. Melodia produsului se numește în copy numai dacă este confirmată în catalog;
- descrierea conține hook, beneficiu, o dovadă concretă, CTA unic, link scurt sau indicația legitimă spre linkul din profil și 5–10 hashtaguri. Nu pretinde că un URL din descriere este clicabil dacă platforma nu îl face clicabil pentru acel cont.

## Story și note

- Story-ul folosește propriul export `1080×1920`; lasă aproximativ 250 px liberi sus și 340 px jos, apoi verifică previzualizarea nativă înainte de aprobare;
- un Story complet are 3–5 cadre, fiecare cu micro-descriere proprie: `hook`, `produs/detaliu`, `dovadă ori ocazie`, `întrebare opțională`, `CTA`. Fiecare cadru transmite o singură idee și rămâne lizibil fără sunet;
- păstrează maximum două blocuri scurte de text pe cadru și cel mult un sticker funcțional pe cadrul în care este util: link, poll, întrebare sau countdown, în funcție de obiectiv. Nu aglomera toate instrumentele într-un singur Story;
- ultimul cadru poate invita la `Vezi cutiuța`, `Cere detalii` sau `Cere o ofertă`, dar numai prin sticker/buton existent în composer. Pentru nume și e-mail, trimite prin link către formularul propriu al magazinului; nu desena câmpuri false în imagine și nu cere date personale în răspunsuri publice;
- nu reutiliza mecanic layoutul feed. Story-ul poate fi teaser, detaliu de mecanism, întrebare, dovadă sau continuarea postării din ziua respectivă;
- propune o notă la 24 de ore: scurtă, contextuală, fără promisiuni neverificate și fără repetarea captionului. Poate include o melodie numai când opțiunea există pe cont și piesa este disponibilă legitim în biblioteca platformei;
- exemple de structură pentru note: întrebare scurtă, indiciu despre produsul zilei, ocazie apropiată sau CTA discret către mesaj privat/magazin. Salvează textul și music brief-ul în aceeași revizie aprobabilă.

Volumul este o țintă editorială, nu obligația de a publica material slab. Dacă nu există produs disponibil, activ aprobat sau unghi suficient de diferit, lasă slotul nepublicat și explică motivul.

## Ore inteligente

Alege ora în această ordine: Insights pe format și cont, conversii atribuite, performanță istorică, contextul zilei, apoi fereastra de test. Nu posta toate variantele simultan.

Până există minimum patru săptămâni de date comparabile, folosește ca ipoteză în `Europe/Bucharest`:

| Slot       | Fereastră de test | Rol                                |
| ---------- | ----------------- | ---------------------------------- |
| Notă       | 08:15–09:00       | prezență scurtă și tematică        |
| Story      | 09:15–10:30       | teaser, întrebare sau produs       |
| Feed       | 12:15–14:00       | informație, cadou, produs și click |
| Reel IG/FB | 18:15–20:00       | demonstrație și emoție             |
| TikTok     | 20:00–22:00       | poveste video nativă               |

Păstrează cel puțin 90 de minute între formatele principale și mută gradual orele câștigătoare. Compară mediane pe canal și format, nu un singur material viral.

## Rutare publicare Metricool și browser nativ

- folosește mai întâi API-ul direct verificat pentru Facebook Page, Instagram și Threads din Admin → Rețele sociale și postări. Creează o ciornă pentru fiecare plasament separat, cu formatul, textul, fișierele finale, ora și aprobarea exactă; execuția se face în Worker fără o rulare Codex pentru fiecare postare;
- păstrează Metricool Free ca instrument secundar pentru platformele unde API-ul direct nu este disponibil (de exemplu TikTok), verificând cota și calendarul; nu publica prin Metricool sau browser un plasament deja înregistrat pentru API direct;
- pentru rezultate incerte după trimiterea API, oprește retrimiterea și reconciliază cu ID-ul publicării din platformă.
- planul Free are maximum 20 de publicări efective pe lună, iar fiecare rețea selectată consumă separat. Citește contorul real din cont înainte de programare, calculează costul lotului și nu presupune numărul rămas numai din calendarul local;
- nu planifica pe baza funcțiilor absente din Free: SmartLinks, aprobări Metricool, Post Library, Canva/Google Drive, hashtag finder, Make/Zapier sau API direct. Aprobarea și UTM-urile rămân în platforma internă;
- când limita este epuizată sau formatul cere funcții native, folosește numai profilul Opera dedicat Cutiuța Magică, verificat vizual înaintea fiecărei sesiuni. Nu reutiliza profilul ori filele AVYRON;
- Facebook Page și profilul Facebook sunt destinații distincte. Pagina poate folosi Metricool sau browserul nativ; profilul autorizat se publică numai nativ, cu o versiune personală distinctă și după verificarea numelui/identității contului;
- pentru Instagram Notes, muzică, stickere interactive și alte funcții indisponibile prin conector, folosește fluxul nativ numai dacă acea funcție este vizibilă pe cont;
- pentru TikTok Business verifică mai întâi Commercial Music Library în regiunea și plasamentul reale; pentru Meta verifică biblioteca comercială disponibilă contului. Dacă piesa exactă nu este autorizată, folosește o alternativă tematică licențiată, voice-over ori audio original aprobat; nu încărca aceeași piesă cu watermark din alt canal;
- pentru conturile Meta business cu biblioteca muzicală restricționată folosește Meta Sound Collection sau audio cu drepturi comerciale confirmate; existența unei melodii în biblioteca personală nu dovedește dreptul brandului de a o folosi;
- la challenge, CAPTCHA, 2FA, profil ambiguu sau selector care nu afișează identitatea așteptată, oprește publicarea și cere intervenția administratorului;
- aprobarea rămâne legată de revizie, asset, destinație și oră. O aprobare pentru Facebook Page nu aprobă automat profilul Facebook, Instagram ori TikTok.

## Selecția zilnică și conversia

1. Filtrează mai întâi catalogul la produse cumpărabile și media eligibilă.
2. Alege un singur produs erou după: potrivire cu evenimentul din următoarele 30 de zile, recența ultimei apariții, disponibilitatea asset-urilor și semnalul de conversie.
3. Evită același produs în feed în două zile consecutive, cu excepția unei campanii sezoniere aprobate; schimbă unghiul, nu doar fundalul.
4. Folosește un traseu simplu: hook vizual → emoție/ocazie → dovadă concretă despre produs → un singur CTA.
5. Linkul vizibil rămâne scurt și canonic: `https://cutiutamagica.eu` sau pagina scurtă a produsului. Parametrii UTM se păstrează în metadata/câmpul de destinație ori se scurtează printr-un domeniu aprobat; nu afișa în descriere URL-uri lungi cu query string.
6. Story-ul folosește link sticker funcțional când contul și platforma îl permit. Nu desena butoane care nu pot fi apăsate.

Pentru fiecare concept păstrează: obiectivul, produsul, ocazia, audiența, hook-ul, dovada, CTA-ul, linkul canonic, UTM-ul intern, ipoteza și metrica principală. Optimizează mai întâi pentru comenzi și conversații calificate, apoi pentru clickuri, salvări, distribuiri și retenție.

## Sărbători și calendar comercial

Menține un orizont de 30 de zile pentru Halloween, Crăciun, Secret Santa, Valentine’s Day, 1/8 Martie, Paște, zile onomastice și alte ocazii aprobate. Pregătește campania în trei faze: inspirație și descoperire, alegere și dovadă, ultimul interval realist de comandă. Nu inventa urgență, stoc ori termen de livrare. În afara unei ferestre sezoniere puternice, rotește unghiurile: cadou pentru o pasiune, persoană dragă, colecție, atmosferă, mecanism și experiența de a roti manivela.

Selectează produsul numai după disponibilitatea curentă și potrivirea tematică. Un material doar cu text/CTA este acceptabil dacă vizualul produsului ar fi repetitiv sau nu există asset aprobat.

## Distribuire și engagement

- Grupurile sunt eligibile numai dacă regulile permit postări comerciale, au public relevant și sub 30.000 de membri conform informației vizibile. Creează o versiune utilă pentru grup, nu un anunț duplicat. Salvează URL-ul, regula observată și data; publicarea cere aprobare.
- De două ori pe zi poți propune loturi de 3–6 reacții la postări și story-uri noi ale unor persoane sau afaceri relevante, cu 6–8 ore între loturi. Fiecare propunere conține URL-ul, momentul observării, motivul relevanței și reacția potrivită. Nu reacționa de două ori la același conținut, nu automatiza în masă și nu interacționa cu postări sensibile, politice, medicale, despre minori sau tragedii. Fiecare lot cere aprobarea explicită înainte de execuție.
- Zilnic poți analiza lista Instagram și propune maximum 10 conturi care nu urmăresc înapoi. Protejează clienții, partenerii, creatorii, furnizorii, conturile relevante și relațiile recente. Unfollow-ul se execută numai după aprobarea lotului și dovada stării curente.

## Moderarea comentariilor

Clasifică: întrebare produs, intenție de cumpărare, feedback, reclamație, spam, abuz, risc juridic sau siguranță. Poți răspunde automat numai cu o ciornă factuală și calmă. Ascunderea, ștergerea, blocarea sau raportarea rămân acțiuni aprobabile. Reclamațiile, accidentele, retururile, garanțiile, amenințările, datele personale și disputele de plată se predau unui administrator.

## QA înainte de aprobare

Verifică produsul și stocul din nou, revizia asset-ului, drepturile, diacriticele, textul alternativ, contrastul, subtitrările, coperta, safe zones, CTA-ul, linkul/UTM, hashtagurile, muzica și diferența față de ultimele nouă materiale. Dacă produsul sau prețul s-a schimbat, invalidează ciorna și regenerează din sursa actuală.

QA-ul include o previzualizare cu chrome-ul interfeței platformei: nume de utilizator, bare superioare/inferioare, acțiuni laterale, caption și decupare de grilă. Nu aproba un asset pe baza fișierului brut dacă elementul principal, textul sau CTA-ul este acoperit în plasamentul real.
