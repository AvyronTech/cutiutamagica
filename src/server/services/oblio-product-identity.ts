/** Keep fiscal product identity stable while order snapshots retain workshop details. */
export function oblioProductIdentity(line: Record<string, unknown>) {
  const personalization = JSON.parse(String(line.personalization_json || "{}"));
  if (
    line.item_type === "product" &&
    (line.studio_configuration_id || personalization?.source === "admin_manual")
  ) {
    return { name: "Cutiuță muzicală personalizată", sku: "CM-ATELIER-PERS" };
  }
  return { name: String(line.product_name ?? ""), sku: String(line.sku ?? "") };
}
