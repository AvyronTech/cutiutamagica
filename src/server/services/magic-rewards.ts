import { sendEmail } from "@/server/integrations/resend";
import { listPublicCatalog } from "@/server/db/catalog.repository";
import { productPath } from "@/lib/product-url";
import type { CommerceEnv } from "@/server/integrations/provider-runtime";

export class CustomerRewardError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "CustomerRewardError";
  }
}

type Program = {
  enabled: number;
  redemption_threshold: number;
  reward_bani: number;
  reward_valid_days: number;
  terms_version: string;
};

export type MagicRewardActivity = {
  code: string;
  name: string;
  description: string;
  stars: number;
  cadence: "once" | "per_event" | "daily" | "yearly";
  periodLimit: number;
  enabled: boolean;
  automatic: boolean;
  customerVisible: boolean;
};

export type MagicRewardsDashboard = {
  program: {
    enabled: boolean;
    redemptionThreshold: number;
    rewardBani: number;
    rewardValidDays: number;
    termsVersion: string;
  };
  account: { availableStars: number; lifetimeStars: number; redeemedStars: number };
  activities: MagicRewardActivity[];
  birthday: { month: number; day: number } | null;
  rewardEmailEnabled: boolean;
  ledger: Array<Record<string, string | number | null>>;
  rewards: Array<Record<string, string | number | null>>;
  profile: { preferences: Record<string, unknown>; completed: boolean } | null;
  calendar: Array<Record<string, string | number | boolean | number[] | null>>;
};

type ActivityRow = {
  code: string;
  name: string;
  description: string;
  stars: number;
  cadence: MagicRewardActivity["cadence"];
  period_limit: number;
  enabled: number;
  automatic: number;
  customer_visible: number;
};

function publicActivity(row: ActivityRow): MagicRewardActivity {
  return {
    code: row.code,
    name: row.name,
    description: row.description,
    stars: Number(row.stars),
    cadence: row.cadence,
    periodLimit: Number(row.period_limit),
    enabled: Number(row.enabled) === 1,
    automatic: Number(row.automatic) === 1,
    customerVisible: Number(row.customer_visible) === 1,
  };
}

export async function listMagicRewardActivities(
  db: D1Database,
  customerVisibleOnly = false,
): Promise<MagicRewardActivity[]> {
  const rows = await db
    .prepare(
      `SELECT code,name,description,stars,cadence,period_limit,enabled,automatic,customer_visible
       FROM magic_reward_activities
       WHERE code!='first_calendar_event' AND (?1=0 OR customer_visible=1)
       ORDER BY sort_order,code`,
    )
    .bind(customerVisibleOnly ? 1 : 0)
    .all<ActivityRow>();
  return rows.results.map(publicActivity);
}

export async function awardMagicRewardActivity(
  db: D1Database,
  input: {
    accountId: string;
    activityCode: string;
    sourceType: string;
    sourceId: string;
    metadata?: Record<string, unknown>;
    stars?: number;
    now?: Date;
  },
) {
  const activity = await db
    .prepare(
      `SELECT code,name,description,stars,cadence,period_limit,enabled,automatic,customer_visible
       FROM magic_reward_activities WHERE code=?1
         AND EXISTS (SELECT 1 FROM magic_rewards_program WHERE code='magic_stars' AND enabled=1)`,
    )
    .bind(input.activityCode)
    .first<ActivityRow>();
  if (!activity || !activity.enabled || Number(activity.stars) <= 0)
    return { awarded: false, stars: 0, limitReached: false };

  const stars = input.stars ?? Number(activity.stars);
  if (!Number.isInteger(stars) || stars < 1 || stars > 100)
    return { awarded: false, stars: 0, limitReached: false };
  const today = bucharestDate(input.now);
  const periodKey =
    activity.cadence === "once"
      ? "lifetime"
      : activity.cadence === "yearly"
        ? today.slice(0, 4)
        : activity.cadence === "daily"
          ? today
          : `event:${input.sourceId}`;
  const periodLimit =
    activity.cadence === "per_event" ? 1 : Math.max(1, Number(activity.period_limit));
  const result = await db
    .prepare(
      `INSERT OR IGNORE INTO magic_reward_activity_events(
         id,review_account_id,activity_code,source_type,source_id,period_key,period_slot,stars,metadata_json
       )
       SELECT ?1,?2,?3,?4,?5,?6,COALESCE(MAX(period_slot),0)+1,?7,?8
       FROM magic_reward_activity_events
       WHERE review_account_id=?2 AND activity_code=?3 AND period_key=?6
       HAVING COUNT(*) < ?9`,
    )
    .bind(
      crypto.randomUUID(),
      input.accountId,
      input.activityCode,
      input.sourceType,
      input.sourceId,
      periodKey,
      stars,
      JSON.stringify(input.metadata ?? {}),
      periodLimit,
    )
    .run();
  const awarded = Number(result.meta.changes) === 1;
  if (awarded) return { awarded, stars, limitReached: false };
  const period = await db
    .prepare(
      `SELECT COUNT(*) AS count FROM magic_reward_activity_events
       WHERE review_account_id=?1 AND activity_code=?2 AND period_key=?3`,
    )
    .bind(input.accountId, input.activityCode, periodKey)
    .first<{ count: number }>();
  return { awarded, stars: 0, limitReached: (period?.count ?? 0) >= periodLimit };
}

