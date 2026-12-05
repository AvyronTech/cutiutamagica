import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useShop } from "@/store/shop";
export const Route = createFileRoute("/magic-id/$token")({
  component: Identity,
  head: () => ({
    meta: [
      { name: "description", content: "Descoperă identitatea și povestea cutiuței tale muzicale." },
      {
        property: "og:description",
        content: "Descoperă identitatea și povestea cutiuței tale muzicale.",
      },
      { property: "og:title", content: "Identitatea cutiuței | Cutiuța Magică" },
      { name: "twitter:title", content: "Identitatea cutiuței | Cutiuța Magică" },
      {
        name: "twitter:description",
        content: "Descoperă identitatea și povestea cutiuței tale muzicale.",
      },
      { property: "og:image", content: "https://cutiutamagica.eu/partajare/magic-id.jpg" },
      { name: "twitter:image", content: "https://cutiutamagica.eu/partajare/magic-id.jpg" },
      { title: "Identitatea cutiuței | Cutiuța Magică" },
      { name: "robots", content: "noindex, nofollow, noarchive" },
      { name: "referrer", content: "no-referrer" },
    ],
  }),
});
function Identity() {
  const { token } = Route.useParams(),
    { products } = useShop();
  const query = useQuery({
    queryKey: ["magic-id", token],
    retry: false,
    queryFn: async () => {
      const r = await fetch("/api/v1/magic-id/" + encodeURIComponent(token));
      if (!r.ok) throw Error();
      return (
        (await r.json()) as {
          data: {
            edition: { name: string; number: number; total: number; story: string } | null;
            serial: string;
            model: string;
            slug: string;
            melody: string;
            story: string;
            finish: string;
          };
        }
      ).data;
    },
  });
  const item = query.data,
    p = products.find((x) => x.id === item?.slug);
  return (
    <main className="mx-auto max-w-3xl space-y-4 p-6 py-12">
      {item ? (
        <>
          <p>Magic ID · {item.serial}</p>
          <h1 className="font-serif text-4xl">{item.model}</h1>
          {p && <img className="max-h-72 rounded-xl" src={p.image} alt={p.name} />}
          <p>
            {item.finish} · {item.melody}
          </p>
          <p>{item.story}</p>
          {item.edition && (
            <section>
              <h2>Certificat de ediție limitată</h2>
              <strong>{item.edition.name}</strong>
              <p>
                Exemplarul {item.edition.number} din {item.edition.total}
              </p>
              <p>{item.edition.story}</p>
            </section>
          )}
        </>
      ) : (
        <h1>{query.isLoading ? "Se caută exemplarul…" : "Identificatorul nu a fost găsit."}</h1>
      )}
      <Link to="/produse">Descoperă colecția</Link>
    </main>
  );
}
