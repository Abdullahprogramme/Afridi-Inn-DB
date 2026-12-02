import { pool } from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/tx';
import type {
  ButcherQueueItem,
  CustomerOrder,
  KitchenQueueItem,
  LineStatus,
  OrderChannel,
  OrderItem,
  OrderItemAddOn,
  OrderStatus,
  OrderTotals,
  OrderTrackingInfo,
  PlaceOrderItemInput,
} from '@/types';

export interface OrderFilters {
  branchId?: number;
  status?: OrderStatus;
  channel?: OrderChannel;
  date?: string;
}

export interface ApproverRecord {
  employee_id: number;
  branch_id: number | null;
  role: string;
  password_hash: string;
  is_active: boolean;
}

export interface DispatchQueueItem {
  order_id: number;
  branch_id: number;
  bill_number: string;
  order_channel: OrderChannel;
  table_id: number | null;
  table_no: number | null;
  customer_name: string | null;
  customer_phone: string | null;
  items_count: number;
  special_instructions: string | null;
  created_at: string;
  updated_at: string;
}

/**
 * Screen: Online Order (/order)
 * Purpose: Resolve active branch_id from public branch_code (e.g. KHI1).
 * CRUD: Read
 * Tables: branch
 */
export async function getActiveBranchByCode(
  branchCode: string
): Promise<{ branch_id: number; branch_code: string } | null> {
  const result = await pool.query<{ branch_id: number; branch_code: string }>(
    `SELECT branch_id, branch_code
     FROM branch
     WHERE UPPER(branch_code) = UPPER($1)
       AND is_active = TRUE`,
    [branchCode.trim()]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Orders List (/staff/orders) & Staff Home (/staff)
 * Purpose: List orders scoped by branch (optional for OWNER) with status, channel, and date filters.
 * CRUD: Read
 * Tables: customer_order, branch, restaurant_table, customer, v_order_totals
 */
export async function listOrders(filters: OrderFilters): Promise<CustomerOrder[]> {
  const conditions: string[] = [];
  const params: unknown[] = [];

  if (filters.branchId !== undefined) {
    params.push(filters.branchId);
    conditions.push(`co.branch_id = $${params.length}`);
  }
  if (filters.status) {
    params.push(filters.status);
    conditions.push(`co.order_status = $${params.length}`);
  }
  if (filters.channel) {
    params.push(filters.channel);
    conditions.push(`co.order_channel = $${params.length}`);
  }
  if (filters.date) {
    params.push(filters.date);
    conditions.push(`co.order_date = $${params.length}::DATE`);
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

  const result = await pool.query<CustomerOrder>(
    `SELECT
       co.order_id,
       co.branch_id,
       co.customer_id,
       co.table_id,
       co.created_by_employee_id,
       co.assigned_butcher_id,
       co.assigned_chef_id,
       co.dispatched_by_employee_id,
       co.cashier_employee_id,
       co.approved_by_employee_id,
       co.order_channel,
       co.order_date::TEXT AS order_date,
       co.daily_order_number,
       co.bill_number,
       co.tracking_token,
       co.order_status,
       co.special_instructions,
       co.cancellation_reason,
       co.created_at,
       co.updated_at,
       b.branch_code,
       rt.table_no,
       c.customer_name,
       c.phone AS customer_phone,
       json_build_object(
         'order_id', vt.order_id,
         'items_total', vt.items_total::FLOAT,
         'add_ons_total', vt.add_ons_total::FLOAT,
         'grand_total', vt.grand_total::FLOAT
       ) AS totals
     FROM customer_order co
     JOIN branch b ON b.branch_id = co.branch_id
     LEFT JOIN restaurant_table rt ON rt.table_id = co.table_id
     LEFT JOIN customer c ON c.customer_id = co.customer_id
     LEFT JOIN v_order_totals vt ON vt.order_id = co.order_id
     ${whereClause}
     ORDER BY co.created_at DESC`,
    params
  );

  return result.rows;
}

/**
 * Screen: Order Detail (/staff/orders/[id]) & Billing (/staff/billing/[id])
 * Purpose: Fetch complete order header, totals, line items, and add-ons scoped to branch.
 * CRUD: Read
 * Tables: customer_order, branch, restaurant_table, customer, v_order_totals, order_item, menu_item_size, menu_item, order_item_add_on, add_on
 */
export async function getOrderDetail(
  orderId: number,
  branchId?: number
): Promise<CustomerOrder | null> {
  const params: unknown[] = [orderId];
  let branchCondition = '';
  if (branchId !== undefined) {
    params.push(branchId);
    branchCondition = `AND co.branch_id = $${params.length}`;
  }

  const orderRes = await pool.query<CustomerOrder>(
    `SELECT
       co.order_id,
       co.branch_id,
       co.customer_id,
       co.table_id,
       co.created_by_employee_id,
       co.assigned_butcher_id,
       co.assigned_chef_id,
       co.dispatched_by_employee_id,
       co.cashier_employee_id,
       co.approved_by_employee_id,
       co.order_channel,
       co.order_date::TEXT AS order_date,
       co.daily_order_number,
       co.bill_number,
       co.tracking_token,
       co.order_status,
       co.special_instructions,
       co.cancellation_reason,
       co.created_at,
       co.updated_at,
       b.branch_code,
       rt.table_no,
       c.customer_name,
       c.phone AS customer_phone,
       json_build_object(
         'order_id', vt.order_id,
         'items_total', vt.items_total::FLOAT,
         'add_ons_total', vt.add_ons_total::FLOAT,
         'grand_total', vt.grand_total::FLOAT
       ) AS totals
     FROM customer_order co
     JOIN branch b ON b.branch_id = co.branch_id
     LEFT JOIN restaurant_table rt ON rt.table_id = co.table_id
     LEFT JOIN customer c ON c.customer_id = co.customer_id
     LEFT JOIN v_order_totals vt ON vt.order_id = co.order_id
     WHERE co.order_id = $1 ${branchCondition}`,
    params
  );

  const order = orderRes.rows[0];
  if (!order) return null;

  const itemsRes = await pool.query<OrderItem>(
    `SELECT
       oi.order_item_id,
       oi.order_id,
       oi.size_id,
       oi.quantity,
       oi.unit_price_at_order::FLOAT AS unit_price_at_order,
       oi.line_status,
       oi.item_notes,
       mi.item_name,
       mis.size_label,
       mi.requires_butcher
     FROM order_item oi
     JOIN menu_item_size mis ON mis.size_id = oi.size_id
     JOIN menu_item mi ON mi.menu_item_id = mis.menu_item_id
     WHERE oi.order_id = $1
     ORDER BY oi.order_item_id ASC`,
    [orderId]
  );

  const addOnsRes = await pool.query<OrderItemAddOn>(
    `SELECT
       oia.order_item_id,
       oia.add_on_id,
       oia.quantity,
       oia.unit_price_at_order::FLOAT AS unit_price_at_order,
       ao.add_on_name
     FROM order_item_add_on oia
     JOIN order_item oi ON oi.order_item_id = oia.order_item_id
     JOIN add_on ao ON ao.add_on_id = oia.add_on_id
     WHERE oi.order_id = $1
     ORDER BY oia.add_on_id ASC`,
    [orderId]
  );

  const addOnsByLine = new Map<number, OrderItemAddOn[]>();
  for (const row of addOnsRes.rows) {
    const list = addOnsByLine.get(row.order_item_id) ?? [];
    list.push(row);
    addOnsByLine.set(row.order_item_id, list);
  }

  order.items = itemsRes.rows.map((item) => ({
    ...item,
    add_ons: addOnsByLine.get(item.order_item_id) ?? [],
  }));

  return order;
}

/**
 * Screen: New Dine-In Order (/staff/orders/new) & Online Order (/order)
 * Purpose: Atomically create a dine-in or online order via sp_place_order and return summary fields.
 * CRUD: Create
 * Tables: customer, customer_order, order_item, order_item_add_on, restaurant_table, v_order_totals
 */
export async function placeOrder(params: {
  branchId: number;
  channel: OrderChannel;
  tableId: number | null;
  customerName: string | null;
  customerPhone: string | null;
  employeeId: number | null;
  instructions: string | null;
  items: PlaceOrderItemInput[];
  onlinePaymentMethod?: 'Online' | 'Cash';
}): Promise<{
  order_id: number;
  bill_number: string;
  tracking_token: string | null;
  order_status: OrderStatus;
  grand_total: number;
}> {
  return withTransaction(async (client) => {
    const spRes = await client.query<{ order_id: number }>(
      `SELECT sp_place_order($1, $2, $3, $4, $5, $6, $7, $8::JSONB) AS order_id`,
      [
        params.branchId,
        params.channel,
        params.tableId,
        params.customerName,
        params.customerPhone,
        params.employeeId,
        params.instructions,
        JSON.stringify(params.items),
      ]
    );

    const orderId = spRes.rows[0].order_id;

    const summaryRes = await client.query<{
      order_id: number;
      bill_number: string;
      tracking_token: string | null;
      order_status: OrderStatus;
      grand_total: number;
    }>(
      `SELECT
         co.order_id,
         co.bill_number,
         co.tracking_token,
         co.order_status,
         COALESCE(vt.grand_total, 0)::FLOAT AS grand_total
       FROM customer_order co
       LEFT JOIN v_order_totals vt ON vt.order_id = co.order_id
       WHERE co.order_id = $1`,
      [orderId]
    );

    const summary = summaryRes.rows[0];

    // Record initial Pending simulated payment for online orders
    if (params.channel === 'ONLINE') {
      const method = params.onlinePaymentMethod ?? 'Online';
      await client.query(
        `INSERT INTO payment (order_id, method_name, payment_status, amount)
         VALUES ($1, $2, 'Pending', $3)
         ON CONFLICT (order_id) DO NOTHING`,
        [orderId, method, summary.grand_total]
      );
    }

    return summary;
  });
}

/**
 * Screen: Order Detail (/staff/orders/[id])
 * Purpose: Modify special instructions and add, update, or remove line items prior to billing.
 * CRUD: Create / Update / Delete
 * Tables: customer_order, order_item, order_item_add_on, menu_item_size, menu_item, add_on
 */
export async function modifyOrderBeforeBilling(params: {
  orderId: number;
  branchId?: number;
  instructions?: string | null;
  addItems: PlaceOrderItemInput[];
  updateItems: Array<{ order_item_id: number; quantity: number; notes?: string | null }>;
  removeItemIds: number[];
}): Promise<boolean> {
  return withTransaction(async (client) => {
    const checkParams: unknown[] = [params.orderId];
    let branchFilter = '';
    if (params.branchId !== undefined) {
      checkParams.push(params.branchId);
      branchFilter = `AND branch_id = $${checkParams.length}`;
    }

    const orderRes = await client.query<{
      order_id: number;
      order_status: OrderStatus;
      order_channel: OrderChannel;
    }>(
      `SELECT order_id, order_status, order_channel
       FROM customer_order
       WHERE order_id = $1 ${branchFilter}
       FOR UPDATE`,
      checkParams
    );

    const order = orderRes.rows[0];
    if (!order) return false;

    if (params.instructions !== undefined) {
      await client.query(
        `UPDATE customer_order
         SET special_instructions = $1
         WHERE order_id = $2`,
        [params.instructions, params.orderId]
      );
    }

    for (const itemId of params.removeItemIds) {
      await client.query(
        `DELETE FROM order_item
         WHERE order_item_id = $1 AND order_id = $2`,
        [itemId, params.orderId]
      );
    }

    for (const upd of params.updateItems) {
      await client.query(
        `UPDATE order_item
         SET quantity = $1,
             item_notes = COALESCE($2, item_notes)
         WHERE order_item_id = $3 AND order_id = $4`,
        [upd.quantity, upd.notes ?? null, upd.order_item_id, params.orderId]
      );
    }

    for (const item of params.addItems) {
      const sizeRes = await client.query<{
        price: string;
        requires_butcher: boolean;
        is_available: boolean;
      }>(
        `SELECT mis.price, mi.requires_butcher, (mc.is_active AND mi.is_available) AS is_available
         FROM menu_item_size mis
         JOIN menu_item mi ON mi.menu_item_id = mis.menu_item_id
         JOIN menu_category mc ON mc.category_id = mi.category_id
         WHERE mis.size_id = $1`,
        [item.size_id]
      );

      const sizeRow = sizeRes.rows[0];
      if (!sizeRow || !sizeRow.is_available) {
        const err = new Error(`Menu item size ID ${item.size_id} is unavailable or not found.`) as Error & {
          code?: string;
        };
        err.code = 'P0001';
        throw err;
      }

      const initialLineStatus: LineStatus =
        order.order_channel === 'ONLINE' && order.order_status === 'PLACED'
          ? 'PENDING'
          : sizeRow.requires_butcher
            ? 'AT_BUTCHER'
            : 'PENDING';

      const insertedLine = await client.query<{ order_item_id: number }>(
        `INSERT INTO order_item (
           order_id, size_id, quantity, unit_price_at_order, line_status, item_notes
         ) VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING order_item_id`,
        [
          params.orderId,
          item.size_id,
          item.quantity,
          sizeRow.price,
          initialLineStatus,
          item.notes ?? null,
        ]
      );

      const newLineId = insertedLine.rows[0].order_item_id;

      for (const addOn of item.add_ons ?? []) {
        const addOnRes = await client.query<{ price: string; is_available: boolean }>(
          `SELECT price, is_available FROM add_on WHERE add_on_id = $1`,
          [addOn.add_on_id]
        );
        const addOnRow = addOnRes.rows[0];
        if (!addOnRow || !addOnRow.is_available) {
          const err = new Error(`Add-on ID ${addOn.add_on_id} is unavailable or not found.`) as Error & {
            code?: string;
          };
          err.code = 'P0001';
          throw err;
        }

        await client.query(
          `INSERT INTO order_item_add_on (
             order_item_id, add_on_id, quantity, unit_price_at_order
           ) VALUES ($1, $2, $3, $4)`,
          [newLineId, addOn.add_on_id, addOn.quantity, addOnRow.price]
        );
      }
    }

    return true;
  });
}

/**
 * Screen: Staff Orders List (/staff/orders)
 * Purpose: Confirm a PLACED online order via sp_confirm_online_order within branch scope.
 * CRUD: Update
 * Tables: customer_order, order_item
 */
export async function confirmOnlineOrder(
  orderId: number,
  cashierId: number,
  branchId?: number
): Promise<{ order_id: number; order_status: OrderStatus } | null> {
  return withTransaction(async (client) => {
    const params: unknown[] = [orderId];
    let branchFilter = '';
    if (branchId !== undefined) {
      params.push(branchId);
      branchFilter = `AND branch_id = $${params.length}`;
    }

    const exists = await client.query<{ order_id: number }>(
      `SELECT order_id FROM customer_order WHERE order_id = $1 ${branchFilter}`,
      params
    );
    if (exists.rows.length === 0) return null;

    await client.query(`SELECT sp_confirm_online_order($1, $2)`, [orderId, cashierId]);

    const updated = await client.query<{ order_id: number; order_status: OrderStatus }>(
      `SELECT order_id, order_status FROM customer_order WHERE order_id = $1`,
      [orderId]
    );
    return updated.rows[0];
  });
}

/**
 * Screen: Butcher Queue (/staff/butcher) & Kitchen Queue (/staff/kitchen)
 * Purpose: Advance an order line's status via sp_advance_line and roll up parent order status.
 * CRUD: Update
 * Tables: order_item, customer_order
 */
export async function advanceOrderLine(params: {
  orderId: number;
  lineId: number;
  newStatus: LineStatus;
  employeeId: number;
  branchId?: number;
}): Promise<{
  order_id: number;
  order_item_id: number;
  line_status: LineStatus;
  order_status: OrderStatus;
} | null> {
  return withTransaction(async (client) => {
    const checkParams: unknown[] = [params.lineId, params.orderId];
    let branchFilter = '';
    if (params.branchId !== undefined) {
      checkParams.push(params.branchId);
      branchFilter = `AND co.branch_id = $${checkParams.length}`;
    }

    const lineCheck = await client.query<{ order_item_id: number }>(
      `SELECT oi.order_item_id
       FROM order_item oi
       JOIN customer_order co ON co.order_id = oi.order_id
       WHERE oi.order_item_id = $1
         AND oi.order_id = $2
         ${branchFilter}`,
      checkParams
    );

    if (lineCheck.rows.length === 0) return null;

    await client.query(`SELECT sp_advance_line($1, $2, $3)`, [
      params.lineId,
      params.newStatus,
      params.employeeId,
    ]);

    const updated = await client.query<{
      order_id: number;
      order_item_id: number;
      line_status: LineStatus;
      order_status: OrderStatus;
    }>(
      `SELECT
         oi.order_id,
         oi.order_item_id,
         oi.line_status,
         co.order_status
       FROM order_item oi
       JOIN customer_order co ON co.order_id = oi.order_id
       WHERE oi.order_item_id = $1`,
      [params.lineId]
    );

    return updated.rows[0];
  });
}

/**
 * Screen: Dispatch Queue (/staff/dispatch)
 * Purpose: Mark a READY order as DISPATCHED via sp_dispatch_order.
 * CRUD: Update
 * Tables: customer_order
 */
export async function dispatchOrder(
  orderId: number,
  employeeId: number,
  branchId?: number
): Promise<{ order_id: number; order_status: OrderStatus } | null> {
  return withTransaction(async (client) => {
    const params: unknown[] = [orderId];
    let branchFilter = '';
    if (branchId !== undefined) {
      params.push(branchId);
      branchFilter = `AND branch_id = $${params.length}`;
    }

    const exists = await client.query<{ order_id: number }>(
      `SELECT order_id FROM customer_order WHERE order_id = $1 ${branchFilter}`,
      params
    );
    if (exists.rows.length === 0) return null;

    await client.query(`SELECT sp_dispatch_order($1, $2)`, [orderId, employeeId]);

    const updated = await client.query<{ order_id: number; order_status: OrderStatus }>(
      `SELECT order_id, order_status FROM customer_order WHERE order_id = $1`,
      [orderId]
    );
    return updated.rows[0];
  });
}

/**
 * Screen: Order Detail Cancel Dialog (/staff/orders/[id])
 * Purpose: Fetch approving MANAGER or GRO employee record by username for password verification.
 * CRUD: Read
 * Tables: employee
 */
export async function getApproverByUsername(
  username: string
): Promise<ApproverRecord | null> {
  const result = await pool.query<ApproverRecord>(
    `SELECT employee_id, branch_id, role, password_hash, is_active
     FROM employee
     WHERE username = $1`,
    [username.trim()]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Order Detail Cancel Dialog (/staff/orders/[id])
 * Purpose: Cancel an order via sp_cancel_order with verified MANAGER/GRO approver and reason.
 * CRUD: Update
 * Tables: customer_order, order_item, restaurant_table
 */
export async function cancelOrder(
  orderId: number,
  approverId: number,
  reason: string,
  branchId?: number
): Promise<{ order_id: number; order_status: OrderStatus } | null> {
  return withTransaction(async (client) => {
    const params: unknown[] = [orderId];
    let branchFilter = '';
    if (branchId !== undefined) {
      params.push(branchId);
      branchFilter = `AND branch_id = $${params.length}`;
    }

    const exists = await client.query<{ order_id: number }>(
      `SELECT order_id FROM customer_order WHERE order_id = $1 ${branchFilter}`,
      params
    );
    if (exists.rows.length === 0) return null;

    await client.query(`SELECT sp_cancel_order($1, $2, $3)`, [
      orderId,
      approverId,
      reason.trim(),
    ]);

    const updated = await client.query<{ order_id: number; order_status: OrderStatus }>(
      `SELECT order_id, order_status FROM customer_order WHERE order_id = $1`,
      [orderId]
    );
    return updated.rows[0];
  });
}

/**
 * Screen: Butcher Queue (/staff/butcher)
 * Purpose: Read active meat lines awaiting butcher preparation from v_butcher_queue.
 * CRUD: Read
 * Tables: v_butcher_queue
 */
export async function getButcherQueue(branchId?: number): Promise<ButcherQueueItem[]> {
  const params: unknown[] = [];
  let whereClause = '';
  if (branchId !== undefined) {
    params.push(branchId);
    whereClause = `WHERE branch_id = $1`;
  }

  const result = await pool.query<ButcherQueueItem>(
    `SELECT
       order_item_id,
       order_id,
       branch_id,
       bill_number,
       order_channel,
       table_id,
       table_no,
       item_name,
       size_label,
       quantity,
       item_notes,
       line_status,
       created_at,
       waiting_minutes
     FROM v_butcher_queue
     ${whereClause}
     ORDER BY created_at ASC, order_item_id ASC`,
    params
  );

  return result.rows;
}

/**
 * Screen: Kitchen Queue (/staff/kitchen)
 * Purpose: Read active non-meat and butcher-completed lines awaiting chef preparation from v_kitchen_queue.
 * CRUD: Read
 * Tables: v_kitchen_queue
 */
export async function getKitchenQueue(branchId?: number): Promise<KitchenQueueItem[]> {
  const params: unknown[] = [];
  let whereClause = '';
  if (branchId !== undefined) {
    params.push(branchId);
    whereClause = `WHERE branch_id = $1`;
  }

  const result = await pool.query<KitchenQueueItem>(
    `SELECT
       order_item_id,
       order_id,
       branch_id,
       bill_number,
       order_channel,
       table_id,
       table_no,
       item_name,
       size_label,
       quantity,
       item_notes,
       line_status,
       requires_butcher,
       created_at,
       waiting_minutes
     FROM v_kitchen_queue
     ${whereClause}
     ORDER BY created_at ASC, order_item_id ASC`,
    params
  );

  return result.rows;
}

/**
 * Screen: Dispatch Queue (/staff/dispatch)
 * Purpose: Read READY orders awaiting handover at table or to online customer.
 * CRUD: Read
 * Tables: customer_order, restaurant_table, customer, order_item
 */
export async function getDispatchQueue(branchId?: number): Promise<DispatchQueueItem[]> {
  const params: unknown[] = [];
  let branchCondition = '';
  if (branchId !== undefined) {
    params.push(branchId);
    branchCondition = `AND co.branch_id = $1`;
  }

  const result = await pool.query<DispatchQueueItem>(
    `SELECT
       co.order_id,
       co.branch_id,
       co.bill_number,
       co.order_channel,
       co.table_id,
       rt.table_no,
       CASE WHEN co.order_channel = 'ONLINE' THEN c.customer_name ELSE NULL END AS customer_name,
       CASE WHEN co.order_channel = 'ONLINE' THEN c.phone ELSE NULL END AS customer_phone,
       COUNT(oi.order_item_id) FILTER (WHERE oi.line_status <> 'CANCELLED')::INT AS items_count,
       co.special_instructions,
       co.created_at,
       co.updated_at
     FROM customer_order co
     LEFT JOIN restaurant_table rt ON rt.table_id = co.table_id
     LEFT JOIN customer c ON c.customer_id = co.customer_id
     LEFT JOIN order_item oi ON oi.order_id = co.order_id
     WHERE co.order_status = 'READY'
       ${branchCondition}
     GROUP BY
       co.order_id, co.branch_id, co.bill_number, co.order_channel,
       co.table_id, rt.table_no, c.customer_name, c.phone,
       co.special_instructions, co.created_at, co.updated_at
     ORDER BY co.updated_at ASC`,
    params
  );

  return result.rows;
}

/**
 * Screen: Public Order Tracking (/track/[token])
 * Purpose: Fetch public-safe tracking status from v_order_tracking along with item summary and totals (no phone or staff info).
 * CRUD: Read
 * Tables: v_order_tracking, order_item, menu_item_size, menu_item, order_item_add_on, add_on, v_order_totals
 */
export async function getPublicOrderTracking(token: string): Promise<{
  tracking: OrderTrackingInfo;
  items: Array<{
    order_item_id: number;
    item_name: string;
    size_label: string;
    quantity: number;
    unit_price_at_order: number;
    line_status: LineStatus;
    add_ons: Array<{ add_on_name: string; quantity: number; unit_price_at_order: number }>;
  }>;
  totals: OrderTotals;
} | null> {
  const trackRes = await pool.query<OrderTrackingInfo>(
    `SELECT
       order_id,
       branch_id,
       bill_number,
       tracking_token,
       order_status,
       order_channel,
       cancellation_reason,
       created_at,
       updated_at
     FROM v_order_tracking
     WHERE tracking_token = $1`,
    [token.trim().toLowerCase()]
  );

  const tracking = trackRes.rows[0];
  if (!tracking) return null;

  const itemsRes = await pool.query<{
    order_item_id: number;
    item_name: string;
    size_label: string;
    quantity: number;
    unit_price_at_order: number;
    line_status: LineStatus;
  }>(
    `SELECT
       oi.order_item_id,
       mi.item_name,
       mis.size_label,
       oi.quantity,
       oi.unit_price_at_order::FLOAT AS unit_price_at_order,
       oi.line_status
     FROM order_item oi
     JOIN menu_item_size mis ON mis.size_id = oi.size_id
     JOIN menu_item mi ON mi.menu_item_id = mis.menu_item_id
     WHERE oi.order_id = $1
     ORDER BY oi.order_item_id ASC`,
    [tracking.order_id]
  );

  const addOnsRes = await pool.query<{
    order_item_id: number;
    add_on_name: string;
    quantity: number;
    unit_price_at_order: number;
  }>(
    `SELECT
       oia.order_item_id,
       ao.add_on_name,
       oia.quantity,
       oia.unit_price_at_order::FLOAT AS unit_price_at_order
     FROM order_item_add_on oia
     JOIN order_item oi ON oi.order_item_id = oia.order_item_id
     JOIN add_on ao ON ao.add_on_id = oia.add_on_id
     WHERE oi.order_id = $1
     ORDER BY oia.add_on_id ASC`,
    [tracking.order_id]
  );

  const totalsRes = await pool.query<OrderTotals>(
    `SELECT
       order_id,
       items_total::FLOAT AS items_total,
       add_ons_total::FLOAT AS add_ons_total,
       grand_total::FLOAT AS grand_total
     FROM v_order_totals
     WHERE order_id = $1`,
    [tracking.order_id]
  );

  const addOnsByLine = new Map<
    number,
    Array<{ add_on_name: string; quantity: number; unit_price_at_order: number }>
  >();
  for (const row of addOnsRes.rows) {
    const list = addOnsByLine.get(row.order_item_id) ?? [];
    list.push({
      add_on_name: row.add_on_name,
      quantity: row.quantity,
      unit_price_at_order: row.unit_price_at_order,
    });
    addOnsByLine.set(row.order_item_id, list);
  }

  return {
    tracking,
    items: itemsRes.rows.map((item) => ({
      ...item,
      add_ons: addOnsByLine.get(item.order_item_id) ?? [],
    })),
    totals: totalsRes.rows[0] ?? {
      order_id: tracking.order_id,
      items_total: 0,
      add_ons_total: 0,
      grand_total: 0,
    },
  };
}