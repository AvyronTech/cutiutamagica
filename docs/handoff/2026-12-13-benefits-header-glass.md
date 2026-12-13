# CTA-uri corecte, upbar de poveste și meniu cu sticlă discretă

Bază `0a540ff`, ramură `codex/landing-benefits-header-glass`.

## Cerința curentă

- Calendarul cadourilor: „Creează-ți contul” → `/cont`, accesul existent la cont și calendar.
- Magic Rewards: „Către Magic Star” → `/magic-rewards`, pagina existentă a programului. Sunt corectate împreună eticheta și destinația; nu se schimbă numele programului, beneficiile sau regulile de cont.
- Această asociere înlocuiește asocierea inversată descrisă în handofful CTA din aceeași zi. Nu reintroduceți Calendar → Magic Star din documentația istorică.

## Aspect comun desktop/mobil

Upbarul reutilizează desenul SVG existent și adaugă un motiv vectorial repetat de lună, stele, note muzicale și cutiuță. Repetarea păstrează simbolurile vizibile în decupajul mobil; masca acoperă acum aproape toată lățimea. ID-ul patternului folosește `useId` pentru consistență SSR/hidratare; ornamentul este decorativ, fără focus sau interacțiuni. Declarațiile duplicate de opacitate au fost consolidate. Fără imagini noi ori animații continue.

Meniul păstrează fotografia atelierului, ordinea legăturilor, funcțiile și geometria. Are reflexii statice din gradienți, margini luminoase și umbre interioare; transparență și blur limitat la suprafața meniului când sunt suportate. Efectul este vizibil și la scrollY nemodificat. Profilul minimal și preferința de transparență redusă păstrează reflexiile statice, cu fundal opac și fără backdrop-filter. Nu se estompează întreaga pagină și nu se adaugă un renderer/animație GPU.

Zona legăturilor are un strat suplimentar difuz: păstrează lizibilitatea în WebKit chiar când blurul compus lasă să se distingă textul paginii din spate. Reflexiile și filtrul rămân păstrate; nu se utilizează detectare de user-agent.

## Verificare și livrare

`npm run typecheck`, `npm test`, `npm run lint`, `npm run build`, `npm run cf:deploy:dry`. Regresia `scripts/test-landing-menu.mjs` verifică CTA-urile prin navigare efectivă, ornamentul SVG, aspectul meniului fără scroll, Escape/restaurarea focusului, închiderea prin click exterior, lipsa depășirilor și a erorilor JS. Cazuri: desktop 1440, mobil 390, EN 320, profil minimal, WebKit mobil. Variabile: `STOREFRONT_PREVIEW`, `CONTROL_CASES`, executabile Playwright; rezultate/capturi în `.local-artifacts/landing-menu-glass/`.

Fără migrări, modificări comerciale, costuri externe ori trimiteri reale de mesaje/comenzi. Rezultatele efective, CI și versiunea publicată se confirmă în receipt-ul PR-ului. Rollback prin versiunea Worker anterioară, fără restaurare DB.
