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
  addressDraft: CustomerProfileAddress | null;
  birthday: CustomerBirthday | null;
  avatar: CustomerAvatar | null;
};

export type CustomerBirthday = { day: number; month: number; year: number | null };

export function formatCustomerBirthday(birthday?: CustomerBirthday | null) {
  if (!birthday) return "";
  const { day, month, year } = birthday;
  return `${String(day).padStart(2, "0")}/${String(month).padStart(2, "0")}/${year === null ? "" : String(year).padStart(4, "0")}`;
}

export function parseCustomerBirthDate(value: string, today = new Date()): CustomerBirthday | null {
  const match = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(value);
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (!year || year > today.getFullYear()) return null;

  const date = new Date(0);
  date.setUTCFullYear(year, month - 1, day);
  const todayKey = today.getFullYear() * 10_000 + (today.getMonth() + 1) * 100 + today.getDate();
  if (
    date.getUTCMonth() !== month - 1 ||
    date.getUTCDate() !== day ||
    year * 10_000 + month * 100 + day > todayKey
  )
    return null;
  return { day, month, year };
}
