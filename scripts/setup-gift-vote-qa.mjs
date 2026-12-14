import { readFileSync, readdirSync, writeFileSync } from "node:fs";
import { execFileSync } from "node:child_process";
import { DatabaseSync } from "node:sqlite";
import { randomUUID, randomBytes, createHash } from "node:crypto";
const built = "/tmp/cutiuta-security-built-gift-vote/server/wrangler.json";
const target = JSON.parse(readFileSync(built, "utf8"));
if (
  target.vars?.APP_ENV !== "local" ||
  target.routes?.length ||
  target.triggers?.crons?.length ||
  target.d1_databases?.some((v) => v.database_id !== "00000000-0000-0000-0000-000000000001")
)
  throw Error("Only the disposable local security-stage configuration is allowed.");
execFileSync(
  process.execPath,
  [
    "node_modules/wrangler/bin/wrangler.js",
    "d1",
    "execute",
    "DB",
    "--local",
    "--persist-to=/tmp/cutiuta-security-gift-vote/state",
    "--config=" + built,
    "--command=PRAGMA foreign_keys=ON",
  ],
  { stdio: "pipe" },
);
const dir = "/tmp/cutiuta-security-gift-vote/state/v3/d1/miniflare-D1DatabaseObject";
const dbfile = dir + "/" + readdirSync(dir).find((f) => f.endsWith(".sqlite"));
const db = new DatabaseSync(dbfile);
db.exec("PRAGMA foreign_keys=ON");
const files = readdirSync("cloudflare/d1/migrations")
  .filter((f) => f.endsWith(".sql"))
  .sort();
if (!db.prepare("SELECT 1 FROM sqlite_master WHERE name='orders'").get()) {
  for (const f of files.filter((f) => f < "0019"))
    db.exec(readFileSync("cloudflare/d1/migrations/" + f, "utf8"));
  for (const f of ["0001_music_boxes.sql", "0002_vinted_catalog.sql", "0003_vinted_prices.sql"])
    db.exec(readFileSync("cloudflare/d1/seed/" + f, "utf8"));
  for (const f of files.filter((f) => f >= "0019"))
    db.exec(readFileSync("cloudflare/d1/migrations/" + f, "utf8"));
  db.exec(readFileSync("cloudflare/d1/seed/0004_extra_magic.sql", "utf8"));
  db.exec(
    "UPDATE products SET status='active',published_at=COALESCE(published_at,strftime('%Y-%m-%dT%H:%M:%fZ','now')) WHERE slug IN('kitten','sunshine','halloween','hp-keeper','got-winter'); UPDATE shipping_policy_configs SET validation_status='verified',use_live_quotes=0,standard_price_bani=1900,free_over_bani=30000 WHERE code='RO_STANDARD';",
  );
}
const currentSchema = Number(
  db.prepare("SELECT value FROM schema_metadata WHERE key='schema_version'").get().value,
);
for (const f of files.filter((f) => Number(f.slice(0, 4)) > currentSchema))
  db.exec(readFileSync("cloudflare/d1/migrations/" + f, "utf8"));
const cookie = randomBytes(32).toString("hex"),
  key = randomBytes(32).toString("base64");
db.exec(
  "INSERT OR IGNORE INTO admin_users(id,external_subject,email,display_name,status,onboarding_status) VALUES('gift-vote-qa','gift-vote-qa','qa@example.test','Admin QA','active','complete'); INSERT OR IGNORE INTO admin_user_roles(admin_user_id,role_id) VALUES('gift-vote-qa','role_owner'); INSERT OR IGNORE INTO admin_password_credentials(admin_user_id,password_hash,password_salt,algorithm,iterations,must_change_password) SELECT 'gift-vote-qa',password_hash,password_salt,algorithm,iterations,0 FROM admin_password_credentials LIMIT 1;",
);
db.prepare(
  "INSERT INTO admin_sessions(id,admin_user_id,token_hash,password_version,expires_at,idle_expires_at) SELECT ?,'gift-vote-qa',?,password_version,datetime('now','+2 hours'),datetime('now','+2 hours') FROM admin_password_credentials WHERE admin_user_id='gift-vote-qa'",
).run(randomUUID(), createHash("sha256").update(cookie).digest("base64"));
db.prepare(
  "INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('commerce.checkout',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
).run(JSON.stringify({ invoiceProvider: "none", cartRetentionHours: 72 }));
db.prepare(
  "INSERT OR REPLACE INTO operational_settings(key,value_json,updated_at) VALUES('email.settings',?,strftime('%Y-%m-%dT%H:%M:%fZ','now'))",
).run(JSON.stringify({ customerEmailsEnabled: false }));
const config = "/tmp/cutiuta-security-built-gift-vote/server/wrangler.json";
const c = JSON.parse(readFileSync(config, "utf8"));
c.vars = { ...c.vars, PUBLIC_SITE_URL: "http://127.0.0.1:8091", INTEGRATION_ENCRYPTION_KEY: key };
c.queues = {};
writeFileSync(config, JSON.stringify(c), { mode: 0o600 });
writeFileSync(
  "/tmp/cutiuta-security-gift-vote/qa-private.json",
  JSON.stringify({ db: dbfile, cookie, key }),
  { mode: 0o600 },
);
console.log(
  "Disposable local current schema, fixture catalog, three draft slots, owner session and no transports configured. Foreign key issues:",
  db.prepare("PRAGMA foreign_key_check").all().length,
);
db.close();
