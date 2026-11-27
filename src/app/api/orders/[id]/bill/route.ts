import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { BILLING_ROLES } from '@/lib/auth/roles';
import { dbErrorResponse } from '@/lib/db/errors';
import { generateBill, getOrderBranchId } from '@/lib/queries/payments';

export async function POST(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const session = await requireRole(BILLING_ROLES);
    const { id } = await params;
    const orderId = parseInt(id, 10);

    if (isNaN(orderId) || orderId <= 0) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid order ID.' } },
        { status: 400 }
      );
    }

    const orderBranchId = await getOrderBranchId(orderId);
    if (orderBranchId === null) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Order not found.' } },
        { status: 404 }
      );
    }

    if (session.branch_id !== null && orderBranchId !== session.branch_id) {
      return NextResponse.json(
        { error: { code: 'FORBIDDEN', message: 'Cannot bill an order from another branch.' } },
        { status: 403 }
      );
    }

    const result = await generateBill(orderId, session.employee_id);
    return NextResponse.json(result);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
