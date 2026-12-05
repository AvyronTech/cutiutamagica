export async function workshopRequest<T>(path: string, body?: unknown): Promise<T> {
  const r = await fetch(
    "/api/v1/admin/workshop/" + path,
    body
      ? {
          method: "PUT",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(body),
        }
      : undefined,
  );
  const out = (await r.json()) as { data: T; error?: string };
  if (!r.ok) throw Error(out.error ?? "Acțiune indisponibilă.");
  return out.data;
}
