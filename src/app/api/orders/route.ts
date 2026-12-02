import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import {
  createDineInOrderSchema,
  ordersListQuerySchema,
} from '@/lib/validators/orders';
import { listOrders, placeOrder } from '@/lib/queries/orders';
import {
  handleOrderRouteError,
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

const DINE_IN_CREATE_ROLES = [
  'OWNER',
  'MANAGER',
  'GRO',
  'CASHIER',
  'ORDER_TAKER',
  'WAITER',
] as const;

export async function GET(request: Request) {
  try {
    const session = await requireRole([...ALL_STAFF_ROLES]);
    const { searchParams } = new URL(request.url);

    const parsedQuery = ordersListQuerySchema.parse({
      branchId: searchParams.get('branchId') ?? undefined,
      status: searchParams.get('status') ?? undefined,
      channel: searchParams.get('channel') ?? undefined,
      date: searchParams.get('date') ?? undefined,
    });

    const effectiveBranchId = resolveStaffBranchId(session, parsedQuery.branchId);

    const orders = await listOrders({
      branchId: effectiveBranchId,
      status: parsedQuery.status,
      channel: parsedQuery.channel,
      date: parsedQuery.date,
    });

    return NextResponse.json(orders, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}

export async function POST(request: Request) {
  try {
    const session = await requireRole([...DINE_IN_CREATE_ROLES]);
    const body = await request.json();
    const parsed = createDineInOrderSchema.parse(body);

    const effectiveBranchId =
      session.role === 'OWNER'
        ? parsed.branch_id ?? session.branch_id ?? 1
        : resolveStaffBranchId(session);

    if (!effectiveBranchId) {
      return handleOrderRouteError({
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: 'Branch ID is required.',
      });
    }

    const created = await placeOrder({
      branchId: effectiveBranchId,
      channel: 'DINE_IN',
      tableId: parsed.table_id,
      customerName: parsed.customer_name?.trim() || null,
      customerPhone: parsed.customer_phone?.trim() || null,
      employeeId: session.employee_id,
      instructions: parsed.instructions?.trim() || null,
      items: parsed.items.map((item) => ({
        size_id: item.size_id,
        quantity: item.quantity,
        notes: item.notes ?? undefined,
        add_ons: item.add_ons,
      })),
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}