async function program(db: D1Database): Promise<Program> {
  const row = await db
    .prepare("SELECT * FROM magic_rewards_program WHERE code='magic_stars'")
    .first<Program>();
  if (!row) throw new CustomerRewardError("Beneficiul nu este disponibil momentan.", 503);
  return row;
}

function rewardOwner(email: "o.customer_email" | "owner.email") {
  return `COALESCE(owner.account_subject,
    (SELECT linked.id FROM review_accounts linked WHERE linked.customer_id=owner.id),
    (SELECT guest.id FROM review_accounts guest WHERE lower(trim(guest.email))=lower(trim(${email}))
       ORDER BY guest.id LIMIT 1))`;
}

const deliveredAccountOrders = `
  FROM orders o
  LEFT JOIN customers owner ON owner.id=o.customer_id
  JOIN review_accounts a ON a.id=${rewardOwner("o.customer_email")}
  WHERE a.status='active' AND o.fulfillment_status='delivered' AND o.order_status!='cancelled'
    AND o.payment_status!='refunded'
    AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='delivery_refused')
    AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status NOT IN ('cancelled','rejected'))`;

export async function reconcileMagicStarsAccount(
  db: D1Database,
  account: { id: string; email: string },
) {
  const cfg = await program(db);
  await db
    .prepare(
      `INSERT INTO magic_star_accounts(review_account_id)
       VALUES(?1) ON CONFLICT(review_account_id) DO NOTHING`,
    )
    .bind(account.id)
    .run();
  if (!cfg.enabled) return;
  await awardMagicRewardActivity(db, {
    accountId: account.id,
    activityCode: "account_created",
    sourceType: "review_account",
    sourceId: account.id,
  });
  const delivered = await db
    .prepare(
      `SELECT o.id,o.order_number ${deliveredAccountOrders} AND a.id=?1
       AND NOT EXISTS(SELECT 1 FROM magic_reward_activity_events e
         WHERE e.review_account_id=a.id AND e.activity_code='order_delivered'
           AND e.source_type='order' AND e.source_id=o.id)`,
    )
    .bind(account.id)
    .all<{ id: string; order_number: string }>();
  for (const order of delivered.results) {
    await awardMagicRewardActivity(db, {
      accountId: account.id,
      activityCode: "order_delivered",
      sourceType: "order",
      sourceId: order.id,
      metadata: { orderNumber: order.order_number },
    });
  }
  const referrals = await db
    .prepare(
      `SELECT rr.id,rr.advocate_reward_stars
       FROM referral_redemptions rr
       JOIN referral_codes rc ON rc.id=rr.referral_code_id
       JOIN customers owner ON owner.id=rc.advocate_customer_id
       JOIN orders o ON o.id=rr.referred_order_id
       WHERE ${rewardOwner("owner.email")}=?1
         AND rr.status='qualified' AND rr.advocate_reward_kind='stars'
         AND o.fulfillment_status='delivered' AND o.order_status!='cancelled' AND o.payment_status!='refunded'
         AND NOT EXISTS(SELECT 1 FROM return_requests r WHERE r.order_id=o.id AND r.status NOT IN ('cancelled','rejected'))
         AND NOT EXISTS(SELECT 1 FROM order_tags t WHERE t.order_id=o.id AND t.tag='delivery_refused')`,
    )
    .bind(account.id)
    .all<{ id: string; advocate_reward_stars: number }>();
  for (const referral of referrals.results) {
    await awardMagicRewardActivity(db, {
      accountId: account.id,
      activityCode: "referral_completed",
      sourceType: "referral_redemption",
      sourceId: referral.id,
      stars: Number(referral.advocate_reward_stars),
    });
  }
  const reviews = await db
    .prepare(
      `SELECT id FROM product_reviews
       WHERE account_id=?1 AND status='approved'`,
    )
    .bind(account.id)
    .all<{ id: string }>();
  for (const review of reviews.results) {
    await awardMagicRewardActivity(db, {
      accountId: account.id,
      activityCode: "review_approved",
      sourceType: "product_review",
      sourceId: review.id,
    });
  }
  const profile = await db
    .prepare("SELECT completed FROM gift_profiles WHERE review_account_id=?1")
    .bind(account.id)
    .first<{ completed: number }>();
  if (Number(profile?.completed) === 1)
    await awardMagicRewardActivity(db, {
      accountId: account.id,
      activityCode: "gift_profile_completed",
      sourceType: "gift_profile",
      sourceId: account.id,
    });
  await awardBirthdayForAccount(db, account.id);
}

