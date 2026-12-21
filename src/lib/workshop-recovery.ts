import type { WorkshopCatalog } from "./workshop";
import type { WorkshopDraft } from "./workshop-draft";

export type WorkshopRecovery = { draft: WorkshopDraft; issues: string[] };

// The persisted configuration is immutable. Recheck all editable selections
// against the catalog and let the customer explicitly review any removals.
export function reconcileWorkshopRecovery(
  recovery: WorkshopRecovery,
  catalog: WorkshopCatalog,
): WorkshopRecovery {
  const old = recovery.draft;
  const draft = { ...old };
  const issues = [...recovery.issues];
  const body = catalog.bodies.find(
    (entry) => entry.slug === old.body && ["kitten", "sunshine"].includes(entry.slug),
  );
  if (!body) return { draft, issues: [...issues, `Model indisponibil: ${old.body}`] };
  if (body.version !== old.version) {
    draft.version = body.version;
    issues.push("Dimensiunile profilului s-au actualizat. Verifică încadrarea fotografiei.");
  }
  if (!body.available) issues.push("Corpul cutiuței este momentan epuizat.");
  const melody = catalog.mechanisms.find(
    (entry) =>
      entry.body === old.body && entry.slug === old.melody && entry.verified && entry.available,
  );
  if (!melody) {
    draft.melody = "";
    issues.push(`Melodie indisponibilă sau incompatibilă: ${old.melody}`);
  }
  draft.extras = old.extras.filter((id) => {
    const extra = catalog.extras.find(
      (entry) =>
        entry.id === id &&
        entry.status === "active" &&
        (!entry.bodies ||
          !JSON.parse(entry.bodies).length ||
          JSON.parse(entry.bodies).includes(old.body)),
    );
    if (!extra) issues.push(`Opțiune indisponibilă: ${id}`);
    return Boolean(extra);
  });
  for (const key of ["insideDesign", "outsideDesign"] as const) {
    const id = old[key];
    if (
      id &&
      !catalog.designs.some(
        (entry) => entry.id === id && (JSON.parse(entry.body_slugs) as string[]).includes(old.body),
      )
    ) {
      draft[key] = null;
      issues.push(`Design indisponibil: ${id}`);
    }
  }
  if (
    old.edition &&
    (!draft.insideDesign ||
      !catalog.editions.some(
        (entry) =>
          entry.id === old.edition &&
          entry.body === old.body &&
          entry.design_id === draft.insideDesign,
      ))
  ) {
    draft.edition = null;
    issues.push(`Ediție indisponibilă: ${old.edition}`);
  }
  return { draft, issues };
}

const issueLabels: Record<string, [string, string]> = {
  "studio-wrap": ["Ambalaj cadou premium", "Premium gift box"],
  "studio-fragrance": ["Parfum de atelier", "Atelier fragrance"],
  "studio-exterior": ["Personalizare exterioară", "Outer lid personalisation"],
  "studio-restore": ["Restaurare fotografie", "Photo restoration"],
  kitten: ["Bej / Pisicuță și Lună", "Beige / Kitten and Moon"],
  sunshine: ["Negru / You Are My Sunshine", "Black / You Are My Sunshine"],
  interior: ["interior", "inside lid"],
  exterior: ["exterior", "outer lid"],
  original: ["original", "original photo"],
};
const issueTranslations: Record<string, string> = {
  "Model indisponibil": "Unavailable model",
  "Melodie indisponibilă sau incompatibilă": "Unavailable or incompatible melody",
  "Opțiune indisponibilă": "Unavailable option",
  "Design indisponibil": "Unavailable design",
  "Ediție indisponibilă": "Unavailable edition",
  "Fotografie indisponibilă": "Unavailable photo",
  "Dimensiunile profilului s-au actualizat. Verifică încadrarea fotografiei.":
    "The dimensions have changed. Review the photo framing.",
  "Corpul cutiuței este momentan epuizat.": "The music box body is currently out of stock.",
};
export function formatRecoveryIssue(issue: string, english: boolean) {
  const [label, value] = issue.split(": ");
  const title = english ? (issueTranslations[label] ?? label) : label;
  return value ? `${title}: ${issueLabels[value]?.[english ? 1 : 0] ?? value}` : title;
}
