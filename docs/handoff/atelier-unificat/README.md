# Imaginile Atelierului și pagina de livrare, retur și garanție

În configurator, clientul alege una dintre cele opt imagini din galerie sau din lista accesibilă prin tastatură. În dashboard, secțiunea „Imaginile Atelierului” păstrează administrarea colecțiilor, disponibilității și compatibilității.

Colecția cinema-v1 conține opt compoziții originale generate cu ImageGen la 1448 × 1086 px. Versiunile JPEG pentru producție au fost redimensionate la 4096 × 3072 px cu Lanczos. Cele opt miniaturi WebP de 200 px însumează 79.062 octeți. Numai selectarea unei compoziții solicită previzualizarea de 640 px. Browserul și procesorul de tipar folosesc aceeași încadrare centrată. Fișierele SVG și PNG anterioare rămân disponibile pentru configurațiile deja salvate.

Migrarea D1 0111 extinde validarea comenzii pentru ambele versiuni ale ilustrațiilor și actualizează nota de proveniență a materialelor inițiale. Se aplică înaintea publicării codului nou. O revenire la codul anterior poate păstra această migrare și fișierele ambelor versiuni.

Pagina publică unică este `/livrare`. Linkul vechi `/retur` conduce prin HTTP 301 la condiții, iar `/retragere` deschide aceeași pagină la formular. Solicitarea fără motiv este preselectată. Formularul existent gestionează verificarea, confirmarea și dovada înregistrării. Am actualizat navigarea, linkurile comerciale și sitemapurile.

În previzualizarea locală, răspunsul integral pentru /livrare a scăzut de la 40.793 la 26.199 octeți, cu formularul inclus. Măsurarea privește corpul răspunsului HTTP pentru aceeași bază de date locală. În Chromium desktop și WebKit cu profil iPhone am verificat ambele redirecționări, completarea până la verificarea solicitării, vizibilitatea formularului, selecția din galerie și încărcarea imaginilor la cerere. Toate cele opt fișiere pentru producție au fost servite și decodate la dimensiunile declarate.

[Pagina pe desktop](livrare-desktop.jpg) · [Pagina pe mobil](livrare-mobil.jpg) · [Galeria pe desktop](imagini-desktop.jpg) · [Galeria pe mobil](imagini-mobil.jpg)
