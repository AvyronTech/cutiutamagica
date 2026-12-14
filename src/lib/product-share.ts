export type ProductShareTarget = {
  id: "whatsapp" | "telegram" | "email" | "sms" | "facebook";
  label: string;
  group: "mesaje" | "retele";
  href: string;
};

type ProductShareInput = {
  id: string;
  name: string;
  tagline: string;
  english?: boolean;
};

export function productCanonicalUrl(productId: string, english = false) {
  return `https://cutiutamagica.eu${english ? languagePair(productPath(productId))!.en : productPath(productId)}`;
}

export function productShareMessage(name: string, tagline: string, english = false) {
  return english
    ? `I found ${name} from Cutiuța Magică — ${tagline}`
    : `Am găsit ${name} de la Cutiuța Magică — ${tagline}`;
}

export function productShareTargets({
  id,
  name,
  tagline,
  english = false,
}: ProductShareInput): ProductShareTarget[] {
  const url = productCanonicalUrl(id, english);
  const message = productShareMessage(name, tagline, english);
  const encodedUrl = encodeURIComponent(url);
  const encodedMessage = encodeURIComponent(message);
  const messageWithUrl = encodeURIComponent(`${message}\n${url}`);

  return [
    {
      id: "whatsapp",
      label: "WhatsApp",
      group: "mesaje",
      href: `https://wa.me/?text=${messageWithUrl}`,
    },
    {
      id: "telegram",
      label: "Telegram",
      group: "mesaje",
      href: `https://t.me/share/url?url=${encodedUrl}&text=${encodedMessage}`,
    },
    {
      id: "email",
      label: "Email",
      group: "mesaje",
      href: `mailto:?subject=${encodeURIComponent(`${english ? "A gift idea" : "O idee de cadou"}: ${name}`)}&body=${messageWithUrl}`,
    },
    {
      id: "sms",
      label: "SMS",
      group: "mesaje",
      href: `sms:?body=${messageWithUrl}`,
    },
    {
      id: "facebook",
      label: "Facebook",
      group: "retele",
      href: `https://www.facebook.com/sharer/sharer.php?u=${encodedUrl}`,
    },
  ];
}
import { productPath } from "@/lib/product-url";

import { languagePair } from "./store-languages";