export async function awardMagicStarsForDeliveredOrder(db: D1Database, orderId: string) {
  const account = await db
    .prepare(`SELECT a.id,a.email ${deliveredAccountOrders} AND o.id=?1 LIMIT 1`)
    .bind(orderId)
    .first<{ id: string; email: string }>();
  if (account) await reconcileMagicStarsAccount(db, account);
}

/** Qualifying redemptions can be replayed safely; the existing activity event is unique. */
export async function awardMagicStarsForReferredOrder(db: D1Database, orderId: string) {
  const accounts = await db
    .prepare(
      `SELECT DISTINCT a.id,a.email FROM referral_redemptions rr
    JOIN referral_codes rc ON rc.id=rr.referral_code_id
    JOIN customers owner ON owner.id=rc.advocate_customer_id
    JOIN review_accounts a ON a.status='active' AND a.id=${rewardOwner("owner.email")}
    WHERE rr.referred_order_id=?1 AND rr.status='qualified'`,
    )
    .bind(orderId)
    .all<{ id: string; email: string }>();
  for (const account of accounts.results) await reconcileMagicStarsAccount(db, account);
}

export async function awardMagicStarsForApprovedReview(db: D1Database, reviewId: string) {
  const review = await db
    .prepare(
      `SELECT id,account_id FROM product_reviews
       WHERE id=?1 AND status='approved' AND account_id IS NOT NULL`,
    )
    .bind(reviewId)
    .first<{ id: string; account_id: string }>();
  if (!review) return { awarded: false, stars: 0, limitReached: false };
  return awardMagicRewardActivity(db, {
    accountId: review.account_id,
    activityCode: "review_approved",
    sourceType: "product_review",
    sourceId: review.id,
  });
}

export async function awardMagicStarsForShare(
  db: D1Database,
  input: { accountId: string; channel: string; productId: string; actionId: string },
) {
  return awardMagicRewardActivity(db, {
    accountId: input.accountId,
    activityCode: "social_share",
    sourceType: "product_share",
    sourceId: input.actionId,
    metadata: { channel: input.channel, productId: input.productId },
  });
}

export async function saveCustomerBirthday(
  db: D1Database,
  accountId: string,
  birthday: { month: number; day: number; year?: number | null } | null,
) {
  if (birthday) {
    const probe = new Date(0);
    probe.setUTCFullYear(birthday.year ?? 2024, birthday.month - 1, birthday.day);
    if (probe.getUTCMonth() !== birthday.month - 1 || probe.getUTCDate() !== birthday.day)
      throw new CustomerRewardError("Data aniversării nu este validă.", 400);
  }
  await db
    .prepare(
      `UPDATE review_accounts SET birth_month=?2,birth_day=?3,
         birth_year=CASE WHEN ?5 AND birth_month=?2 AND birth_day=?3 THEN birth_year ELSE ?4 END
       WHERE id=?1 AND status='active'`,
    )
    .bind(
      accountId,
      birthday?.month ?? null,
      birthday?.day ?? null,
      birthday?.year ?? null,
      Number(birthday !== null && birthday.year === undefined),
    )
    .run();
  return awardBirthdayForAccount(db, accountId);
}

