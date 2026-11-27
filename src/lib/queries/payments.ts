import pool from '@/lib/db/pool';
import type { OrderTotals, Payment, PaymentMethod } from '@/types';

/**
 * Screen: Billing & Simulated Payment (/staff/billing/[id])
 * Purpose: Generate bill for an order by invoking sp_generate_bill and returning totals from v_order_totals
 * CRUD: Update
 * Tables: customer_order, restaurant_table, v_order_totals
 */
export async function generateBill(
  orderId: number,
  cashierId: number
): Promise<{ order_id: number; order_status: string; totals: OrderTotals }> {
  await pool.query(`SELECT sp_generate_bill($1, $2)`, [orderId, cashierId]);

  const totalsRes = await pool.query<OrderTotals>(
    `SELECT order_id, items_total, add_ons_total, grand_total
     FROM v_order_totals
     WHERE order_id = $1`,
    [orderId]
  );

  const row = totalsRes.rows[0];
  return {
    order_id: orderId,
    order_status: 'BILLED',
    totals: {
      order_id: orderId,
      items_total: parseFloat(String(row?.items_total ?? 0)),
      add_ons_total: parseFloat(String(row?.add_ons_total ?? 0)),
      grand_total: parseFloat(String(row?.grand_total ?? 0)),
    },
  };
}

/**
 * Screen: Billing & Simulated Payment (/staff/billing/[id])
 * Purpose: Record a simulated payment by invoking sp_record_payment and returning the created/updated payment row
 * CRUD: Create, Update
 * Tables: payment, customer_order, restaurant_table
 */
export async function recordSimulatedPayment(
  orderId: number,
  method: PaymentMethod,
  cashierId: number
): Promise<Payment> {
  await pool.query(`SELECT sp_record_payment($1, $2, $3)`, [orderId, method, cashierId]);

  const payRes = await pool.query<Payment>(
    `SELECT payment_id, order_id, method_name, payment_status, amount, paid_at
     FROM payment
     WHERE order_id = $1`,
    [orderId]
  );

  const row = payRes.rows[0];
  return {
    ...row,
    amount: parseFloat(String(row.amount)),
  };
}

/**
 * Screen: Billing & Simulated Payment (/staff/billing/[id]), Order Detail (/staff/orders/[id])
 * Purpose: Fetch payment record for an order if it exists
 * CRUD: Read
 * Tables: payment
 */
export async function getPaymentByOrderId(orderId: number): Promise<Payment | null> {
  const result = await pool.query<Payment>(
    `SELECT payment_id, order_id, method_name, payment_status, amount, paid_at
     FROM payment
     WHERE order_id = $1`,
    [orderId]
  );
  if (!result.rows[0]) return null;
  return {
    ...result.rows[0],
    amount: parseFloat(String(result.rows[0].amount)),
  };
}

/**
 * Screen: Billing & Simulated Payment (/staff/billing/[id])
 * Purpose: Fetch order's branch_id for branch-scoping verification before billing/payment
 * CRUD: Read
 * Tables: customer_order
 */
export async function getOrderBranchId(orderId: number): Promise<number | null> {
  const result = await pool.query<{ branch_id: number }>(
    `SELECT branch_id FROM customer_order WHERE order_id = $1`,
    [orderId]
  );
  return result.rows[0]?.branch_id ?? null;
}
