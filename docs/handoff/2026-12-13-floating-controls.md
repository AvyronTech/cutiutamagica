# Butoane plutitoare, carduri mobile și chat · 13 decembrie 2026

Ramură `codex/floating-controls-20261213`, bază `5e9a5d4`. Fără migrații, servicii, configurări de furnizor sau schimbări comerciale.

## Comportament

- Landing RO/EN: coș, asistent și WhatsApp, ascunse inițial inclusiv dacă există un coș restaurat. Se afișează când eticheta secțiunii 01 („Pentru cei care cred în povești”) trece de mijlocul viewportului. La revenirea în hero se ascund din nou.
- O adăugare reușită din hero declanșează imediat afișarea celor trei, în ordinea coș → asistent → WhatsApp; excepția se păstrează la scroll în aceeași vizită a rutei. Caruselul hero și poziționarea sa nu se schimbă. Reîncărcarea paginii/restaurarea unui coș nu imită o adăugare nouă.
- Restul rutelor publice relevante: coș și asistent, fără WhatsApp și fără spațiul gol al celei de-a treia poziții. Restricțiile existente pentru checkout, cont și admin se păstrează.
- Contactul existent este zona de contact/social din landing; acolo sunt toate trei. Nu există în baza acestui lot o pagină `/contact`; regula de prezentare o poate recunoaște dacă este adăugată ulterior, dar nu creează pagina sau un URL indexabil.
- Subsolul are prioritate în toate cazurile, inclusiv după adăugarea din hero. Grupul începe să se retragă cu 24 px înainte de intrarea footerului. Se retrag și navigarea laterală, butonul Înapoi și bara mobilă de cumpărare, pentru a elibera subsolul. Cookie consent și dialogurile deschise nu sunt ascunse de această regulă.
- O conversație deja deschisă rămâne deschisă când se derulează spre footer. Escape/închiderea întorc focusul în conținut dacă butonul de chat nu este vizibil, fără focus pe un control ascuns.

## Implementare și resurse

`FloatingWidgetsVisibility` coordonează un IntersectionObserver pentru footer și un prag comun pentru hero, partajate de toate butoanele prin atribute pe body. Numai landingul are un listener pasiv de scroll, grupat la un requestAnimationFrame: compară o coordonată memorată cu scrollY, fără citiri de layout sau randări React. Se publică numai schimbările de prag. Această comparație acoperă și salturile lungi pe WebKit, unde observarea exclusivă a etichetei nu primea mereu un callback. Resize/pageshow, dimensiunea conținutului și finalizarea fonturilor revalidează coordonata într-un requestAnimationFrame; observatorii și listener-ele se elimină la schimbarea rutei. Un MutationObserver temporar așteaptă eventualul conținut al rutei, apoi se deconectează. Fallbackul pentru lipsa IntersectionObserver limitează măsurarea la un frame. Nu sunt introduse polling ori cereri API pentru vizibilitate.

Tranzițiile folosesc opacity și translate, cu visibility/pointer-events pentru a elimina controalele ascunse din interacțiune și navigare prin tastatură. Reduced motion elimină tranziția. Ascunderea existentă în prezența dialogurilor modale se păstrează.

Cardurile de produse din colecțiile landing și grile/carusele de recomandări/catalog, plus galeria produsului, rezervă pe mobil banda dreaptă pentru butoane. Doar cardurile se deplasează/restrâng: hero, titlurile independente și regulile desktop sunt păstrate.

Chat: 370×580 px → maximum 333×522 px, cu aceeași reducere de 10% a limitelor mobile și adaptare la visualViewport/tastatură. Controalele tactile rămân de minimum 44 px, inputurile de 16 px. Glass folosește un blur local static de 8 px, nu blur pe întregul ecran; dispozitivele minimal și reduced transparency folosesc fundal opac. Se păstrează backendul, mesajele, consimțământul și limitele existente. Config fetch este anulat la demontare; pollingul existent rămâne fără suprapuneri și este oprit când chatul este închis sau documentul ascuns. Transcriptul este log accesibil; mesajele păstrează liniile și rup cuvintele lungi în siguranță.

## Verificare și rollback

Testele unitare verifică politica rutelor, pragul hero și prioritatea subsolului. `scripts/test-storefront-controls.mjs` acoperă desktop, 320/390 px, dispozitiv slab și WebKit, adăugarea din hero/restaurarea coșului, două/trei butoane, limitele chatului, footerul cu conversație deschisă și navigarea SPA. `scripts/test-chat-polling.mjs` folosește numai răspunsuri locale interceptate pentru istoric; nu trimite mesaje reale. Testul de landing păstrează verificarea poziționării desktop/hero și validează deplasarea numai pe mobil.

Probe și capturi: `.local-artifacts/floating-controls-20261213/`. Rezultatele finale ale validării, commitul și eventuala publicare sunt identificate în receipt-ul PR-ului; acest document nu certifică singur un deploy. Pentru rollback se republică revizia anterioară verificată; baza de date nu se modifică.
