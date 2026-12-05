import { storeText } from "@/i18n/storefront";
import { useQuery } from "@tanstack/react-query";
export function ReturnBenefit() {
  const query = useQuery({
    queryKey: ["workshop-return-benefit"],
    staleTime: 60000,
    queryFn: async () => {
      const r = await fetch("/api/v1/workshop/return-benefit");
      if (!r.ok) return null;
      return ((await r.json()) as { data: string | null }).data;
    },
  });
  return query.data ? <p>{storeText(query.data)}</p> : null;
}
