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
  return (
    <details className={footer ? "work-return" : "work-return-inline"}>
      <summary>{storeText("Returul unei cutiuțe personalizate")}</summary>
      <p>{storeText(query.data)}</p>
    </details>
  );
}
