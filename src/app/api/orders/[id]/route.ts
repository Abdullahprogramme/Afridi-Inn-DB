import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import { modifyOrderSchema } from '@/lib/validators/orders';
import {
  getOrderDetail,
  modifyOrderBeforeBilling,
} from '@/lib/queries/orders';
import {
  handleOrderRouteError,
  parsePositiveIntId,
  resolveStaffBranchId,
} from '@/lib/api/order-http';

const ALL_STAFF_ROLES = [
  'OWNER',
  'MANAGER',
  'FB_MANAGER',
  'GRO',
  'CASHIER',
  'ORDER_TAKER',
  'WAITER',
  'BUTCHER',
  'CHEF',
  'DISPATCH',
] as const;

const MODIFY_ORDER_ROLES = [
  'OWNER',
  'MANAGER',
  'GRO',
  'CASHIER',
  'ORDER_TAKER',
  'WAITER',
] as const;

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole([...ALL_STAFF_ROLES]);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, 'order ID');

    const effectiveBranchId = resolveStaffBranchId(session);
    const order = await getOrderDetail(orderId, effectiveBranchId);

    if (!order) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Order not found.',
      });
    }

    return NextResponse.json(order, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole([...MODIFY_ORDER_ROLES]);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, 'order ID');

    const body = await request.json();
    const parsed = modifyOrderSchema.parse(body);

    const effectiveBranchId = resolveStaffBranchId(session);
    const updated = await modifyOrderBeforeBilling({
      orderId,
      branchId: effectiveBranchId,
      instructions: parsed.instructions,
      addItems: parsed.add_items.map((item) => ({
        size_id: item.size_id,
        quantity: item.quantity,
        notes: item.notes ?? undefined,
        add_ons: item.add_ons,
      })),
      updateItems: parsed.update_items,
      removeItemIds: parsed.remove_item_ids,
    });

    if (!updated) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Order not found.',
      });
    }

    const detail = await getOrderDetail(orderId, effectiveBranchId);
    return NextResponse.json(detail, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}