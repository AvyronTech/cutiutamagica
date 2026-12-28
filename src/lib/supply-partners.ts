import { z } from "zod";

export const currencies = ["USD", "CNY", "EUR", "RON", "GBP", "HKD"] as const;
export const transportModes = [
  "Aerian",
  "Maritim",
  "Feroviar",
  "Rutier",
  "Curier expres",
  "Multimodal",
  "Altul",
] as const;
export const rateUnits = [
  "expediție",
  "kg",
  "m³",
  "container",
  "palet",
  "colet",
  "bucată",
  "tonă",
] as const;
export const stages = ["În evaluare", "Ofertă primită", "Preferat", "Inactiv"] as const;
export const productUnits = ["buc.", "set", "lot", "cutie", "kg", "m", "rolă", "pereche"] as const;
const text = (max = 160) => z.string().trim().max(max, "Text prea lung.");
const required = text().min(1, "Completează denumirea.");
const amount = text(15)
  .regex(
    /^(?:\d{1,10}(?:[.,]\d{1,4})?)?$/,
    "Introdu o sumă pozitivă sau zero, cu cel mult 4 zecimale.",
  )
  .transform((s) => s.replace(",", "."));
const count = text(9).regex(
  /^(?:[1-9]\d{0,8})?$/,
  "Cantitatea trebuie să fie un număr întreg pozitiv.",
);
const offer = z.strictObject({
  name: required,
  quantity: count,
  minimum: count,
  unit: z.enum(productUnits),
  price: amount,
  currency: z.enum(currencies),
  notes: text(350),
});
const route = z.strictObject({
  mode: z.enum(transportModes),
  origin: text(100),
  destination: text(100),
  cost: amount,
  currency: z.enum(currencies),
  basis: z.enum(rateUnits),
  duration: text(80),
  terms: text(120),
  notes: text(350),
});
export const profileSchema = z.strictObject({
  name: required,
  type: text(90),
  source: text(90),
  location: text(),
  contact: text(),
  phone: text(60),
  email: z.union([z.literal(""), z.email({ error: "Verifică adresa de e-mail." }).max(254)]),
  messenger: text(),
  url: z.union([
    z.literal(""),
    z
      .url({ protocol: /^https?$/, error: "Introdu un link complet http sau https." })
      .max(600)
      .refine((value) => {
        try {
          const u = new URL(value);
          return !u.username && !u.password;
        } catch {
          return false;
        }
      }, "Folosește un link fără date de autentificare."),
  ]),
  stage: z.enum(stages),
  notes: text(1600),
  offers: z.array(offer).max(50),
  routes: z.array(route).max(30),
});
export const partnerSchema = z
  .strictObject({
    id: z.uuid(),
    kind: z.enum(["supplier", "freight"]),
    version: z.number().int().min(0),
    profile: profileSchema,
  })
  .refine(
    (data) => data.kind === "supplier" || !data.profile.offers.length,
    "Transportatorii nu au oferte de produse.",
  );
export type PartnerInput = z.infer<typeof partnerSchema>;
export type Partner = PartnerInput & { updatedAt: string };
export type PartnerKind = PartnerInput["kind"];
export type Profile = PartnerInput["profile"];
export type Quote = Profile["offers"][number];
export type Freight = Profile["routes"][number];

export function newPartner(kind: PartnerKind): PartnerInput {
  return {
    kind,
    id: crypto.randomUUID(),
    version: 0,
    profile: {
      name: "",
      type: "",
      source: kind === "supplier" ? "Alibaba" : "",
      location: "",
      contact: "",
      phone: "",
      email: "",
      messenger: "",
      url: "",
      stage: "În evaluare",
      notes: "",
      offers: [],
      routes: [],
    },
  };
}
export function newOffer(): Quote {
  return {
    name: "",
    quantity: "",
    minimum: "",
    unit: "buc.",
    price: "",
    currency: "USD",
    notes: "",
  };
}
export function newRoute(): Freight {
  return {
    mode: "Aerian",
    origin: "China",
    destination: "România",
    cost: "",
    currency: "USD",
    basis: "kg",
    duration: "",
    terms: "",
    notes: "",
  };
}
export const normalizePartnerText = (value: string) =>
  value
    .toLocaleLowerCase("ro")
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim();
export function matchesPartner(profile: Profile, search: string) {
  const key = normalizePartnerText(search);
  if (!key) return true;
  const { offers, routes, ...fields } = profile;
  return normalizePartnerText(
    [
      ...Object.values(fields),
      ...offers.flatMap((q) => Object.values(q)),
      ...routes.flatMap((r) => Object.values(r)),
    ].join(" "),
  ).includes(key);
}
