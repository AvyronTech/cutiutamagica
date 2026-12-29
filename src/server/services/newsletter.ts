import {
  pageSize,
  type NewsletterSearch,
  type Preference,
  type PreferenceAction,
  type SubscriberState,
} from "@/lib/newsletter";
import { reviewFailure } from "../review-error";

async function lookup(db: D1Database, id: string) {
  const row = await db
    .prepare(
      `SELECT c.id customerId,lower(trim(a.email)) email,
 json_extract(c.metadata_json,'$.newsletterPrompt') reminder,
 n.status,n.updated_at changed,n.consent_event_id eventId
 FROM review_accounts a JOIN customers c ON c.id=a.customer_id
 LEFT JOIN newsletter_subscribers n ON n.email_normalized=lower(trim(a.email))
 WHERE a.id=?1 AND a.status='active' AND c.email_normalized=lower(trim(a.email))`,
    )
    .bind(id)
    .first<{
      customerId: string;
      email: string;
      reminder: string | null;
      status: SubscriberState | null;
      changed: string | null;
      eventId: string | null;
    }>();
  if (!row) throw reviewFailure("Profilul nu poate fi verificat. Reconectează-te.", 409);
  const preference: Preference = {
    accountId: id,
    status: row.status ?? "none",
    revision: row.eventId ?? row.changed ?? row.reminder ?? "",
    prompt:
      !row.status &&
      (!row.reminder || (row.reminder !== "declined" && row.reminder <= new Date().toISOString())),
  };
  return { row, preference };
}
export async function newsletterPreference(db: D1Database, id: string) {
  return (await lookup(db, id)).preference;
}
export async function savePreference(
  db: D1Database,
  id: string,
  action: PreferenceAction,
  revision: string,
  emailHash: string,
) {
  const { row, preference } = await lookup(db, id);
  const now = new Date().toISOString();
  const blocked = row.status === "bounced" || row.status === "complained";
  if (blocked) throw reviewFailure("Abonarea este indisponibilă pentru această adresă.", 409);
  if (revision !== preference.revision) return preference;
  if (action === "decline" || action === "later") {
    if (preference.prompt)
      await db
        .prepare(
          `UPDATE customers SET metadata_json=json_set(COALESCE(metadata_json,'{}'),'$.newsletterPrompt',?2),updated_at=?3 WHERE id=?1 AND coalesce(json_extract(metadata_json,'$.newsletterPrompt'),'')=?4`,
        )
        .bind(
          row.customerId,
          action === "later" ? new Date(Date.now() + 30 * 86400000).toISOString() : "declined",
          now,
          revision,
        )
        .run();
  } else {
    const enable = action === "subscribe";
    if (enable ? row.status === "active" : row.status !== "active" && row.status !== "pending")
      return preference;
    const event = crypto.randomUUID();
    // Only the transaction that still sees the client's revision may record consent.
    await db.batch([
      db
        .prepare(
          `INSERT INTO consent_events (id,customer_id,subject_email_hash,purpose,channel,state,policy_version,source,occurred_at)
 SELECT ?1,c.id,?2,'newsletter','email',?3,'newsletter-v1','customer_account',?4 FROM customers c
 LEFT JOIN newsletter_subscribers n ON n.email_normalized=?5
 WHERE c.id=?6 AND c.email_normalized=?5 AND coalesce(n.status,'none')=?7
 AND coalesce(n.consent_event_id,n.updated_at,json_extract(c.metadata_json,'$.newsletterPrompt'),'')=?8`,
        )
        .bind(
          event,
          emailHash,
          enable ? "granted" : "withdrawn",
          now,
          row.email,
          row.customerId,
          preference.status,
          revision,
        ),
      enable
        ? db
            .prepare(
              `INSERT INTO newsletter_subscribers(id,customer_id,email,email_normalized,status,consent_event_id,confirmed_at,source,created_at,updated_at)
 SELECT ?1,customer_id,?2,?2,'active',id,?3,'customer_account',?3,?3 FROM consent_events WHERE id=?4
 ON CONFLICT(email_normalized) DO UPDATE SET customer_id=excluded.customer_id,status='active',consent_event_id=excluded.consent_event_id,confirmed_at=?3,unsubscribed_at=NULL,confirmation_token_hash=NULL,source='customer_account',updated_at=?3 WHERE newsletter_subscribers.status IN ('pending','unsubscribed')`,
            )
            .bind(crypto.randomUUID(), row.email, now, event)
        : db
            .prepare(
              `UPDATE newsletter_subscribers SET status='unsubscribed',unsubscribed_at=?1,updated_at=?1,confirmation_token_hash=NULL,consent_event_id=?2 WHERE email_normalized=?3 AND status IN ('active','pending') AND EXISTS(SELECT 1 FROM consent_events WHERE id=?2)`,
            )
            .bind(now, event, row.email),
    ]);
  }
  return newsletterPreference(db, id);
}

export async function subscribers(db: D1Database, { filter, page, search }: NewsletterSearch) {
  const where = `FROM newsletter_subscribers n LEFT JOIN customers c ON c.id=n.customer_id
 WHERE (?1='all' OR n.status=?1 OR (?1='blocked' AND n.status IN ('bounced','complained')))
 AND (?2='' OR instr(lower(n.email_normalized),?2)>0 OR instr(lower(coalesce(c.full_name,'')),?2)>0)`;
  const term = search.toLowerCase();
  const [totals, count, records] = await db.batch([
    db.prepare(`SELECT count(*) AS total,count(CASE WHEN status='pending' THEN 1 END) pending,
 count(CASE WHEN status='active' THEN 1 END) active,count(CASE WHEN status='unsubscribed' THEN 1 END) unsubscribed,
 count(CASE WHEN status IN('bounced','complained') THEN 1 END) blocked,
 (SELECT count(*) FROM newsletter_campaigns WHERE status IN ('approved','scheduled','sending')) campaigns FROM newsletter_subscribers`),
    db.prepare("SELECT count(*) n " + where).bind(filter, term),
    db
      .prepare(
        `SELECT n.id,n.email,n.status,n.source,n.created_at created,n.confirmed_at confirmed,n.unsubscribed_at withdrawn,n.updated_at updated,c.full_name name,
 (SELECT policy_version FROM consent_events e WHERE e.id=n.consent_event_id AND e.state='granted' AND e.purpose='newsletter' AND e.channel='email') policy ${where}
 ORDER BY n.updated_at DESC,n.id LIMIT ?3 OFFSET ?4`,
      )
      .bind(filter, term, pageSize, (page - 1) * pageSize),
  ]);
  return {
    totals: totals.results[0] as Record<string, number>,
    count: (count.results[0] as { n: number }).n,
    rows: records.results as {
      id: string;
      email: string;
      status: SubscriberState;
      name: string | null;
      source: string;
      created: string;
      confirmed: string | null;
      withdrawn: string | null;
      updated: string;
      policy: string | null;
    }[],
  };
}
