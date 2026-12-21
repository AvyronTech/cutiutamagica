import { downloadGiftCard } from "@/features/gift-abroad/print-card";
import { GiftCardDesign } from "@/features/gift-abroad/GiftCardDesign";
import type { GiftCardSelection } from "@/lib/gift-cards";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
export function OrderGiftPanel({ orderId }: { orderId: string }) {
  const query = useQuery({
    queryKey: ["admin", "order-gift", orderId],
    retry: false,
    queryFn: async () => {
      const r = await fetch("/api/v1/admin/orders/" + encodeURIComponent(orderId) + "/gift");
      if (!r.ok) throw Error();
      return (
        (await r.json()) as {
          data: null | {
            dedication: string;
            cards?: GiftCardSelection[];
            url: string | null;
            expiresAt: string;
            invoiceDelivery: string;
            invoiceSentAt: string | null;
            recipient: {
              full_name: string;
              phone_e164: string;
              line1: string;
              city: string;
              county: string;
            };
          };
        }
      ).data;
    },
  });
  const gift = query.data;
  if (query.isError)
    return (
      <p role="alert" className="mt-3 text-sm text-amber-200">
        Instrucțiunile cadoului nu pot fi încărcate. Verifică înainte de ambalare.
      </p>
    );
  if (!gift) return null;
  return (
    <section className="my-3 rounded-xl border border-amber-400/40 bg-amber-400/5 p-3 text-sm text-slate-200">
      <h3 className="font-semibold text-amber-100">Magic Gift Mode · Pregătire cadou</h3>
      <ul className="my-2 list-disc pl-4">
        <li>
          Fără etichete comerciale cu preț. Păstrează etichetele obligatorii de siguranță și
          trasabilitate.
        </li>
        <li>Factura se transmite cumpărătorului, nu se introduce în colet.</li>
        <li>Verifică opțiunile de parfumare pe fiecare exemplar.</li>
      </ul>
      <p className="my-2">
        Factura către cumpărător:{" "}
        {{
          pending: "după emitere",
          sending: "în curs de transmitere — verifică înainte de retrimitere",
          sent: "transmisă",
          needs_review: "necesită verificare în jurnalul furnizorului",
        }[gift.invoiceDelivery] ?? gift.invoiceDelivery}
      </p>
      <p>
        Destinatar colet: <strong>{gift.recipient.full_name}</strong> · {gift.recipient.phone_e164}
      </p>
      <p>
        {[gift.recipient.line1, gift.recipient.city, gift.recipient.county]
          .filter(Boolean)
          .join(", ")}
      </p>
      {Boolean(gift.cards?.length) && (
        <div className="my-3">
          <h4 className="font-semibold">Felicitări de atelier · {gift.cards?.length}</h4>
          <div className="grid gap-3 sm:grid-cols-2">
            {gift.cards?.map((card, index) => (
              <div key={index}>
                <GiftCardDesign card={card} />
                <button
                  type="button"
                  className="mt-2 rounded-lg border border-amber-400/40 px-3 py-2 text-sm"
                  onClick={() => downloadGiftCard(card, index)}
                >
                  Descarcă pentru imprimare · A6
                </button>
              </div>
            ))}
          </div>
        </div>
      )}
      {gift.url && (
        <>
          <p className="my-2 whitespace-pre-wrap break-words">{gift.dedication}</p>
          <a className="underline" href={gift.url} target="_blank" rel="noreferrer">
            Deschide dedicația / QR
          </a>
          <QRCodeSVG
            value={gift.url}
            size={108}
            marginSize={4}
            className="mt-2"
            title="QR dedicație"
          />
          <small>
            Acces până la {new Date(gift.expiresAt).toLocaleDateString("ro-RO")}. QR separat de
            Magic ID; fără acces la comandă sau factură.
          </small>
        </>
      )}
    </section>
  );
}
