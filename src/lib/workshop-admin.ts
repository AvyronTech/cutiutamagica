import type { AdminOrderStatus } from "./admin-contracts";
import type { WorkshopCrop } from "./workshop";

export type WorkshopOrderSummary = {
  id: string;
  orderNumber: string;
  customer: string;
  placedAt: string;
  totalBani: number;
  currency: string;
  status: AdminOrderStatus;
  paymentStatus: string;
  paymentPending: boolean;
  units: number;
  producedUnits: number;
  draft: boolean;
  manual: boolean;
};

export type WorkshopOrderCursor = { placedAt: string; id: string };
export type WorkshopQueue = "all" | "new" | "processing" | "payment";
export type WorkshopOrdersPage = {
  totals?: Record<WorkshopQueue, number>;
  orders: WorkshopOrderSummary[];
  next: WorkshopOrderCursor | null;
};
export type WorkshopArtwork = {
  design: string | null;
  attached: boolean;
  imageId?: string;
  brief: string;
  crop?: WorkshopCrop;
};
export type WorkshopSavedSelection = {
  body: string;
  finish: string;
  melody: string;
  version?: number;
  innerSize?: { width: number; height: number };
  extras: string[];
  inside: WorkshopArtwork;
  outside: WorkshopArtwork;
  original: boolean;
  originalId?: string;
};
export type WorkshopOrderDetails = {
  lines: (WorkshopSavedSelection & {
    id: string;
    title: string;
    sku: string;
    quantity: number;
    totalBani: number;
    code: string;
    manualPhoto?: string;
  })[];
  materials: {
    id: string;
    code: string;
    name: string;
    unit: string;
    units: number;
    state: string;
  }[];
};
export type WorkshopProject = WorkshopSavedSelection & {
  id: string;
  kind: "draft" | "configuration";
  cartPending: boolean;
  updatedAt: string;
  revision?: number;
  totalBani: number | null;
};
