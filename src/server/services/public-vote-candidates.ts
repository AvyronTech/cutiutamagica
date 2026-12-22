import type { PublicVoteCandidate } from "@/lib/magic-vote";

export async function readPublicVoteCandidates(db: D1Database): Promise<PublicVoteCandidate[]> {
  const rows = await db
    .prepare(
      "SELECT c.id,c.title_ro,c.title_en,c.description_ro,c.description_en,c.image_url,c.status,c.position,c.archived_votes+(SELECT COUNT(*) FROM magic_vote_ballots b WHERE b.candidate_id=c.id) AS votes FROM magic_vote_candidates c ORDER BY position,id",
    )
    .all<PublicVoteCandidate>();
  return rows.results;
}
