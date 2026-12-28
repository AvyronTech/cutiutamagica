import type { OrderAttention } from "./order-attention";
import type { PrintableCard } from "./magic-card-order";
export const ADMIN_ORDER_STATUSES = [
  "Nouă",
  "Procesare",
  "Expediată",
  "Livrată",
  "Returnată",
  "Anulată",
] as const;

export type AdminOrderStatus = (typeof ADMIN_ORDER_STATUSES)[number];

export interface AdminOrder {
  id: string;
  orderNumber: string;
  publicToken: string;
  platform: string;
  channelCode: string;
  corporate?: boolean;
  attention?: OrderAttention[];
  customer: string;
  products: string;
  total: number;
  /** Persisted customer charges, never today's tariff or the carrier's supplier cost. */
  shippingTotal?: number;
  itemsTotal?: number;
  discountTotal?: number;
  itemAmounts?: Array<{
    id: string;
    name: string;
    quantity: number;
    total: number;
    serviceId?: string | null;
    extraUnits?: number[] | null;
  }>;
  magicCards?: Array<{ parentName: string; unit: number; card: PrintableCard }>;
  currency: string;
  status: AdminOrderStatus;
  paymentStatus: string;
  paymentMethod: string;
  paymentProvider?: string;
  paymentConfirmedAt?: string;
  marketplacePaymentConfirmed?: boolean;
  manualWorkshop?: boolean;
  personalized?: boolean;
  manualWorkshopPhotoPending?: boolean;
  manualDropoffConfirmed?: boolean;
  fulfillmentStatus: string;
  date: string;
  deliveryMethod: string;
  shippingOption?: string;
  courierName?: string;
  pickupPointProvider?: string;
  shipmentProvider?: string;
  lockerName?: string;
  recipientName?: string;
  recipientPhone?: string;
  awb?: string;
  trackingUrl?: string;
  shipmentId?: string;
  shipmentStatus?: string;
  deliveryRefused?: boolean;
  samedayPhoneReview?: boolean;
  shipmentUpdatedAt?: string;
  awbRequestStatus?: "issuing" | "needs_review" | "issued";
  awbRequestErrorCode?: string;
  smartshipCourierId?: number;
  phone: string;
  email: string;
  address: string;
  city: string;
  county: string;
  version: number;
}

export interface AdminProduct {
  id: string;
  slug: string;
  name: string;
  description: string;
  price: number;
  originalPrice?: number;
  currency: string;
  category: "cutiute-muzicale";
  catalogCategory: string;
  status: "activ" | "inactiv";
  stock: number | null;
  inventoryTracked: boolean;
  sales: number;
  rating: number | null;
  image: string;
  imageUrl: string;
  url: string;
  sku: string;
  internalCode?: string;
  merchantReference?: string;
  eanGtin: string | null;
  mechanismType: string;
  rightsStatus: string;
  missingFieldsCount: number;
  listingCount: number;
  storefrontState: "available" | "coming_soon" | "out_of_stock";
  releaseNote: string;
  updatedAt: string;
  version: number;
}

export interface AdminChannelMetric {
  id: string;
  code: string;
  name: string;
  type: string;
  connectionMode: string;
  status: string;
  ordersCount: number;
  validOrdersCount: number;
  revenue: number;
  activeListings: number;
  openSyncFailures: number;
  lastOrderAt: string | null;
  lastHealthcheckAt: string | null;
  lastHealthcheckStatus: string | null;
  lastSyncAt?: string | null;
  syncError?: string | null;
  syncMode?: string | null;
}

export interface AdminDashboardStats {
  ordersTotal: number;
  ordersCancelled: number;
  ordersOpen: number;
  paymentsFailed: number;
  fulfillmentOpen: number;
  ordersInTransit: number;
  revenue30d: number;
  ordersCount30d: number;
  productsTotal: number;
  productsActive: number;
  productsIncomplete: number;
  syncFailuresOpen: number;
  notificationsUnread: number;
}

