import pool from '@/lib/db/pool';
import type { OrderChannel, SalesReportItem } from '@/types';

/**
 * Screen: Sales Report (/staff/reports)
 * Purpose: Query aggregated completed sales from v_sales_report with optional branch, date, channel, and category filters
 * CRUD: Read
 * Tables: v_sales_report (customer_order, branch, order_item, order_item_add_on, menu_item_size, menu_item, menu_category)
 */
export async function getSalesReport(filters: {
  branchId?: number;
  from?: string;
  to?: string;
  channel?: OrderChannel;
  category?: string;
}): Promise<SalesReportItem[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (filters.branchId !== undefined) {
    conditions.push(`branch_id = $${idx++}`);
    params.push(filters.branchId);
  }
  if (filters.from) {
    conditions.push(`order_date >= $${idx++}`);
    params.push(filters.from);
  }
  if (filters.to) {
    conditions.push(`order_date <= $${idx++}`);
    params.push(filters.to);
  }
  if (filters.channel) {
    conditions.push(`order_channel = $${idx++}`);
    params.push(filters.channel);
  }
  if (filters.category) {
    conditions.push(`category_name = $${idx++}`);
    params.push(filters.category);
  }

  const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query(
    `SELECT to_char(order_date, 'YYYY-MM-DD') AS order_date,
            branch_id, branch_code, branch_name, order_channel,
            category_name, item_name, size_label,
            quantity_sold, item_revenue, add_ons_revenue, total_revenue
     FROM v_sales_report
     ${whereSql}
     ORDER BY order_date DESC, total_revenue DESC`,
    params
  );

  return result.rows.map((r) => ({
    ...r,
    quantity_sold: parseInt(String(r.quantity_sold), 10),
    item_revenue: parseFloat(String(r.item_revenue)),
    add_ons_revenue: parseFloat(String(r.add_ons_revenue)),
    total_revenue: parseFloat(String(r.total_revenue)),
  }));
}
