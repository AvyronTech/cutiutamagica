# Rafinarea fișelor de produs și a detaliilor Extra Magie

22 decembrie 2026. Ramură `codex/product-extra-magic-refinement-20261222`, bază `f545805`, ramura de referință `codex/cutiuta-cloudflare-final`. Modificări locale, fără publicare.

## Implementare

- Fișa produsului elimină enumerarea suplimentară de deasupra playerului și eticheta melodiei suprapusă peste fotografie. Melodia, mecanismul și dimensiunile înregistrate rămân vizibile în detaliile produsului. Datele structurate pentru opțiuni păstrează mecanismul existent.
- Secțiunea Adaugă Extra Magie folosește titluri serif și descrieri sans-serif compacte în RO/EN. Parfumul și ambalajul au texte proprii. Felicitarea personalizată deschide configuratorul existent cu produsul selectat. Ultimele două poziții sunt corpul din lemn fără mecanism și mecanismul fără corp. Selectorul folosește Cutiuțe, inclusiv în bara mobilă.
- Disponibilitatea componentelor ia în calcul și selecțiile deja existente în coș. Checkoutul validează și rezervă stocul în fluxul existent; prețurile nu au fost modificate.
- Contul clientului și fișa administrativă afișează liniile istorice cu cantități, totaluri și numerele exemplarelor asociate. Procesarea prioritară este indicată o dată pe comandă. Proiecția de date returnează doar identificatorul serviciului și indicii salvați, fără referințe la fișiere sau date de producție private.

## Inventar și migrare

Migrarea aditivă `0158_falling_in_love_extra_components.sql` înregistrează cele două componente și rețetele pentru Can’t Help Falling in Love. Stocul inițial este zero. Citirea D1 de producție a confirmat că materialele celor cinci modele anterioare aveau stoc fizic și rezervat zero, iar modelul Can’t Help Falling in Love nu avea încă rețetele. Cantitățile reale și eventuala demontare din stocul produselor complete necesită precizarea administratorului. Nu s-au introdus cantități fictive în producție, nu s-a modificat inventarul produselor complete.

## Verificări

- Cele șase produse cumpărabile din producție au răspuns HTTP 200 și afișau deja cardul Magic Express. Funcționarea a fost verificată din nou în preview.
- Chrome desktop 1440 px RO, WebKit mobil 390 px EN, Chrome 320 px RO: 13 scenarii pentru cele șase modele, cu stoc sintetic. Verificate fonturile distincte, eliminarea suprapunerii și a enumerării, cardul Magic Express, lipsa depășirilor orizontale, selecția separată a componentelor și persistența în coș. Contul clientului a fost verificat pe desktop RO și mobil EN cu răspunsuri simulate, iar configuratorul de felicitări cu modelul preselectat.
- 37/37 teste pentru acces client, repository admin, coș și date structurate; 15/15 teste checkout Extra Magie. Testul nou verifică stoc zero, disponibilitate după actualizarea stocului sintetic, rezervări distincte și snapshoturi pe exemplar pentru modelul nou. Au trecut typecheck, lint (un avertisment preexistent în `CarrierMark.tsx`), scanarea locală de securitate și buildul de producție / deploy dry-run.
- Suite completă: **1082/1082 teste în 146 fișiere**. Smoke desktop și mobil pentru autentificare, dashboard, catalog și coș, plus selectorul fix pe mobil RO/EN la 320 și 390 px, trecute.
- Capturi și loguri locale în `.local-artifacts/product-extra-magic-refinement/`. Preview izolat: `http://127.0.0.1:8202/produs-cutiuta-muzicala-pisicuta-si-luna`, cu stoc de test pentru componente. Nicio comandă, plată sau factură reală.
