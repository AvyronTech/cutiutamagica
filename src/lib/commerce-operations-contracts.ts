import type { CheckoutOption } from "./checkout-settings";
import { z } from "zod";

export const PAYMENT_METHODS = ["cash_on_delivery", "card", "bank_transfer"] as const;
export const SHIPPING_OPTIONS = ["home_delivery", "easybox", "manual_confirmation"] as const;

export const returnHandoffSchema = z.discriminatedUnion("method", [
  z.object({ method: z.literal("self_ship") }).strict(),
  z
    .object({
      method: z.literal("courier"),
      address: z.string().trim().min(5).max(240),
      city: z.string().trim().min(2).max(100),
      county: z.string().trim().min(2).max(100),
      availability: z.string().trim().max(160).optional().default(""),
      instructions: z.string().trim().max(300).optional().default(""),
    })
    .strict(),
]);
export type ReturnHandoff = z.infer<typeof returnHandoffSchema>;

export const returnRequestInputSchema = z
  .object({
    website: z.string().max(0).optional().default(""),
    submissionKey: z.uuid().optional(),
    orderNumber: z.string().trim().min(5).max(80),
    customerName: z.string().trim().min(2).max(120),
    email: z.string().trim().email().max(254),
    phone: z
      .union([z.literal(""), z.string().trim().min(8).max(30)])
      .optional()
      .default(""),
    requestType: z.enum(["withdrawal", "nonconformity", "damaged", "wrong_item", "other"]),
    preferredResolution: z.enum(["refund", "replacement", "repair", "price_reduction"]),
    reason: z.string().trim().max(240).optional().default(""),
    details: z.string().trim().max(2_000).optional().default(""),
    handoff: returnHandoffSchema.optional(),
    itemIds: z.array(z.string().trim().min(1).max(128)).max(40).optional().default([]),
    policyAccepted: z.literal(true),
  })
  .refine((data) => data.requestType === "withdrawal" || data.reason.length >= 3, {
    path: ["reason"],
    message: "Descrie situația în cel puțin trei caractere.",
  });

export type ReturnRequestInput = z.infer<typeof returnRequestInputSchema>;

export interface ReturnRequestPublicResult {
  submittedAt: string;
  returnNumber: string;
  publicToken: string;
  status: string;
  eligibilityStatus: string;
  message: string;
}

export interface CommercePublicConfig {
  giftCheckoutEnabled?: boolean;
  giftCard?: { available: boolean; priceBani: number };
  seller: {
    legalName: string;
    taxId: string;
    vatStatus: string;
    countryCode: string;
  };
  currencies: { active: string[] };
  payments: {
    card: { enabled: boolean; provider: "stripe" };
    options: CheckoutOption[];
    cashOnDelivery: { enabled: boolean };
    bankTransfer: { enabled: boolean };
  };
  shipping: {
    liveQuotesEnabled: boolean;
    homeQuoteRequired?: boolean;
    easyboxEnabled: boolean;
    standardPrice: number | null;
    lockerPrice: number | null;
    freeOver: number | null;
    allowedCountries: string[];
    currency: string;
    requiresConfirmation: boolean;
  };
  policies: {
    checkoutConsentVersion: string;
    checkoutConsentText: string;
    returnsVersion: string;
    warrantyVersion: string;
    withdrawalDays: number;
    legalGuaranteeMonths: number;
  };
}

export interface AdminCommerceOperations {
  legalEntity: {
    legalName: string;
    taxId: string;
    vatStatus: string;
    registrationNumber: string | null;
    registeredAddress: string | null;
    publicEmail: string | null;
    publicPhone: string | null;
    bankName: string | null;
    ibanMasked: string | null;
    status: string;
  };
  invoiceSeries: Array<{
    id: string;
    code: string;
    prefix: string;
    nextNumber: number;
    documentType: string;
    status: string;
  }>;
  providers: Array<{
    id: string;
    provider: string;
    capability: string;
    environment: string;
    status: string;
    secretConfigured: boolean;
    lastHealthcheckAt: string | null;
    lastError: string | null;
  }>;
  financialAccounts: Array<{
    id: string;
    provider: string;
    accountType: string;
    label: string;
    currency: string;
    maskedIdentifier: string | null;
    status: string;
    secretConfigured: boolean;
    lastSyncedAt: string | null;
  }>;
  trafficReadiness: {
    googleAnalyticsReady: boolean;
    gscReady: boolean;
    socialReady: boolean;
    lastSyncAt: string | null;
  };
  pendingInvoiceOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    total: number;
    currency: string;
    placedAt: string;
    invoiceReady: boolean;
  }>;
  invoices: Array<{
    id: string;
    orderNumber: string | null;
    invoiceNumber: string | null;
    status: string;
    total: number;
    currency: string;
    provider: string | null;
    createdAt: string;
    issuedAt: string | null;
    documentId: string | null;
    hasCapturedOnlinePayment: boolean;
    collectionSyncStatus: string | null;
    collectionErrorCode: string | null;
  }>;
  invoiceHistoryAvailable: boolean;
  returnRequests: Array<{
    id: string;
    returnNumber: string;
    orderNumber: string;
    customerName: string;
    requestType: string;
    status: string;
    eligibilityStatus: string;
    workshopDeadline?: string | null;
    submittedAt: string;
    reason: string;
    details: string | null;
    handoff: ReturnHandoff | null;
  }>;
  shippingPolicy: {
    standardPriceBani: number | null;
    lockerPriceBani: number | null;
    freeOverBani: number | null;
    defaultWeightG: number;
    defaultLengthCm: number;
    defaultWidthCm: number;
    defaultHeightCm: number;
    allowedCountries: string[];
    internationalReady: boolean;
    easyboxEnabled: boolean;
    useLiveQuotes: boolean;
    validationStatus: string;
    senderName: string;
    senderAddress: string;
    senderEmail: string;
    senderPhone: string;
    senderCityId: number | null;
    senderSector: number;
    senderCountryCode: string;
  };
}
