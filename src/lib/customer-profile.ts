export const customerAvatars = {
  "pisica-lunii": "Pisicuța lunii",
  cutiuta: "Cutiuța muzicală",
  bufnita: "Bufnița de poveste",
  vulpea: "Vulpea de toamnă",
  steaua: "Steaua de aur",
  cheita: "Cheița atelierului",
  cartea: "Cartea cu melodii",
  ciupercuta: "Ciupercuța din pădure",
  felinarul: "Felinarul de seară",
  trandafirul: "Trandafirul sub clopot",
} as const;

export type CustomerAvatarPreset = keyof typeof customerAvatars;
export type CustomerAvatar = { preset: CustomerAvatarPreset } | { url: string };
export const customerProfilePath = "/api/v1/customer/profile";
export const customerAvatarPath = customerProfilePath + "/avatar";
export const avatarEdge = 216;
export const avatarUploadLimit = 200 * 1024;

export function isCustomerAvatarPreset(value: string): value is CustomerAvatarPreset {
  return Object.hasOwn(customerAvatars, value);
}

export function customerAvatarPresetUrl(preset: CustomerAvatarPreset) {
  return `/brand/avatare/${preset}.jpg`;
}

export type CustomerProfileAddress = {
  recipientName?: string;
  recipientPhone?: string;
  line1: string;
  city: string;
  county: string;
  postalCode: string;
  sector: number;
};

export type CustomerProfile = {
  accountId: string;
  displayName: string;
  phone: string;
  address: CustomerProfileAddress | null;
  avatar: CustomerAvatar | null;
};
