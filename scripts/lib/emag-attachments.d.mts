export function orderAttachments(
  raw: unknown,
  orderId: number,
): Array<{
  type: number;
  order_id: number;
  name?: string | null;
  url?: string | null;
  [key: string]: unknown;
}>;
