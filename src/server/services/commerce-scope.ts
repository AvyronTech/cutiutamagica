// Internal SQL fragments use the fixed orders alias "o". Never accept user-supplied SQL.
export const registeredOrderSql = `o.order_status!='draft' AND NOT (o.order_status='pending' AND COALESCE(o.payment_method_requested,'')='card' AND o.paid_bani=0)`;
export const saleOrderSql = `(${registeredOrderSql}) AND o.order_status!='cancelled'`;
