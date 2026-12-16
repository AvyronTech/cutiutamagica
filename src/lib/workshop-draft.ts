import type { WorkshopCrop } from "./workshop";
import { storefrontRequest } from "./storefront-request";

export type WorkshopDraft = {
  body: string;
  version: number;
  melody: string;
  inside: string | null;
  outside: string | null;
  original: string | null;
  insideCrop?: WorkshopCrop | null;
  outsideCrop?: WorkshopCrop | null;
  insideBrief: string;
  outsideBrief: string;
  insideDesign?: string | null;
  outsideDesign?: string | null;
  edition?: string | null;
  extras: string[];
  revision: number;
  cartPending?: boolean;
};

export const workshopDraftPath = "/api/v1/workshop/draft";
export const workshopDraftKey = (accountId?: string) => ["workshop-draft", accountId] as const;

export async function fetchWorkshopDraft(signal?: AbortSignal): Promise<WorkshopDraft | null> {
  const response = await storefrontRequest(workshopDraftPath, { signal });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error("Personalizarea salvată nu este disponibilă.");
  return ((await response.json()) as { data: WorkshopDraft | null }).data;
}