export async function awardBirthdayForAccount(db: D1Database, accountId: string, now = new Date()) {
  const birthday = await db
    .prepare("SELECT birth_month,birth_day FROM review_accounts WHERE id=?1 AND status='active'")
    .bind(accountId)
    .first<{ birth_month: number | null; birth_day: number | null }>();
  if (!birthday?.birth_month || !birthday.birth_day)
    return { awarded: false, stars: 0, limitReached: false };
  const today = bucharestDate(now);
  if (
    Number(today.slice(5, 7)) !== Number(birthday.birth_month) ||
    Number(today.slice(8, 10)) !== Number(birthday.birth_day)
  )
    return { awarded: false, stars: 0, limitReached: false };
  return awardMagicRewardActivity(db, {
    accountId,
    activityCode: "birthday_bonus",
    sourceType: "birthday",
    sourceId: today.slice(0, 4),
    now,
  });
}

export async function processBirthdayRewards(db: D1Database, now = new Date()) {
  const today = bucharestDate(now);
  const accounts = await db
    .prepare(
      `SELECT id FROM review_accounts
       WHERE status='active' AND birth_month=?1 AND birth_day=?2`,
    )
    .bind(Number(today.slice(5, 7)), Number(today.slice(8, 10)))
    .all<{ id: string }>();
  let awarded = 0;
  for (const account of accounts.results) {
    const result = await awardBirthdayForAccount(db, account.id, now);
    if (result.awarded) awarded += 1;
  }
  return awarded;
}

export async function magicRewardsDashboard(
  db: D1Database,
  account: { id: string; email: string },
): Promise<MagicRewardsDashboard> {
  await reconcileMagicStarsAccount(db, account);
  const [cfg, balance, activities, birthday, ledger, rewards, profile, calendar] =
    await Promise.all([
      program(db),
      db
        .prepare(
          `SELECT available_stars,lifetime_stars,redeemed_stars
         FROM magic_star_accounts WHERE review_account_id=?1`,
        )
        .bind(account.id)
        .first<{ available_stars: number; lifetime_stars: number; redeemed_stars: number }>(),
      listMagicRewardActivities(db, true),
      db
        .prepare(
          "SELECT birth_month,birth_day,reward_email_enabled FROM review_accounts WHERE id=?1",
        )
        .bind(account.id)
        .first<{
          birth_month: number | null;
          birth_day: number | null;
          reward_email_enabled: number;
        }>(),
      db
        .prepare(
          `SELECT l.id,l.delta,l.reason,l.source_type,
          CASE WHEN l.source_type='reward_activity' THEN activity.name ELSE NULL END AS note,
          event.activity_code,l.created_at
         FROM magic_star_ledger l
         LEFT JOIN magic_reward_activity_events event
           ON l.source_type='reward_activity' AND event.id=l.source_id
         LEFT JOIN magic_reward_activities activity ON activity.code=event.activity_code
         WHERE l.review_account_id=?1
         ORDER BY l.created_at DESC LIMIT 50`,
        )
        .bind(account.id)
        .all<Record<string, string | number | null>>(),
      db
        .prepare(
          `SELECT id,code,stars_spent,value_bani,status,expires_at,used_at,created_at
         FROM magic_star_rewards WHERE review_account_id=?1
         ORDER BY created_at DESC LIMIT 20`,
        )
        .bind(account.id)
        .all<Record<string, string | number | null>>(),
      db
        .prepare("SELECT preferences_json,completed FROM gift_profiles WHERE review_account_id=?1")
        .bind(account.id)
        .first<{ preferences_json: string; completed: number }>(),
      db
        .prepare(
          `SELECT e.id,e.occasion,e.person_name,e.event_month,e.event_day,e.reminder_days_json,e.email_enabled,e.active,e.created_at,e.greeting_card,p.slug AS product_slug,p.name AS product_name
         FROM gift_calendar_events e LEFT JOIN products p ON p.id=e.planned_product_id WHERE e.review_account_id=?1 ORDER BY e.event_month,e.event_day,e.person_name`,
        )
        .bind(account.id)
        .all<Record<string, string | number>>(),
    ]);
  const occasion =
    birthday?.birth_month && birthday.birth_day
      ? { month: birthday.birth_month, day: birthday.birth_day }
      : null;
  const calendarEvents: MagicRewardsDashboard["calendar"] = calendar.results.map((event) => ({
    id: String(event.id),
    occasion: String(event.occasion),
    personName: String(event.person_name),
    eventMonth: Number(event.event_month),
    eventDay: Number(event.event_day),
    reminderDays: JSON.parse(String(event.reminder_days_json)) as number[],
    emailEnabled: Number(event.email_enabled) === 1,
    productSlug: event.product_slug ? String(event.product_slug) : null,
    productName: event.product_name ? String(event.product_name) : null,
    greetingCard: Number(event.greeting_card) === 1,
    active: Number(event.active) === 1,
    createdAt: String(event.created_at),
  }));
  if (occasion) {
    const index = calendarEvents.findIndex(
      (event) =>
        Number(event.eventMonth) * 32 + Number(event.eventDay) >=
        occasion.month * 32 + occasion.day,
    );
    calendarEvents.splice(index === -1 ? calendarEvents.length : index, 0, {
      id: "account-birthday",
      occasion: "birthday",
      personName: "Ziua mea de naștere",
      eventMonth: occasion.month,
      eventDay: occasion.day,
      reminderDays: [],
      emailEnabled: false,
      automatic: true,
      active: true,
    });
  }
  return {
    program: {
      enabled: cfg.enabled === 1,
      redemptionThreshold: cfg.redemption_threshold,
      rewardBani: cfg.reward_bani,
      rewardValidDays: cfg.reward_valid_days,
      termsVersion: cfg.terms_version,
    },
    account: {
      availableStars: balance?.available_stars ?? 0,
      lifetimeStars: balance?.lifetime_stars ?? 0,
      redeemedStars: balance?.redeemed_stars ?? 0,
    },
    activities,
    birthday: occasion,
    rewardEmailEnabled: birthday?.reward_email_enabled === 1,
    ledger: ledger.results,
    rewards: rewards.results,
    profile: profile
      ? { preferences: JSON.parse(profile.preferences_json), completed: profile.completed === 1 }
      : null,
    calendar: calendarEvents,
  };
}

