import { NextResponse } from 'next/server';
import { requireAuth } from '@/lib/auth/guards';
import { verifyPassword } from '@/lib/auth/password';
import { cancelOrderSchema } from '@/lib/validators/orders';
import {
  cancelOrder,
  getApproverByUsername,
} from '@/lib/queries/orders';
import {
  handleOrderRouteError,
  parsePositiveIntId,
  resolveStaffBranchId,
} from '@/lib/api/order-http';

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireAuth();
    const { id } = await context.params;
    const orderId = parsePositiveIntId(id, 'order ID');

    const body = await request.json();
    const parsed = cancelOrderSchema.parse(body);

    const approver = await getApproverByUsername(parsed.approver_username);
    if (!approver || !approver.is_active) {
      return handleOrderRouteError({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid approver credentials.',
      });
    }

    const passwordOk = await verifyPassword(
      parsed.approver_password,
      approver.password_hash
    );
    if (!passwordOk) {
      return handleOrderRouteError({
        statusCode: 401,
        code: 'UNAUTHORIZED',
        message: 'Invalid approver credentials.',
      });
    }

    if (!['MANAGER', 'GRO'].includes(approver.role)) {
      return handleOrderRouteError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Only an active MANAGER or GRO can approve order cancellation.',
      });
    }

    if (
      session.role !== 'OWNER' &&
      approver.branch_id !== null &&
      session.branch_id !== null &&
      approver.branch_id !== session.branch_id
    ) {
      return handleOrderRouteError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Approver does not belong to this branch.',
      });
    }

    const effectiveBranchId = resolveStaffBranchId(session);
    const result = await cancelOrder(
      orderId,
      approver.employee_id,
      parsed.reason,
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