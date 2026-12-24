export type WorkshopStockCompatibility = {
  slug: string;
  name: string;
  verified: boolean;
};

export type WorkshopStockVariant = {
  id: string;
  productId: string;
  slug: string;
  name: string;
  sku: string;
  kind: "box" | "workshop-mechanism";
  status: string;
  inventoryPolicy: string;
  locations: number;
  physical: number;
  reserved: number;
  safety: number;
  available: number;
  consumed: number;
  melody: string | null;
  audio: "approved" | "unavailable" | "missing";
  audioSeconds: number | null;
  compatibility: WorkshopStockCompatibility[];
};

export type WorkshopStockOverview = {
  variants: WorkshopStockVariant[];
  materialConsumption: { id: string; consumed: number }[];
};
