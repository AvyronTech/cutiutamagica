export type SavedLockerProvider = "sameday" | "fanbox";
export type SavedLocker = {
  provider: SavedLockerProvider;
  id: string;
  name: string;
  address: string;
  city: string;
  county: string;
  postalCode: string | null;
  latitude: number;
  longitude: number;
  supportsCashOnDelivery: boolean | null;
};
export const customerDeliveryPath = "/api/v1/customer/delivery/lockers";