export async function saveGiftProfile(
  db: D1Database,
  accountId: string,
  preferences: Record<string, unknown>,
) {
  const cfg = await program(db);
  const completed = Object.values(preferences).some((value) =>
    Array.isArray(value) ? value.length > 0 : Boolean(value),
  );
  await db
    .prepare(
      `INSERT INTO gift_profiles(review_account_id,preferences_json,completed,updated_at)
       VALUES(?1,?2,?3,strftime('%Y-%m-%dT%H:%M:%fZ','now'))
       ON CONFLICT(review_account_id) DO UPDATE SET preferences_json=excluded.preferences_json,
         completed=excluded.completed,updated_at=excluded.updated_at`,
    )
    .bind(accountId, JSON.stringify(preferences), completed ? 1 : 0)
    .run();
  if (completed && cfg.enabled)
    await awardMagicRewardActivity(db, {
      accountId,
      activityCode: "gift_profile_completed",
      sourceType: "gift_profile",
      sourceId: accountId,
    });
}

const availableReward = `
  SELECT r.code,r.value_bani AS valueBani,r.expires_at AS expiresAt
  FROM magic_star_rewards r JOIN promotion_codes pc ON pc.id=r.promotion_code_id
  JOIN promotions p ON p.id=pc.promotion_id
  WHERE r.review_account_id=?1 AND r.status='active' AND r.expires_at>?2
    AND pc.status='active' AND (pc.usage_limit IS NULL OR pc.used_count<pc.usage_limit)
    AND p.status='active' AND (p.ends_at IS NULL OR p.ends_at>?2)
  ORDER BY r.expires_at,r.id LIMIT 1`;

