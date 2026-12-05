# Imaginile Atelierului, livrare și retur

În configurator, clientul alege una dintre cele opt imagini din galerie sau din lista accesibilă prin tastatură. În dashboard, secțiunea „Imaginile Atelierului” păstrează administrarea colecțiilor, disponibilității și compatibilității.

Colecția cinema-v1 conține opt compoziții originale generate cu ImageGen la 1448 × 1086 px. Versiunile JPEG pentru producție au fost redimensionate la 4096 × 3072 px cu Lanczos. Cele opt miniaturi WebP de 200 px însumează 79.062 octeți. Numai selectarea unei compoziții solicită previzualizarea de 640 px. Browserul și procesorul de tipar folosesc aceeași încadrare centrată. Fișierele SVG și PNG anterioare rămân disponibile pentru configurațiile deja salvate.

Migrarea D1 0111 extinde validarea comenzii pentru ambele versiuni ale ilustrațiilor și actualizează nota de proveniență a materialelor inițiale. Se aplică înaintea publicării codului nou. O revenire la codul anterior poate păstra această migrare și fișierele ambelor versiuni.

Magazinul are două pagini canonice, `/livrare` pentru transport și `/retur` pentru garanție, condiții și formular. Ruta istorică `/retragere` redirecționează permanent către `/retur#formular-retur`. Solicitarea fără motiv este preselectată. Formularul existent gestionează verificarea, confirmarea și dovada înregistrării. Am actualizat navigarea, linkurile comerciale și sitemapurile.

În verificarea istorică a variantei cu pagină unică, răspunsul integral pentru /livrare a scăzut de la 40.793 la 26.199 octeți, cu formularul inclus. Măsurarea privește corpul răspunsului HTTP pentru aceeași bază de date locală. În Chromium desktop și WebKit cu profil iPhone am verificat ambele redirecționări, completarea până la verificarea solicitării, vizibilitatea formularului, selecția din galerie și încărcarea imaginilor la cerere. Toate cele opt fișiere pentru producție au fost servite și decodate la dimensiunile declarate.

[Pagina pe desktop](livrare-desktop.jpg) · [Pagina pe mobil](livrare-mobil.jpg) · [Galeria pe desktop](imagini-desktop.jpg) · [Galeria pe mobil](imagini-mobil.jpg)

În dashboard, deschide **Personalizează cutiuța → Imaginile Atelierului**. Selectarea miniaturii deschide setările designului. „Original PNG” descarcă fișierul nativ, păstrat octet cu octet. „JPEG de tipar” descarcă versiunea redimensionată de 4096 × 3072 px. Linkurile pentru surse se află doar în dashboard; ilustrațiile colecției sunt materiale publice ale brandului.

Indicatorii citesc configurațiile confirmate, comenzile distincte care le includ și ciornele aflate în perioada de retenție. Lista ultimelor 20 de configurații arată finisajul, melodia, totalul și asocierea cu o comandă. Profilurile tehnice, serviciile, compatibilitățile și fișele individuale folosesc aceleași setări și permisiuni ca înainte.

Verificarea cu sesiune de administrator în mediul local a acoperit selectarea unui design, salvarea și recitirea valorii din API. Galeria a încărcat zero fișiere originale sau de tipar la deschidere. Descărcările celor opt PNG-uri au coincis octet cu octet cu fișierele păstrate. În Chromium desktop și WebKit iPhone centrul textului prețului a coincis cu centrul chenarului (diferență măsurată 0 px). [Galerie desktop](originale-desktop.png) · [Galerie telefon](originale-telefon.png) · [Preț desktop](pret-desktop.png) · [Preț telefon](pret-telefon.png).
