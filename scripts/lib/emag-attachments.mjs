// Shared by the Worker adapter and the outbound collector. Never infer document ownership.
export function orderAttachments(raw, orderId) {
  const validId = (id) =>
    /^\d{1,10}$/.test(String(id)) && Number(id) > 0 && Number(id) <= 4294967295;
  const fail = () => {
    throw new Error("EMAG_ATTACHMENTS_UNVERIFIED");
  };
  if (!validId(orderId) || !Array.isArray(raw) || raw.length > 100) fail();
  const result = [];
  for (const group of raw) {
    if (!group || typeof group !== "object") fail();
    if ("attachments" in group) {
      if (
        !validId(group.order_mkt_id) ||
        !Array.isArray(group.attachments) ||
        ![2, 3].includes(Number(group.order_type))
      )
        fail();
      if (Number(group.order_mkt_id) !== Number(orderId) || Number(group.order_type) !== 3)
        continue;
      for (const item of group.attachments) add(item, true);
    } else {
      // Older flat responses are usable only when each document explicitly identifies its order.
      if (!validId(group.order_id)) fail();
      if (Number(group.order_id) !== Number(orderId)) continue;
      if (group.order_type != null && Number(group.order_type) !== 3) continue;
      add(group, false);
    }
  }
  function add(item, grouped) {
    if (
      !item ||
      typeof item !== "object" ||
      !Number.isInteger(Number(item.type)) ||
      Number(item.type) < 1
    )
      fail();
    if (grouped && item.order_id != null && Number(item.order_id) !== Number(orderId)) fail();
    result.push({ ...item, type: Number(item.type), order_id: Number(orderId) });
    if (result.length > 40) fail();
  }
  return result;
}