export async function redeemMagicStars(db: D1Database, accountId: string, fromCart = false) {
  const cfg = await program(db);
  if (!cfg.enabled) throw new CustomerRewardError("Beneficiul nu este disponibil momentan.", 409);
  const now = new Date();
  const findAvailableReward = () =>
    db
      .prepare(availableReward)
      .bind(accountId, now.toISOString())
      .first<{ code: string; valueBani: number; expiresAt: string }>();
  const existing = fromCart ? await findAvailableReward() : null;
  if (existing) return existing;
  const insufficient = () =>
    new CustomerRewardError(
      `Ai nevoie de ${cfg.redemption_threshold} stele pentru acest beneficiu.`,
      409,
    );
  const balance = await db
    .prepare("SELECT available_stars FROM magic_star_accounts WHERE review_account_id=?1")
    .bind(accountId)
    .first<{ available_stars: number }>();
  if ((balance?.available_stars ?? 0) < cfg.redemption_threshold) {
    const retry = fromCart ? await findAvailableReward() : null;
    if (retry) return retry;
    throw insufficient();
  }
  const code = `STEA-${crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase()}`;
  const ledgerId = crypto.randomUUID();
  const promotionCodeId = crypto.randomUUID();
  const rewardId = crypto.randomUUID();
  const promotionId = `promotion_magic_stars_${rewardId}`;
  const expiresAt = new Date(now.getTime() + cfg.reward_valid_days * 86_400_000).toISOString();
  const [created] = await db.batch([
    db
      .prepare(
        `INSERT INTO promotions(
           id,name,description,promotion_type,value,status,priority,stack_mode,
           ends_at,usage_limit,per_customer_limit
         )
         SELECT ?3,'Magic Stars · recompensă individuală',?4,'fixed',?5,'active',30,'exclusive',?6,1,1
         WHERE (?7=0 OR NOT EXISTS(${availableReward}))
           AND EXISTS(SELECT 1 FROM magic_star_accounts WHERE review_account_id=?1 AND available_stars>=?8)`,
      )
      .bind(
        accountId,
        now.toISOString(),
        promotionId,
        `Beneficiu individual pentru ${cfg.redemption_threshold} stele confirmate.`,
        cfg.reward_bani,
        expiresAt,
        fromCart ? 1 : 0,
        cfg.redemption_threshold,
      ),
    db
      .prepare(
        `INSERT INTO magic_star_ledger(
           id,review_account_id,delta,reason,source_type,source_id,note
         ) SELECT ?1,?2,?3,'reward_redeemed','magic_star_reward',?4,?5
         WHERE EXISTS(SELECT 1 FROM promotions WHERE id=?6)`,
      )
      .bind(
        ledgerId,
        accountId,
        -cfg.redemption_threshold,
        rewardId,
        `Beneficiu ${cfg.reward_bani / 100} lei`,
        promotionId,
      ),
    db
      .prepare(
        `INSERT INTO promotion_codes(
           id,promotion_id,code,status,usage_limit,used_count
         ) SELECT ?1,?2,?3,'active',1,0 FROM promotions WHERE id=?2`,
      )
      .bind(promotionCodeId, promotionId, code),
    db
      .prepare(
        `INSERT INTO magic_star_rewards(
           id,review_account_id,ledger_id,promotion_code_id,code,stars_spent,value_bani,expires_at
         ) SELECT ?1,?2,?3,?4,?5,?6,?7,?8 FROM promotion_codes WHERE id=?4`,
      )
      .bind(
        rewardId,
        accountId,
        ledgerId,
        promotionCodeId,
        code,
        cfg.redemption_threshold,
        cfg.reward_bani,
        expiresAt,
      ),
  ]);
  if (!Number(created.meta.changes)) {
    const retry = fromCart ? await findAvailableReward() : null;
    if (retry) return retry;
    throw insufficient();
  }
  return { code, valueBani: cfg.reward_bani, expiresAt };
}

