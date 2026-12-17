import { storefrontRequest } from "./storefront-request";
import { z } from "zod";
export const reviewSources = {
  store: "Cutiuța Store",
  facebook: "Facebook",
  tiktok: "TikTok",
  emag: "eMAG",
  trendyol: "Trendyol",
  vinted: "Vinted",
  olx: "OLX",
  okazii: "Okazii",
} as const;
export type ReviewSource = keyof typeof reviewSources;
export const reviewCountries = {
  RO: "România",
  GB: "Regatul Unit",
  DE: "Germania",
  FR: "Franța",
  IT: "Italia",
  ES: "Spania",
  NL: "Țările de Jos",
  BE: "Belgia",
  AT: "Austria",
  IE: "Irlanda",
  PT: "Portugalia",
  PL: "Polonia",
  US: "Statele Unite",
  CA: "Canada",
} as const;
export type ReviewCountry = keyof typeof reviewCountries;
const reviewCountrySchema = z.enum(
  Object.keys(reviewCountries) as [ReviewCountry, ...ReviewCountry[]],
);
export const reviewScope = z.enum(["product", "workshop"]);
export type ReviewScope = z.infer<typeof reviewScope>;
export const REVIEW_PHOTO_MAX_BYTES = 5_000_000;
export const reviewInput = z.object({
  scope: reviewScope.default("product"),
  productSlug: z.string().regex(/^[a-z0-9-]{1,128}$/),
  displayName: z.string().trim().min(2).max(60).optional(),
  email: z
    .string()
    .trim()
    .email()
    .max(254)
    .transform((v) => v.toLowerCase())
    .optional(),
  rating: z.number().int().min(1).max(5),
  body: z.string().trim().min(10).max(1200),
  language: z.enum(["ro", "en"]),
  countryCode: reviewCountrySchema.nullish(),
  consent: z.literal(true),
  website: z.string().max(0).default(""),
});
export type PublicReview = {
  id: string;
  productSlug: string;
  productName: string;
  scope?: ReviewScope;
  displayName: string;
  rating: number;
  body: string;
  language: "ro" | "en";
  countryCode: ReviewCountry | null;
  source: ReviewSource;
  sourceUrl: string | null;
  photoUrl: string | null;
  publishedAt?: string | null;
  schemaEligible?: boolean;
};
export type PublicReviewRating = { average: number; total: number };

export type ReviewList = {
  reviews: PublicReview[];
  total: number;
  average: number | null;
  hasMore: boolean;
  nativeTotal?: number;
  nativeAverage?: number | null;
};
export type Reviewer = { id: string; displayName: string; email: string; username?: string | null };
export type CustomerAuthProviders = Record<
  "google" | "apple" | "email" | "facebook",
  { enabled: boolean }
>;
const sourceHosts: Record<ReviewSource, string[]> = {
  store: ["cutiutamagica.eu"],
  facebook: ["facebook.com"],
  tiktok: ["tiktok.com"],
  emag: ["emag.ro"],
  trendyol: ["trendyol.com"],
  vinted: ["vinted.ro", "vinted.com"],
  olx: ["olx.ro"],
  okazii: ["okazii.ro"],
};
export function validReviewSource(source: ReviewSource, value: string) {
  try {
    const url = new URL(value);
    return (
      url.protocol === "https:" &&
      !url.username &&
      !url.password &&
      (!url.port || url.port === "443") &&
      url.pathname !== "/" &&
      sourceHosts[source].some((host) => url.hostname === host || url.hostname.endsWith("." + host))
    );
  } catch {
    return false;
  }
}
export async function reviewApi<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await storefrontRequest(path, {
    ...init,
    headers: { "content-type": "application/json", ...init?.headers },
  });
  const unavailable = "Serviciul este temporar ocupat. Reîncearcă în câteva momente.";
  let result: { data?: T; error?: { message?: string } };
  try {
    result = (await response.json()) as typeof result;
  } catch {
    // Infrastructure errors can be HTML/text rather than the API envelope.
    // Keep raw parser errors and provider pages out of the customer interface.
    throw new Error(unavailable);
  }
  if (!response.ok)
    throw new Error(
      result?.error?.message ||
        (response.status >= 500 ? unavailable : "Nu am putut salva. Reîncearcă."),
    );
  if (!result || typeof result !== "object" || !("data" in result)) throw new Error(unavailable);
  return result.data as T;
}