export interface AdminDashboardData {
  stats: AdminDashboardStats;
  recentOrders: Array<AdminOrder & { placedAt: string }>;
  channels: AdminChannelMetric[];
  /** Compatibility for already loaded clients; the new overview uses the unified report. */
  shipping: AdminShippingInsights["summary"];
}

export interface AdminShippingShipment {
  id: string;
  orderId: string;
  orderNumber: string;
  awb: string;
  status: string;
  trackingUrl: string | null;
  courier: string;
  createdAt: string;
  updatedAt: string;
  deliveredAt: string | null;
  events: Array<{ status: string; description: string; location: string; occurredAt: string }>;
}

export interface AdminShippingInsights {
  summary: {
    total: number;
    labels: number;
    inTransit: number;
    delivered: number;
    exceptions: number;
    cancelled: number;
    stale: number;
    averageDeliveryHours: number | null;
    quotes30d: number;
    selectedQuotes30d: number;
    averageQuoteRon: number | null;
  };
  couriers: Array<{ name: string; count: number }>;
  shipments: AdminShippingShipment[];
}

export interface AdminNotification {
  id: string;
  type: string;
  severity: string;
  title: string;
  message: string;
  actionUrl: string | null;
  createdAt: string;
  read: boolean;
}

export interface AdminMonthlyMetric {
  month: string;
  revenue: number;
  orders: number;
  units: number;
  discounts: number;
  refunds: number;
}

export interface AdminProductMetric {
  id: string;
  name: string;
  units: number;
  revenue: number;
  knownCost: number | null;
}

export interface AdminDeliveryMetric {
  name: string;
  orders: number;
}

export interface AdminGrowthMetric {
  event: string;
  count: number;
  value: number;
  quantity: number;
}

export interface AdminStatisticsData {
  summary: {
    netRevenue: number;
    paidRevenue: number;
    ordersTotal: number;
    customersUnique: number;
    returnedOrders: number;
    returnRate: number;
    discounts: number;
    refunds: number;
    shippingRevenue: number;
    estimatedCost: number | null;
  };
  inventory: {
    onHand: number;
    reserved: number;
    safety: number;
    available: number;
    trackedProducts: number;
    lowStockProducts: number;
    outOfStockProducts: number;
  };
  monthly: AdminMonthlyMetric[];
  channels: AdminChannelMetric[];
  topProducts: AdminProductMetric[];
  deliveries: AdminDeliveryMetric[];
  growth: AdminGrowthMetric[];
}

export interface AdminIntegrationAccount {
  id: string;
  channelCode: string;
  provider: string;
  environment: string;
  label: string;
  externalAccountId: string | null;
  apiBaseUrl: string | null;
  secretReference: string | null;
  status: string;
  lastHealthcheckAt: string | null;
  lastSuccessAt: string | null;
  lastErrorCode: string | null;
  lastErrorMessage: string | null;
}

export interface AdminShippingMethod {
  id: string;
  code: string;
  name: string;
  provider: string;
  type: string;
  status: string;
}

export interface AdminIntegrationsData {
  channels: AdminChannelMetric[];
  accounts: AdminIntegrationAccount[];
  shippingMethods: AdminShippingMethod[];
}

export interface AdminSettingsData {
  business: {
    name: string;
    description: string;
    email: string;
    phone: string;
    website: string;
    address: string;
    taxId: string;
    registrationNumber: string;
  };
  social: {
    instagram: string;
    facebook: string;
    tiktok: string;
    pinterest: string;
    youtube: string;
  };
  notifications: {
    newOrder: boolean;
    paymentFailed: boolean;
    orderShipped: boolean;
    orderDelivered: boolean;
    returnRequest: boolean;
    integrationFailure: boolean;
    dailyReport: boolean;
  };
  fulfillment: {
    defaultShippingMethod: string;
    defaultDeliveryType: string;
  };
  updatedAt: string | null;
}
