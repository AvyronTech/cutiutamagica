# Cutiuța Magică - reguli de lucru

Acest repository este produsul comercial independent Cutiuța Magică. Lovable, Claude și ceilalți agenți trebuie să respecte regulile de mai jos.

## Arhitectură

- Păstrează frontendul, Worker API, D1, R2, KV, secretele și deploymentul separate de AVYRON OS.
- AVYRON este doar o integrare opțională, asincronă, prin API/webhook autentificat. Magazinul trebuie să funcționeze complet când AVYRON este indisponibil.
- Keep commerce sessions on Cloudflare; do not register Lovable Cloud session middleware or add Lovable AI calls, because the owner requires those services to stay disabled.
- Keep editor-only bindings and entry in `src/preview`, selected only during Vite serve; production builds must retain the original Cloudflare Worker and configuration to prevent local data or adapters reaching production.
- Folosește Cloudflare D1 pentru date relaționale și metadate, R2 pentru fișiere, iar KV numai pentru date efemere sau cache justificat.
- Migrațiile D1 sunt append-only. Nu modifica o migrare deja aplicată; adaugă una nouă.

## Securitate și acțiuni externe

- Nu stoca parole, API keys, refresh tokens sau service tokens în clar în D1, cod ori frontend. Folosește Cloudflare secrets sau stocarea criptată existentă.
- Orice publicare socială, unfollow, plată, anulare, ștergere, schimbare DNS ori integrare live necesită aprobarea explicită a unui administrator.
- Agenții AI pot analiza și crea drafturi; acțiunile externe rămân într-o coadă de aprobare și trebuie să fie idempotente și auditate.
- PWA nu cachează pagini administrative, răspunsuri API sau date personale. Nu persista parola ori sesiunea în localStorage.

## Livrare

- Nu face push, merge, deploy, modificări DNS sau activări cu cost fără cerere explicită în conversația curentă.
- Dacă administratorul cere mai multe modificări într-un lot, păstrează rafinările cumulativ în ramura de lucru și preview; cere aprobarea publicării doar dacă lipsește, când administratorul încheie lotul, iar verificările sunt finalizate.
- Nu forța istoricul Git și nu elimina modificări existente. Lucrează cu schimbările Lovable/Claude deja prezente.
- Înainte de predare rulează `npm run typecheck`, `npm test`, `npm run lint`, `npm run build` și `npm run cf:deploy:dry` când mediul permite.
- Verifică desktop și mobil pentru autentificare, dashboard, catalog, coș și fluxurile modificate.

## Colaborare Codex, Lovable și Claude

- Ramura de referință pentru aplicația Cloudflare este `codex/cutiuta-cloudflare-final`. Orice agent pornește o ramură scurtă din această ramură și deschide un pull request înapoi către ea.
- Nu înlocui infrastructura Cloudflare cu Supabase, Firebase sau un alt backend fără o decizie arhitecturală explicită și aprobată. Integrarea unui serviciu extern trebuie să fie izolată și opțională.
- Înainte de lucru, citește `AGENTS.md` și `docs/AGENT_HANDOFF.md`, apoi verifică ramura, starea Git și diferențele față de ramura de referință.
- Citește `docs/PROJECT_CONTINUITY.md` pentru harta surselor de adevăr, stările de livrare și pașii de sincronizare; folosește `docs/PROJECT_GLOSSARY.md` pentru termenii din produs și `docs/brand/AVYRON_LOGO_USAGE.md` când apare marca AVYRON. Dacă documentele diferă de cod sau de starea live, verifică sursa curentă și actualizează documentul înainte de predare.
- Lovable și Claude livrează prin pull request. Nu editează direct producția, nu fac force-push și nu rescriu migrațiile D1 existente.
- Un handoff include: scopul, fișierele modificate, migrațiile adăugate, verificările rulate, capturi desktop/mobil pentru schimbări vizuale și orice configurare externă rămasă.

## Folosirea LLM-urilor interne

- Înainte ca Codex să transfere o sarcină editorială repetitivă spre Studio AI, verifică disponibilitatea reală prin `npm run ai:runner -- --check` pentru runnerul local și prin heartbeat recent în `/admin/ai`. Un profil D1 sau un binding Cloudflare nu este o probă de generare funcțională.
- Folosește întâi datele verificate din D1, documentația produsului și scripturile deterministe. Studio AI poate pregăti ciorne pentru scopurile acceptate în formular; Codex verifică datele și folosește numai materialele aprobate. Nu introduce date personale, secrete, plăți ori instrucțiuni privilegiate în prompturi.
- Nu porni un model, serviciu cu cost, integrare live ori flux automat nou doar pentru a economisi apeluri Codex. Separă bugetul și starea fiecărui furnizor; păstrează aprobarea umană pentru acțiuni externe.
