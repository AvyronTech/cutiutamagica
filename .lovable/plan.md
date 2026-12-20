# Jurnalul Cutiuței — blog editorial RO/EN, într-un draft separat

## Scop

Un blog editorial complet, în română și engleză, cu aspect de revistă cinematică a brandului și organizare clară pe teme și pe modele. Fiecare articol duce firesc la produsul sau serviciul relevant. Fără conturi, comentarii, postări ale vizitatorilor sau moderare.

Rezultatul este un blog gata de aprobare vizuală și editorială, cu magazinul actual intact.

## Unde se lucrează

- Un al treilea draft, numit „Jurnalul Cutiuței”, separat de magazin și de drafturile „Magic Digital Experiences” și „Pagini editoriale premium”. Îl creez imediat după aprobarea planului.
- Draftul pornește de la ultima versiune salvată a magazinului (ramura de referință `codex/cutiuta-cloudflare-final`).
- Pentru ca ramura să fie vizibilă și pentru Codex și Claude, draftul va cere aprobarea ta pentru un pull request ciornă. Acesta nu unește și nu publică nimic.
- Paginile rămân private și ascunse de Google până la aprobarea lansării.

## Ce nu se atinge

- Meniul, subsolul, pagina principală, catalogul, paginile de produs, coșul, comanda, plata și livrarea.
- Articolele existente de la `/articole` și ghidurile de la `/cadouri`: nu se mută, nu se copiază, nu se redenumesc. Eticheta „Ghiduri” rămâne la Codex.
- Paginile aflate în lucru la alți agenți, inclusiv Melodii și Cadouri de ultim moment.
- Harta site-ului, indexarea, datele reale, comenzile, migrațiile.
- Lovable Cloud și Lovable AI rămân oprite. Fără sistem nou de administrare a conținutului, fără publicare.

## Adrese

| Pagină | Română | Engleză |
| --- | --- | --- |
| Pagina principală a Jurnalului | `/jurnal` | `/en/journal` |
| Articol | `/jurnal/<nume-articol>` | `/en/journal/<article-name>` |

Numele articolelor sunt scrise natural în fiecare limbă, nu traduse mecanic, pentru căutări locale relevante.

## Pagina principală a Jurnalului

1. Hero cinematic: supratitlu „Jurnalul Cutiuței”, titlu „Dintr-o rotire începe o poveste.”, text scurt și două acțiuni: „Citește povestea recomandată” și „Explorează temele”. Cadru cu o cutiuță reală, capac întredeschis, lumină caldă pe lemn; decupaj separat, gândit pentru ecran vertical, pe telefon.
2. Articol recomandat: imagine lată, temă, titlu, rezumat, timp de lectură calculat din text. La lansare, o poveste de model.
3. Explorează pe teme, fiecare cu descriere și imagine proprie:
   - Poveștile cutiuțelor
   - Din atelier
   - Cum folosești magazinul
   - Colecții și noutăți (apare doar dacă are conținut confirmat)
4. Ultimele articole: pe ecran mare, grilă editorială cu o coloană discretă „Explorează după model”; pe telefon, o singură coloană și scurtături către teme.
5. Fără cifre de popularitate, fără teme goale afișate ca active, fără butoane care nu fac nimic.

## Conținut

