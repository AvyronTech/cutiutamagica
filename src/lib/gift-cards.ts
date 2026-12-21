/** Printable atelier greeting cards. The same template IDs are used in checkout and production. */
export const GIFT_CARD_PRICE_BANI = 2500;
export const giftCardTemplates = [
  {
    id: "dor",
    ro: "Mi-e dor de tine",
    en: "Missing you",
    symbol: "☾",
    paper: "#e9dcba",
    ink: "#553728",
    accent: "#aa8051",
  },
  {
    id: "love",
    ro: "Cu toată dragostea",
    en: "With all my love",
    symbol: "♡",
    paper: "#f3d9d4",
    ink: "#782f43",
    accent: "#c07883",
  },
  {
    id: "birthday",
    ro: "La mulți ani!",
    en: "Happy birthday!",
    symbol: "✧",
    paper: "#f3e4bb",
    ink: "#664424",
    accent: "#b6873d",
  },
  {
    id: "thanks",
    ro: "Îți mulțumesc",
    en: "Thank you",
    symbol: "❧",
    paper: "#e5e9d8",
    ink: "#3e5a43",
    accent: "#8b9b66",
  },
  {
    id: "home",
    ro: "Acasă, în gând",
    en: "Home in my thoughts",
    symbol: "⌂",
    paper: "#ecdbc4",
    ink: "#593e32",
    accent: "#ac7556",
  },
  {
    id: "sun",
    ro: "Ești raza mea de soare",
    en: "You are my sunshine",
    symbol: "☀",
    paper: "#f8e9ba",
    ink: "#80501c",
    accent: "#c99636",
  },
  {
    id: "stars",
    ro: "Sub aceleași stele",
    en: "Under the same stars",
    symbol: "✦",
    paper: "#24334d",
    ink: "#fff0c8",
    accent: "#c7a86c",
  },
  {
    id: "anniversary",
    ro: "Încă o amintire împreună",
    en: "Another memory together",
    symbol: "∞",
    paper: "#ead5cc",
    ink: "#603e52",
    accent: "#a9798b",
  },
  {
    id: "family",
    ro: "Pentru familia mea",
    en: "For my family",
    symbol: "❦",
    paper: "#e8e2d5",
    ink: "#3c5143",
    accent: "#a58c64",
  },
  {
    id: "encourage",
    ro: "Cred în tine",
    en: "I believe in you",
    symbol: "✵",
    paper: "#dce6ec",
    ink: "#34536e",
    accent: "#7596a6",
  },
  {
    id: "season",
    ro: "Sărbători cu suflet",
    en: "Warm holiday wishes",
    symbol: "❄",
    paper: "#25463b",
    ink: "#fff1d2",
    accent: "#d0b674",
  },
  {
    id: "just-because",
    ro: "Pur și simplu, pentru tine",
    en: "Simply, for you",
    symbol: "♪",
    paper: "#f1e7d4",
    ink: "#584233",
    accent: "#b1915d",
  },
] as const;
export type GiftCardTemplateId = (typeof giftCardTemplates)[number]["id"];
export type GiftCardSelection = {
  templateId: GiftCardTemplateId;
  message: string;
  language?: "ro" | "en";
};
export const giftCardIds = giftCardTemplates.map((template) => template.id);
export const giftCountries =
  "AD AE AF AG AI AL AM AO AQ AR AS AT AU AW AX AZ BA BB BD BE BF BG BH BI BJ BL BM BN BO BQ BR BS BT BV BW BY BZ CA CC CD CF CG CH CI CK CL CM CN CO CR CU CV CW CX CY CZ DE DJ DK DM DO DZ EC EE EG EH ER ES ET FI FJ FK FM FO FR GA GB GD GE GF GG GH GI GL GM GN GP GQ GR GS GT GU GW GY HK HM HN HR HT HU ID IE IL IM IN IO IQ IR IS IT JE JM JO JP KE KG KH KI KM KN KP KR KW KY KZ LA LB LC LI LK LR LS LT LU LV LY MA MC MD ME MF MG MH MK ML MM MN MO MP MQ MR MS MT MU MV MW MX MY MZ NA NC NE NF NG NI NL NO NP NR NU NZ OM PA PE PF PG PH PK PL PM PN PR PS PT PW PY QA RE RO RS RU RW SA SB SC SD SE SG SH SI SJ SK SL SM SN SO SR SS ST SV SX SY SZ TC TD TF TG TH TJ TK TL TM TN TO TR TT TV TW TZ UA UG UM US UY UZ VA VC VE VG VI VN VU WF WS YE YT ZA ZM ZW".split(
    " ",
  );
