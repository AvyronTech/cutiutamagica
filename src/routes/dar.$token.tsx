import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { QRCodeSVG } from "qrcode.react";
import { Gift } from "lucide-react";
import { isEnglishStore } from "@/i18n/storefront";
import "@/styles/gift-vote.css";
export const Route = createFileRoute("/dar/$token")({
  component: GiftDedication,
  head: () => ({
    meta: [
      { title: "O melodie pentru tine | Cutiuța Magică" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "referrer", content: "no-referrer" },
      {
        name: "description",
        content: "Un gând personal, alături de o melodie. Dedicație privată Cutiuța Magică.",
      },
    ],
  }),
});
function GiftDedication() {
  const { token } = Route.useParams(),
    en = isEnglishStore(),
    t = (ro: string, english: string) => (en ? english : ro);
  const query = useQuery({
    queryKey: ["gift", token],
    retry: false,
    gcTime: 0,
    queryFn: async () => {
      if (!/^[a-f0-9]{64}$/.test(token)) throw Error();
      const r = await fetch("/api/v1/gift/" + token, {
        cache: "no-store",
        referrerPolicy: "no-referrer",
      });
      if (!r.ok) throw Error();
      return ((await r.json()) as { data: { dedication: string } }).data;
    },
  });
  return (
    <main className="gift-digital">
      <article>
        <Gift size={28} />
        <p>Cutiuța Magică · {t("Un gând care rămâne", "A thought to keep")}</p>
        <h1>{t("O melodie pentru tine.", "A melody for you.")}</h1>
        {query.data ? (
          <>
            <blockquote>{query.data.dedication}</blockquote>
            <QRCodeSVG
              value={"https://cutiutamagica.eu/dar/" + token}
              size={120}
              marginSize={4}
              title={t("QR pentru această dedicație", "QR for this dedication")}
            />
            <small>
              {t(
                "Un mesaj personal. Păstrează linkul doar pentru voi.",
                "A personal message. Keep the link just for you.",
              )}
            </small>
          </>
        ) : (
          <p role="status">
            {query.isPending
              ? t("Pregătim dedicația…", "Opening your dedication…")
              : t(
                  "Această dedicație nu este disponibilă sau linkul a expirat.",
                  "This dedication is unavailable or the link has expired.",
                )}
          </p>
        )}
        <Link to="/produse">{t("Descoperă cutiuțele muzicale", "Discover our music boxes")}</Link>
      </article>
    </main>
  );
}
