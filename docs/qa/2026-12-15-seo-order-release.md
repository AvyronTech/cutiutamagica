# Audit SEO și versiunea integrată din 15 decembrie 2026

## Indexabilitate și date de căutare

Înainte de publicare, auditul HTTP a verificat 53 URL-uri canonice, grupate în 16 pagini esențiale, 14 pagini de produs RO și EN și 23 de pagini de cadouri. În proprietatea de domeniu, Google Search Console raporta 39 pagini indexate și 21 neindexate. Raportul acoperă proprietatea, inclusiv unele URL-uri istorice. Rapoartele de produse și de înregistrări ale comercianților indicau fiecare 10 elemente valide și zero invalide. Cele trei sitemapuri componente apăreau ca preluate cu succes. Pentru sitemapul principal, raportul afișa o eroare generică. Cauza acelei erori rămâne neconfirmată, deși verificările HTTP și inspecțiile anterioare au putut prelua XML-ul.

| Interogare observată în GSC, 14 septembrie – 13 decembrie | Clicuri | Afișări | Pagina și intervenția |
| --- | ---: | ---: | --- |
| cutie muzicala harry potter | 4 | 23 | Produsul Harry Potter este destinația comercială. Ghidul pentru fani numește melodia și explică alegerea ca dar. |
| cutiuta muzicala personalizata | 2 | 11 | Atelierul prezintă fotografia și melodia la alegere, cu explicații despre încadrarea în 3D. |
| cutie muzicala personalizata | 0 | 5 | Aceeași pagină canonică, cu variantele naturale „cu poză” și „cu fotografie”. |
| cutie muzicala lemn | 0 | 9 | Catalogul explică selecția după manivelă, melodie, fotografii și disponibilitate. |
| cutie muzicala | 0 | 6 | Acasă și catalogul răspund intențiilor de orientare și cumpărare. |
| cutie magica | 0 | 4 | Numele brandului rămâne consecvent în titluri și în previzualizări. |

Raportul perioadei cuprinde 61 clicuri, 873 afișări, CTR 7% și poziția medie 8,3. Expresiile editoriale de tipul „cadou cu fotografie pentru aniversare”, „cum funcționează cutiuța muzicală fără baterii”, „cadou muzical cu melodie la alegere” și „livrare cutiuță muzicală la easybox” provin din intenții relevante pentru conținut. Nu li se atribuie estimări de volum. Paginile colecțiilor, produsele și ghidurile rămân diferențiate după scop. Versiunile EN reutilizează paginile și legăturile lingvistice existente.

## Ce verifică auditul automat

`SEO_AUDIT_INVENTORY=1 npm run seo:audit:live` emite inventarul fiecărei pagini, inclusiv status, canonical, titlu, descriere, H1, limbă, imagine socială, legături de limbă și tipuri de date structurate. Verifică prețurile în schema Offer și în feedul Merchant, unicitatea titlurilor, imaginile, legăturile interne și răspunsurile paginilor private și inexistente.

Sitemapul XML complet, cele trei componente și lista text expun același set de URL-uri canonice. Generarea completă reutilizează cache-ul KV al produselor, cu ultima versiune validă ca rezervă. Fișierul `llms.txt` listează fiecare adresă canonică o singură dată. `robots.txt` permite căutarea și consultarea conținutului public, păstrând restricțiile pentru antrenare. Politicile private și controlul accesului continuă în Worker și aplicație. Fișierele de descoperire nu garantează indexarea sau citarea.

## Conținutul versiunii

Versiunea integrează și commiturile verificate ale atelierului pentru comenzi personalizate, păstrarea încadrării fotografiilor, plățile și livrarea la easybox, fluxul de comenzi și e-mailurile tranzacționale. Migrațiile 0126 și 0127 extind schema existentă. Politica nouă de retur pentru personalizări din 0126 rămâne ciornă. Acțiunile comerciale cu clienți și furnizori nu sunt folosite ca date de test.
