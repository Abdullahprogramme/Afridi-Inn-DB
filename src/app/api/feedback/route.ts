import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { MANAGEMENT_ROLES } from '@/lib/auth/roles';
import { dbErrorResponse } from '@/lib/db/errors';
import { createFeedbackSchema } from '@/lib/validators/feedback';
import {
  getOrderForFeedbackByToken,
  createFeedback,
  getFeedback,
} from '@/lib/queries/feedback';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = createFeedbackSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const order = await getOrderForFeedbackByToken(parsed.data.tracking_token);
    if (!order) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Order not found for this tracking token.' } },
        { status: 404 }
      );
    }

    if (order.order_status !== 'COMPLETED') {
      return NextResponse.json(
        { error: { code: 'CONFLICT', message: 'Feedback can only be submitted after the order is COMPLETED.' } },
        { status: 409 }
      );
    }

    if (!order.customer_id) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Order has no associated customer record.' } },
        { status: 400 }
      );
    }

    const feedback = await createFeedback({
      customer_id: order.customer_id,
      order_id: order.order_id,
      rating: parsed.data.rating,
      comments: parsed.data.comments,
    });

    return NextResponse.json({ feedback }, { status: 201 });
  } catch (error) {
    return dbErrorResponse(error);
  }
}

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(MANAGEMENT_ROLES);
    const branchIdParam = request.nextUrl.searchParams.get('branchId');

    const branchId =
      session.branch_id !== null
        ? session.branch_id
        : branchIdParam
          ? parseInt(branchIdParam, 10)
          : undefined;

    if (branchId !== undefined && (isNaN(branchId) || branchId <= 0)) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid branchId parameter.' } },
        { status: 400 }
      );
    }

    const data = await getFeedback(branchId);
    return NextResponse.json(data);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
