import { profileSchema, type Partner, type PartnerInput } from "@/lib/supply-partners";

type Row = Omit<Partner, "profile"> & { profile: string };
const fields = "id,kind,profile_json profile,version,updated_at updatedAt";
function mapPartner(row: Row): Partner {
  return { ...row, profile: profileSchema.parse(JSON.parse(row.profile)) };
}
export async function listSupplyPartners(db: D1Database) {
  const result = await db
    .prepare(`SELECT ${fields} FROM supply_partners ORDER BY updated_at DESC,id`)
    .all<Row>();
  return result.results.map(mapPartner);
}

export async function saveSupplyPartner(db: D1Database, input: PartnerInput, adminId: string) {
  const { id, kind, version, profile } = input;
  const json = JSON.stringify(profile);
  const write =
    version === 0
      ? db
          .prepare(
            "INSERT INTO supply_partners(id,kind,profile_json,updated_by) VALUES(?1,?2,?3,?4) ON CONFLICT(id) DO NOTHING",
          )
          .bind(id, kind, json, adminId)
      : db
          .prepare(
            `UPDATE supply_partners SET profile_json=?3,updated_by=?4,version=version+1,
 updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?1 AND kind=?2 AND version=?5`,
          )
          .bind(id, kind, json, adminId, version);
  const audit = db
    .prepare(
      `INSERT INTO audit_log(id,actor_admin_user_id,action,entity_type,entity_id,metadata_json)
 SELECT ?1,?2,?3,'supply_partner',?4,?5 WHERE changes()=1`,
    )
    .bind(
      crypto.randomUUID(),
      adminId,
      version ? "supply.update" : "supply.create",
      id,
      JSON.stringify({
        kind,
        version: version + 1,
        offers: profile.offers.length,
        routes: profile.routes.length,
      }),
    );
  const read = db.prepare(`SELECT ${fields} FROM supply_partners WHERE id=?1`).bind(id);
  const [, , saved] = await db.batch([write, audit, read]);
  const row = saved.results[0] as unknown as Row | undefined;
  // A retry with an identical payload may be acknowledged without writing twice.
  if (!row || row.kind !== kind || row.version !== version + 1 || row.profile !== json)
    return { conflict: true as const };
  return { conflict: false as const, partner: mapPartner(row) };
}
