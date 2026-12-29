import { PHONE_DISPLAY, PHONE_TEL } from "@/lib/whatsapp";
import { escapeEmailHtml } from "./email-center";

export const STORE_CONTACT = "contact@cutiutamagica.eu";

export type Section = {
  heading?: string;
  lines?: string[];
  links?: Array<{ label: string; href: string }>;
};

export function customerMessage(title: string, sections: Section[], site: string, en = false) {
  const home = new URL("/", site).href;
  const footer = en ? "Warm wishes,\nThe Cutiuța Magică team" : "Cu drag,\nEchipa Cutiuța Magică";
  const help = en
    ? "You can reply directly to this email."
    : "Ne poți răspunde direct la acest e-mail.";
  const text = [
    title,
    ...sections.map((s) =>
      [s.heading, ...(s.lines ?? []), ...(s.links ?? []).map((l) => l.label + " — " + l.href)]
        .filter(Boolean)
        .join("\n"),
    ),
    footer,
    help,
    STORE_CONTACT + " · " + PHONE_DISPLAY + "\n" + home,
  ].join("\n\n");
  const e = escapeEmailHtml;
  const html = `<div lang="${en ? "en" : "ro"}" dir="ltr" style="max-width:580px;margin:auto;overflow-wrap:anywhere;border:1px solid #e8dfd3;border-radius:12px;overflow:hidden;background:#fff;font:16px/1.55 Arial,sans-serif;color:#35291f"><div style="background:#35271f;color:#fff4dc;padding:18px 22px"><span style="font-size:14px;letter-spacing:1px;color:#edce9c">Cutiuța Magică</span><h1 style="font-size:22px;line-height:1.3;margin:6px 0 0">${e(title)}</h1></div><div style="padding:8px 22px 18px">${sections
    .map(
      (s) =>
        (s.heading
          ? `<h2 style="font-size:18px;color:#664527;margin:20px 0 6px">${e(s.heading)}</h2>`
          : "") +
        (s.lines ?? [])
          .map((line) => `<p style="margin:8px 0">${e(line).replaceAll("\n", "<br>")}</p>`)
          .join("") +
        (s.links ?? [])
          .map(
            (l) =>
              `<p><a style="display:inline-block;background:#f8e9d1;border-radius:8px;color:#513416;font-weight:bold;padding:11px 15px" href="${e(l.href)}">${e(l.label)}</a></p>`,
          )
          .join(""),
    )
    .join("")}
    <p style="margin-top:24px">${e(footer).replace("\n", "<br>")}</p><div style="border-top:1px solid #d8c6b3;padding-top:12px;font-size:14px">${help}<br><a href="mailto:${STORE_CONTACT}">${STORE_CONTACT}</a> · <a href="tel:${PHONE_TEL}">${PHONE_DISPLAY}</a><br><a href="${e(home)}">cutiutamagica.eu</a></div></div></div>`;
  return { text, html };
}

export function invoiceMessage(
  site: string,
  orderNumber: string,
  invoiceNumber: string,
  url: URL,
  gift: boolean,
  en: boolean,
) {
  const subject =
    (en ? "Your invoice" : gift ? "Factura comenzii tale cadou" : "Factura comenzii tale") +
    " · " +
    orderNumber;
  const detail = en
    ? "The carrier has confirmed delivery. Your electronic invoice is ready."
    : "Curierul a confirmat livrarea. Îți mulțumim pentru comandă! Poți deschide factura electronică folosind linkul de mai jos.";
  const privacy = en
    ? "This invoice is for the buyer only. It was not included in the gift parcel."
    : "Documentul fiscal este destinat cumpărătorului și nu este introdus în coletul cadou.";
  return {
    subject,
    ...customerMessage(
      subject,
      [
        {
          lines: [detail, ...(gift ? [privacy] : [])],
          links: [
            { label: (en ? "View invoice " : "Deschide factura ") + invoiceNumber, href: url.href },
          ],
        },
        {
          heading: en ? "Need help?" : "Ai nevoie de ajutor?",
          lines: [
            en
              ? "Reply with your order number if you have any questions about this invoice."
              : "Dacă observi o neconcordanță, răspunde la acest e-mail cu numărul comenzii și detaliul de verificat.",
          ],
        },
      ],
      site,
      en,
    ),
  };
}
