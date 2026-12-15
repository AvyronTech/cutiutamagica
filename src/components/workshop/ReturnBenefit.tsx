import { storeText } from "@/i18n/storefront";
import { useQuery } from "@tanstack/react-query";
export function ReturnBenefit({ footer = false }: { footer?: boolean }) {
  const query = useQuery({
    queryKey: ["workshop-return-benefit"],
    staleTime: 60000,
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop/return-benefit");
      if (!r.ok) return null;
      return ((await r.json()) as { data: string | null }).data;
    },
  });
  if (!query.data) return null;
  if (footer) {
    return (
      <section className="work-return" aria-labelledby="work-return-heading">
        <h2 id="work-return-heading">{storeText("Returul unei cutiuțe personalizate")}</h2>
        <p>{storeText(query.data)}</p>
      </section>
    );
  }
  return <p>{storeText(query.data)}</p>;
}
