import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { pool } from '@/lib/db/pool';
import { advanceOrderLine, cancelOrder, confirmOnlineOrder, getButcherQueue, getKitchenQueue, getOrderDetail, getPublicOrderTracking, modifyOrderBeforeBilling, placeOrder } from '@/lib/queries/orders';
const hasDb = Boolean(process.env.DATABASE_URL);
describe.skipIf(!hasDb)('Orders, Queues & Tracking Integration (C7)', () => {
  // uses imported pool
  let branchId = 0, freeTableId = 0, butcherSizeId = 0, chefSizeId = 0, addOnId = 0;
  let orderTakerId = 0, butcherId = 0, chefId = 0, cashierId = 0, managerId = 0;
  const createdOrderIds: number[] = [];
  beforeAll(async () => {
    const b = await pool.query(`SELECT branch_id FROM branch WHERE branch_code = 'KHI1' LIMIT 1`);
    branchId = b.rows[0].branch_id;
    const t = await pool.query(`SELECT table_id FROM restaurant_table WHERE branch_id = $1 AND status = 'Available' ORDER BY table_id LIMIT 1`, [branchId]);
    freeTableId = t.rows[0].table_id;
    const bi = await pool.query(`SELECT mis.size_id FROM menu_item_size mis JOIN menu_item mi ON mi.menu_item_id = mis.menu_item_id WHERE mi.requires_butcher = TRUE AND mi.is_available = TRUE LIMIT 1`);
    butcherSizeId = bi.rows[0].size_id;
    const ci = await pool.query(`SELECT mis.size_id FROM menu_item_size mis JOIN menu_item mi ON mi.menu_item_id = mis.menu_item_id WHERE mi.requires_butcher = FALSE AND mi.is_available = TRUE LIMIT 1`);
    chefSizeId = ci.rows[0].size_id;
    const ao = await pool.query(`SELECT add_on_id FROM add_on WHERE is_available = TRUE LIMIT 1`);
    addOnId = ao.rows[0].add_on_id;
    const st = await pool.query(`SELECT employee_id, role FROM employee WHERE branch_id = $1 AND is_active = TRUE`, [branchId]);
    orderTakerId = st.rows.find((r) => r.role === 'ORDER_TAKER')!.employee_id;
    butcherId = st.rows.find((r) => r.role === 'BUTCHER')!.employee_id;
    chefId = st.rows.find((r) => r.role === 'CHEF')!.employee_id;
    cashierId = st.rows.find((r) => r.role === 'CASHIER')!.employee_id;
    managerId = st.rows.find((r) => r.role === 'MANAGER')!.employee_id;
  });
  afterAll(async () => {
    for (const id of createdOrderIds) {
      await pool.query(`UPDATE customer_order SET order_status = 'PLACED' WHERE order_id = $1`, [id]);
      await pool.query(`DELETE FROM payment WHERE order_id = $1`, [id]);
      await pool.query(`DELETE FROM order_item_add_on WHERE order_item_id IN (SELECT order_item_id FROM order_item WHERE order_id = $1)`, [id]);
      await pool.query(`DELETE FROM order_item WHERE order_id = $1`, [id]);
      await pool.query(`DELETE FROM customer_order WHERE order_id = $1`, [id]);
    }
    if (freeTableId) await pool.query(`UPDATE restaurant_table SET status = 'Available' WHERE table_id = $1`, [freeTableId]);
  });
  it('creates a dine-in order, occupies the table, and supports pre-billing modifications', async () => {
    const placed = await placeOrder({ branchId, channel: 'DINE_IN', tableId: freeTableId, customerName: null, customerPhone: null, employeeId: orderTakerId, instructions: 'Initial test', items: [{ size_id: butcherSizeId, quantity: 1, notes: 'Medium', add_ons: [{ add_on_id: addOnId, quantity: 1 }] }] });
    createdOrderIds.push(placed.order_id);
    expect(placed.order_status).toBe('AT_BUTCHER');
    const tc = await pool.query(`SELECT status FROM restaurant_table WHERE table_id = $1`, [freeTableId]);
    expect(tc.rows[0].status).toBe('Occupied');
    const d1 = await getOrderDetail(placed.order_id, branchId);
    const lineId = d1!.items![0].order_item_id;
    const ok = await modifyOrderBeforeBilling({ orderId: placed.order_id, branchId, instructions: 'Updated test', addItems: [{ size_id: chefSizeId, quantity: 2 }], updateItems: [{ order_item_id: lineId, quantity: 2 }], removeItemIds: [] });
    expect(ok).toBe(true);
    const d2 = await getOrderDetail(placed.order_id, branchId);
    expect(d2!.special_instructions).toBe('Updated test');
    expect(d2!.items).toHaveLength(2);
  });
  it('advances butcher & chef item statuses and blocks edits once COMPLETED', async () => {
    await pool.query(`UPDATE restaurant_table SET status = 'Available' WHERE table_id = $1`, [freeTableId]);
    const placed = await placeOrder({ branchId, channel: 'DINE_IN', tableId: freeTableId, customerName: null, customerPhone: null, employeeId: orderTakerId, instructions: null, items: [{ size_id: butcherSizeId, quantity: 1 }, { size_id: chefSizeId, quantity: 1 }] });
    createdOrderIds.push(placed.order_id);
    const detail = await getOrderDetail(placed.order_id, branchId);
    const bLine = detail!.items!.find((i) => i.requires_butcher)!;
    const cLine = detail!.items!.find((i) => !i.requires_butcher)!;
    expect((await getButcherQueue(branchId)).some((r) => r.order_item_id === bLine.order_item_id)).toBe(true);
    await advanceOrderLine({ orderId: placed.order_id, lineId: bLine.order_item_id, newStatus: 'BUTCHER_DONE', employeeId: butcherId, branchId });
    expect((await getKitchenQueue(branchId)).some((r) => r.order_item_id === bLine.order_item_id)).toBe(true);
    await advanceOrderLine({ orderId: placed.order_id, lineId: bLine.order_item_id, newStatus: 'COOKING', employeeId: chefId, branchId });
    await advanceOrderLine({ orderId: placed.order_id, lineId: bLine.order_item_id, newStatus: 'READY', employeeId: chefId, branchId });
    await advanceOrderLine({ orderId: placed.order_id, lineId: cLine.order_item_id, newStatus: 'COOKING', employeeId: chefId, branchId });
    const res = await advanceOrderLine({ orderId: placed.order_id, lineId: cLine.order_item_id, newStatus: 'READY', employeeId: chefId, branchId });
    expect(res!.order_status).toBe('READY');
    await pool.query(`UPDATE customer_order SET order_status = 'COMPLETED' WHERE order_id = $1`, [placed.order_id]);
    await pool.query(`UPDATE restaurant_table SET status = 'Available' WHERE table_id = $1`, [freeTableId]);
    await expect(modifyOrderBeforeBilling({ orderId: placed.order_id, branchId, instructions: 'No', addItems: [{ size_id: chefSizeId, quantity: 1 }], updateItems: [], removeItemIds: [] })).rejects.toThrow(/already in COMPLETED status/i);
  });
  it('creates an online order with a public tracking token, confirms it, and supports authorized cancellation', async () => {
    const placed = await placeOrder({ branchId, channel: 'ONLINE', tableId: null, customerName: 'Test Guest', customerPhone: '03009998877', employeeId: null, instructions: 'Call gate', items: [{ size_id: chefSizeId, quantity: 1 }], onlinePaymentMethod: 'Cash' });
    createdOrderIds.push(placed.order_id);
    expect(placed.order_status).toBe('PLACED');
    expect(placed.tracking_token).toBeTruthy();
    const t1 = await getPublicOrderTracking(placed.tracking_token!);
    expect(t1!.tracking.order_status).toBe('PLACED');
    const conf = await confirmOnlineOrder(placed.order_id, cashierId, branchId);
    expect(conf!.order_status).toBe('AT_CHEF');
    const canc = await cancelOrder(placed.order_id, managerId, 'Customer requested', branchId);
    expect(canc!.order_status).toBe('CANCELLED');
    const t2 = await getPublicOrderTracking(placed.tracking_token!);
    expect(t2!.tracking.order_status).toBe('CANCELLED');
  });
});
