import { giftCardTemplates, type GiftCardSelection } from "@/lib/gift-cards";
export function GiftCardDesign({ card }: { card: GiftCardSelection }) {
  const template = giftCardTemplates.find((value) => value.id === card.templateId);
  if (!template) return null;
  return (
    <div
      style={{
        background: template.paper,
        color: template.ink,
        border: `2px solid ${template.accent}`,
        borderRadius: 8,
        padding: "14px 10px",
        textAlign: "center",
        aspectRatio: "3 / 2",
        display: "grid",
        alignContent: "center",
        gap: 4,
        overflowWrap: "anywhere",
        fontFamily: "Georgia, serif",
      }}
    >
      <span aria-hidden style={{ fontSize: "1.7rem", lineHeight: 1 }}>
        {template.symbol}
      </span>
      <strong style={{ fontSize: "clamp(.85rem,2vw,1.15rem)", fontWeight: 500 }}>
        {template[card.language ?? "ro"]}
      </strong>
      {card.message && (
        <span style={{ fontSize: ".85rem", whiteSpace: "pre-wrap" }}>{card.message}</span>
      )}
      <span style={{ fontSize: ".66rem", letterSpacing: ".1em" }}>CUTIUȚA MAGICĂ</span>
    </div>
  );
}
