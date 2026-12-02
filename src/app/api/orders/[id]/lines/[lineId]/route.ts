import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import { advanceLineSchema } from '@/lib/validators/orders';
import { advanceOrderLine } from '@/lib/queries/orders';
import {
  handleOrderRouteError,
  parsePositiveIntId,
  resolveStaffBranchId,
} from '@/lib/api/order-http';

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string; lineId: string }> }
) {
  try {
    const session = await requireRole(['OWNER', 'MANAGER', 'BUTCHER', 'CHEF']);
    const { id, lineId: rawLineId } = await context.params;
    const orderId = parsePositiveIntId(id, 'order ID');
    const lineId = parsePositiveIntId(rawLineId, 'line ID');

    const body = await request.json();
    const parsed = advanceLineSchema.parse(body);

    if (
      session.role === 'BUTCHER' &&
      !['AT_BUTCHER', 'BUTCHER_DONE'].includes(parsed.new_status)
    ) {
      return handleOrderRouteError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Butchers can only advance items to AT_BUTCHER or BUTCHER_DONE.',
      });
    }

    if (
      session.role === 'CHEF' &&
      !['COOKING', 'READY'].includes(parsed.new_status)
    ) {
      return handleOrderRouteError({
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Chefs can only advance items to COOKING or READY.',
      });
    }

    const effectiveBranchId = resolveStaffBranchId(session);
    const updated = await advanceOrderLine({
      orderId,
      lineId,
      newStatus: parsed.new_status,
      employeeId: session.employee_id,
      branchId: effectiveBranchId,
    });

    if (!updated) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Order item not found.',
      });
    }

    return NextResponse.json(updated, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}