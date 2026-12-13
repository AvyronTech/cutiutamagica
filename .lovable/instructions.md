# Instrucțiuni Lovable

Cutiuța Magică este o aplicație comercială Cloudflare, nu un proiect Supabase. Citește `AGENTS.md` și `docs/AGENT_HANDOFF.md` înainte de modificări. Livrează schimbările vizuale printr-o ramură pornită din `codex/cutiuta-cloudflare-final` și un pull request către aceeași ramură. Nu șterge Worker API, migrațiile D1, R2, KV, checkoutul sau dashboardul.

Sincronizarea de citire a proiectului urmărește `codex/cutiuta-cloudflare-final`. Pentru orice editare, creează mai întâi o ramură sau un draft și livrează PR; nu comite direct în ramura de referință. Domeniul oficial este `https://cutiutamagica.eu/`, cu infrastructura Cloudflare proprie. Nu schimba DNS-ul către Lovable. Reguli pentru canonicalizare, erori, offline, securitate și DNSSEC: `docs/security/2026-12-13-domain-errors.md`; distinge întotdeauna previzualizarea de publicarea în producție.