function bucharestDate(date = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Bucharest",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

function dayDifference(from: string, to: string) {
  return Math.round((Date.parse(`${to}T12:00:00Z`) - Date.parse(`${from}T12:00:00Z`)) / 86_400_000);
}

function nextAnnualDate(today: string, month: number, day: number) {
  for (let year = Number(today.slice(0, 4)); year < Number(today.slice(0, 4)) + 5; year += 1) {
    const occurrence = `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const check = new Date(`${occurrence}T12:00:00Z`);
    if (
      check.getUTCMonth() === month - 1 &&
      check.getUTCDate() === day &&
      dayDifference(today, occurrence) >= 0
    )
      return occurrence;
  }
  return null;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

export async function processGiftCalendarReminders(env: CommerceEnv) {
  const today = bucharestDate();
  const candidates = await env.DB.prepare(
    `SELECT e.*,a.email,p.name AS planned_name FROM gift_calendar_events e
     JOIN review_accounts a ON a.id=e.review_account_id
     LEFT JOIN products p ON p.id=e.planned_product_id
     WHERE e.active=1 AND e.email_enabled=1 AND a.status='active'`,
  ).all<Record<string, string | number>>();
  let suggestions: Array<{ name: string; url: string }> | null = null;
  for (const event of candidates.results) {
    const occurrence = nextAnnualDate(today, Number(event.event_month), Number(event.event_day));
    if (!occurrence) continue;
    const daysBefore = dayDifference(today, occurrence);
    const reminders = JSON.parse(String(event.reminder_days_json)) as number[];
    if (!reminders.includes(daysBefore)) continue;
    const key = `gift-reminder/${event.id}/${occurrence}/${daysBefore}`;
    const existing = await env.DB.prepare(
      `SELECT id,status FROM gift_reminder_dispatches
       WHERE event_id=?1 AND reminder_year=?2 AND days_before=?3`,
    )
      .bind(event.id, Number(occurrence.slice(0, 4)), daysBefore)
      .first<{ id: string; status: string }>();
    if (existing?.status === "sent" || existing?.status === "pending") continue;
    const dispatchId = existing?.id ?? crypto.randomUUID();
    const inserted = await env.DB.prepare(
      `INSERT OR IGNORE INTO gift_reminder_dispatches(
         id,event_id,reminder_year,days_before,scheduled_for,status,provider_operation_key
       ) VALUES(?1,?2,?3,?4,?5,'pending',?6)`,
    )
      .bind(dispatchId, event.id, Number(occurrence.slice(0, 4)), daysBefore, today, key)
      .run();
    if (!inserted.meta.changes) {
      if (existing?.status !== "failed") continue;
      await env.DB.prepare(
        `UPDATE gift_reminder_dispatches SET status='pending',error_message=NULL,
         updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND status='failed'`,
      )
        .bind(dispatchId)
        .run();
    }
    const person = String(event.person_name);
    if (!suggestions) {
      const catalog = await listPublicCatalog(env.DB);
      suggestions = catalog
        .filter((product) => product.availability === "available")
        .slice(0, 3)
        .map((product) => ({
          name: product.name,
          url: new URL(productPath(product.id), env.PUBLIC_SITE_URL).toString(),
        }));
    }
    const plan = [
      event.planned_name
        ? `Cutiuța planificată: ${String(event.planned_name)}. Verifică disponibilitatea în cont.`
        : "",
      Number(event.greeting_card) === 1 ? "Ai planificat și o felicitare." : "",
    ].filter(Boolean);
    const subject =
      daysBefore === 0
        ? `Astăzi este momentul lui ${person} ✨`
        : `Mai sunt ${daysBefore} zile până la momentul lui ${person} ✨`;
    const text = [
      subject,
      "",
      "Am păstrat momentul în Calendarul cadourilor.",
      ...plan,
      suggestions.length
        ? "Trei modele disponibile pe care le poți descoperi:"
        : "Descoperă ideile de cadou disponibile:",
      "",
      ...suggestions.map((product) => `${product.name}: ${product.url}`),
      "",
      `${env.PUBLIC_SITE_URL}/cadouri`,
      "",
      "Poți opri oricând reminderele din contul tău.",
    ].join("\n");
    try {
      await sendEmail(env, {
        to: String(event.email),
        subject,
        text,
        html: `<div style="font-family:Inter,system-ui,sans-serif;line-height:1.6;color:#3c2d24"><h1>${escapeHtml(subject)}</h1><p>Am păstrat momentul în Calendarul cadourilor.</p>${plan.map((text) => `<p>${escapeHtml(text)}</p>`).join("")}${suggestions.length ? `<p>Modele disponibile acum:</p><ul>${suggestions.map((product) => `<li><a href="${escapeHtml(product.url)}">${escapeHtml(product.name)}</a></li>`).join("")}</ul>` : ""}<p><a href="${escapeHtml(`${env.PUBLIC_SITE_URL}/cadouri`)}">Descoperă cadourile</a></p><small>Poți opri oricând reminderele din contul tău.</small></div>`,
        channel: "default",
        idempotencyKey: key,
        entityType: "gift_calendar_reminder",
        entityId: String(event.id),
      });
      await env.DB.prepare(
        `UPDATE gift_reminder_dispatches SET status='sent',sent_at=strftime('%Y-%m-%dT%H:%M:%fZ','now'),updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1`,
      )
        .bind(dispatchId)
        .run();
    } catch (error) {
      await env.DB.prepare(
        `UPDATE gift_reminder_dispatches SET status='failed',error_message=?2,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1`,
      )
        .bind(dispatchId, error instanceof Error ? error.message.slice(0, 500) : "Eroare e-mail")
        .run();
    }
  }
}
