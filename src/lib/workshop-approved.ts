import type { WorkshopCrop } from "./workshop";
export type ApprovedWorkshop = {
  id: string;
  approvedAt: string | null;
  product: string;
  finish: string;
  tone: string | null;
  melody: string;
  revision: number | null;
  profileVersion: number;
  inside: string | null;
  outside: string | null;
  insideCrop: WorkshopCrop | null;
  outsideCrop: WorkshopCrop | null;
  insideDesign: { name: string; url: string } | null;
  outsideDesign: { name: string; url: string } | null;
  insideBrief: string;
  outsideBrief: string;
  extras: { name: string; price: number }[];
  total: number;
  measured: boolean;
};
export function approvedWorkshopSummary(
  id: string,
  snapshot: Record<string, unknown>,
  total: number,
): ApprovedWorkshop {
  const s = snapshot as unknown as {
    product: string;
    finish: string;
    profile: { tone?: string };
    melody: string;
    draftRevision?: number;
    approvedAt?: string;
    version: number;
    inside: string | null;
    outside: string | null;
    insideCrop?: WorkshopCrop;
    outsideCrop?: WorkshopCrop;
    insideDesign?: string;
    outsideDesign?: string;
    designs?: { id: string; name: string; url: string }[];
    insideBrief?: string;
    outsideBrief?: string;
    extras?: { name: string; price: number }[];
    measured?: number;
  };
  const design = (id?: string) => {
    const entry = s.designs?.find((d) => d.id === id);
    return entry ? { name: entry.name, url: entry.url } : null;
  };
  return {
    id,
    approvedAt: s.approvedAt ?? null,
    product: s.product,
    finish: s.finish,
    tone: s.profile?.tone ?? null,
    melody: s.melody,
    revision: s.draftRevision ?? null,
    profileVersion: s.version,
    inside: s.inside,
    outside: s.outside,
    insideCrop: s.insideCrop ?? null,
    outsideCrop: s.outsideCrop ?? null,
    insideDesign: design(s.insideDesign),
    outsideDesign: design(s.outsideDesign),
    insideBrief: s.insideBrief ?? "",
    outsideBrief: s.outsideBrief ?? "",
    extras: (s.extras ?? []).map((e) => ({ name: e.name, price: e.price })),
    total,
    measured: s.measured === 1,
  };
}
