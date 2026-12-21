import { giftCardTemplates, type GiftCardSelection } from "@/lib/gift-cards";
const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]!,
  );
/** Self-contained A6 landscape print file, with customer text escaped and no remote assets. */
export function giftCardPrintHtml(card: GiftCardSelection) {
  const template = giftCardTemplates.find((t) => t.id === card.templateId);
  if (!template) throw new Error("Model de felicitare indisponibil.");
  const lang = card.language ?? "ro";
  const heading = escapeHtml(template[lang]);
  return `<!doctype html><html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading}</title><style>@page{size:A6 landscape;margin:0}*{box-sizing:border-box}body{margin:0;background:#eee;font-family:Georgia,serif;color:${template.ink}}article{width:148mm;height:105mm;padding:9mm;background:${template.paper};display:grid;place-items:center;print-color-adjust:exact;-webkit-print-color-adjust:exact}section{width:100%;height:100%;border:1.5mm double ${template.accent};padding:5mm;display:grid;align-content:center;justify-items:center;gap:3mm;text-align:center;overflow-wrap:anywhere}h1{font-size:21pt;font-weight:normal;margin:0;line-height:1.15}p{font-size:12pt;line-height:1.35;white-space:pre-wrap;max-width:100%;margin:0}span{font-size:24pt}footer{font-size:8pt;letter-spacing:2pt}@media print{body{background:transparent}}</style></head><body><article><section><span aria-hidden="true">${escapeHtml(template.symbol)}</span><h1>${heading}</h1>${card.message ? `<p>${escapeHtml(card.message)}</p>` : ""}<footer>CUTIUȚA MAGICĂ</footer></section></article></body></html>`;
}
export function downloadGiftCard(card: GiftCardSelection, index: number) {
  const blob = new Blob([giftCardPrintHtml(card)], { type: "text/html;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `felicitare-${index + 1}-${card.templateId}.html`;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
