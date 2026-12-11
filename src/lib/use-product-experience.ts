import { useQuery } from "@tanstack/react-query";
export type ProductExperience = {
  product: { id: string; slug: string; name: string };
  gallery: Array<{
    id: string;
    media_type: string;
    slot_code: string;
    title: string | null;
    promo_text_ro: string | null;
    alt_text: string | null;
    url: string;
  }>;
  audio: {
    display_name: string | null;
    media_id: string;
    mime_type: string | null;
    duration_seconds: number | null;
    url: string;
  } | null;
  spin360: {
    spin_type: "image_sequence" | "turntable_video" | "glb_model";
    coverUrl: string | null;
    primaryMediaUrl: string | null;
    frames: Array<{
      media_id: string;
      frame_index: number;
      angle_degrees: number | null;
      url: string;
    }>;
  } | null;
  animation: {
    title: string | null;
    duration_seconds: number | null;
    autoplay_muted_preview: number;
    videoUrl: string;
    posterUrl: string | null;
  } | null;
};

async function loadProductExperience(slug: string): Promise<ProductExperience | null> {
  const response = await fetch(`/api/v1/catalog/products/${encodeURIComponent(slug)}/experience`);
  if (response.status === 404) return null;
  if (!response.ok) throw new Error("Experiența media nu este disponibilă.");
  const payload = (await response.json()) as { data: ProductExperience };
  return payload.data;
}

export function useProductExperience(slug: string, enabled = true) {
  return useQuery({
    enabled,
    queryKey: ["product-experience", slug],
    queryFn: () => loadProductExperience(slug),
    staleTime: 5 * 60_000,
    refetchOnWindowFocus: false,
    retry: 1,
  });
}