Catalogul are zece modele publice; am verificat numele și melodiile din datele magazinului: Harry Potter (Hedwig's Theme), Winter Is Coming (Game of Thrones — Main Theme), Pisicuță și Lună (La Vie en Rose), Halloween (This Is Halloween), You Are My Sunshine, One Ring (In Dreams), I Solemnly Swear (Hedwig's Theme), Zâna Pădurii Fermecate (A Thousand Years), Pirații Caraibilor (He's a Pirate), Best Dad in the Galaxy (Imperial March). Înainte de scriere, le confrunt și cu paginile publice de produs.

Șase articole complete, RO și EN:

| Temă | Articol | Trimite către |
| --- | --- | --- |
| Poveștile cutiuțelor | Winter Is Coming — gravura și atmosfera ediției | pagina modelului |
| Poveștile cutiuțelor | Pisicuță și Lună — ilustrația de pe capac și detaliile obiectului | pagina modelului |
| Poveștile cutiuțelor | You Are My Sunshine — ideea de dar și cui i se potrivește | pagina modelului |
| Cum folosești magazinul | Ce poți alege în Atelierul de personalizare | Atelierul |
| Cum folosești magazinul | Cum alegi un easybox și unde vezi termenul | opțiunile de livrare |
| Din atelier | Cât de mică e, de fapt, o cutiuță muzicală? | catalogul sau modelul măsurat |

Celelalte șapte modele primesc ciorne individuale (unghi, fotografii necesare, surse, legătură finală), păstrate într-un tabel editorial, nu afișate ca articole publicate.

Reguli de scriere:
- Fiecare poveste are subiect și fotografii proprii; fără același text cu alt nume.
- Fără licențe, origini ale ilustrațiilor, povești ale clienților, stocuri sau termene inventate.
- Funcțiile magazinului sunt descrise doar după verificarea lor în fluxul public; ce e doar previzualizare se spune ca atare.
- Subiectele nu repetă cele patru articole existente de la `/articole` (alegerea cadoului mic, pauza fără ecrane, cum prinde viață melodia, alegerea fotografiei).
- Tot ce nu pot confirma intră într-o listă „de validat”, nu în text.

## Pagina unui articol

1. Calea de navigare, tema, titlul, introducerea, data reală, imaginea proprie articolului. Autorul apare doar dacă îl stabilești.
2. Ideea principală în primele rânduri, subtitluri descriptive, paragrafe scurte, fotografii cu legendă, cuprins doar unde ajută.
3. „Distribuie” și „Copiază linkul”, cu confirmare vizibilă și anunțată cititoarelor de ecran; funcționează în previzualizare fără servicii externe.
4. O singură acțiune finală, potrivită subiectului („Vezi cutiuța”, „Descoperă Atelierul”, „Vezi opțiunile de livrare”), apoi cel mult două articole înrudite.
5. Comutator RO/EN care duce la același articol în cealaltă limbă.

## Direcția de design

- Identitatea existentă: logo, Cormorant Garamond pentru titluri, Inter pentru text, aur, ambră, lemn.
- Contrast între hero întunecat, cinematic, și corpul articolului pe tonuri de hârtie caldă.
- Fiecare poveste de model își construiește atmosfera din culoare, lumină și detaliu, nu din efecte grele.
- Fotografia de produs rămâne fidelă: lemn, dimensiuni și mecanism reale, fără accesorii inventate.
- Efecte moderne folosite cu măsură: apariții line la derulare, adâncime subtilă în hero, indicator de progres la citire; toate se opresc pentru cine a ales mișcare redusă.
- Fără pornire automată, fără ecran de introducere, fără sunet automat, fără video greu în hero.

## Imagini

- Prioritate: fotografiile reale existente ale modelelor.
- Fotografiile care lipsesc (cutiuța în palmă, mecanismul în detaliu, cadrul vertical pentru hero) intră într-o listă pe care ți-o predau.
- Imaginile generate nu se folosesc pentru produs în Jurnal fără acordul tău; dacă le aprobi, sunt marcate ca ilustrative. Fundalurile fără produs pot fi desenate în cod.

## Toate dispozitivele

- Verificare la 320, 390 și 1440 px; text lizibil fără mărire, butoane ușor de atins, contrast, focus vizibil, navigare completă din tastatură.
- Imagini pe mărimea ecranului, cu spațiu rezervat, încărcate târziu sub primul ecran.

## SEO, pregătit pentru Codex

- Pentru fiecare articol: intenție de căutare distinctă, titlu, descriere, nume de adresă, rezumat, text alternativ, imagine și text de distribuire proprii.
- Perechi RO/EN cu trimitere reciprocă între limbi și adresă canonică proprie.
- Date structurate de tip articol de blog și cale de navigare, doar pentru ce se vede pe pagină.
- Hartă subiect → articol → produs sau serviciu → articole înrudite. Pagina de produs rămâne pentru cumpărare, povestea pentru descoperire, ghidul pentru alegerea cadoului.
- Răspunsuri clare și diferențe reale între modele, fără liste de variații de cuvinte-cheie.
- În draft, totul rămâne ascuns de Google. Harta site-ului, indexarea, legăturile din magazin și măsurătorile rămân la Codex, după aprobare.

## Etape

0. Audit: modelele și paginile reale, Atelierul, fluxul easybox, articolele existente, mecanismul RO/EN, fotografiile disponibile.
1. Fundația: structura conținutului bilingv, cele patru adrese, antet și subsol proprii Jurnalului, ascunderea de Google.
2. Șablonul de articol și primul articol complet (Winter Is Coming), RO și EN — ți-l arăt pentru direcție.
3. Pagina principală a Jurnalului.
4. Celelalte cinci articole, RO și EN.
5. Tabelul editorial pentru celelalte șapte modele și harta legăturilor.
6. SEO pe perechile RO/EN.
7. Verificare pe telefon și ecran mare, accesibilitate, capturi.
8. Predare: lista fișierelor, tabelul editorial, harta legăturilor, metadatele, lista „de validat”, separat ce funcționează, ce e doar machetă și ce rămâne la Codex.

## Detalii tehnice

- Cod izolat: `src/features/journal/` (componente, conținut, logică) și patru fișiere noi de rută: `src/routes/jurnal.index.tsx`, `src/routes/jurnal.$slug.tsx`, plus echivalentele `/en/journal`. Primul pas din audit verifică modul în care magazinul servește adresele `/en` (`src/server/storefront-document-cache.ts`, `src/lib/store-languages.ts`), fiindcă azi `src/routes` nu conține fișiere `en`.
- Conținutul stă în fișiere de date tipizate, RO și EN, după modelul `src/data/editorial-articles.ts`; fără D1, fără migrații, fără endpointuri noi.
- Niciun fișier existent nu se modifică în etapa de design. Adăugările în `src/lib/store-languages.ts`, harta site-ului și `src/lib/seo-head.ts` se documentează pentru Codex și se fac doar la lansare.
- Distribuirea refolosește tiparul din `src/components/site/ProductShare.tsx` și `src/lib/native-product-share.ts`.
- `noindex` pe toate rutele Jurnalului; canonical, hreflang, Open Graph și JSON-LD `BlogPosting` + `BreadcrumbList` pregătite în `head()`.
- Teste pentru logica proprie (timp de lectură, perechi RO/EN, articole înrudite, o singură acțiune finală per articol). Înainte de predare: `npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry`.
- Note de predare în `docs/AGENT_HANDOFF.md`, în draft.

## De știut

- Două drafturi sunt deja deschise; al treilea rămâne independent de ele și nu le preia modificările.
- Căutarea, filtrele avansate și arhivele pe luni nu intră în această etapă; dacă le pregătesc vizual, le marchez separat pentru Codex.
- Lansarea (legături din meniu, harta site-ului, indexare) se face doar după aprobarea ta separată.
