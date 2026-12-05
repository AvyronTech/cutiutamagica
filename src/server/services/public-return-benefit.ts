export async function readPublicReturnBenefit(db: D1Database) {
  const row = await db
    .prepare(
      "SELECT json_extract(content_json,'$.workshopBenefit') benefit FROM policy_versions WHERE policy_type='returns' AND locale='ro-RO' AND status='active'",
    )
    .first<{ benefit: string | null }>();
  return row?.benefit ?? null;
}
