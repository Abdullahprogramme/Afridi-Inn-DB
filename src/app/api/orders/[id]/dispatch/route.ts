import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import { dispatchOrder } from '@/lib/queries/orders';
import {
  handleOrderRouteError,
  parsePositiveIntId,
  resolveStaffBranchId,
} from '@/lib/api/order-http';

export async function POST(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(['OWNER', 'MANAGER', 'DISPATCH']);
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, 'order ID');

    const effectiveBranchId = resolveStaffBranchId(session);
    const result = await dispatchOrder(
      orderId,
      session.employee_id,
      effectiveBranchId
    );

    if (!result) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Order not found.',
      });
    }

    return NextResponse.json(result, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}