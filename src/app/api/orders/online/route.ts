import { NextResponse } from 'next/server';
import { createOnlineOrderSchema } from '@/lib/validators/orders';
import {
  getActiveBranchByCode,
  placeOrder,
} from '@/lib/queries/orders';
import {
  getClientIp,
  handleOrderRouteError,
} from '@/lib/api/order-http';

const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX = 20;

const globalForRateLimit = globalThis as unknown as {
  onlineOrderRateMap?: Map<string, number[]>;
};

const onlineOrderRateMap =
  globalForRateLimit.onlineOrderRateMap ?? new Map<string, number[]>();

if (process.env.NODE_ENV !== 'production') {
  globalForRateLimit.onlineOrderRateMap = onlineOrderRateMap;
}

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const timestamps = (onlineOrderRateMap.get(key) ?? []).filter(
    (ts) => now - ts < RATE_LIMIT_WINDOW_MS
  );
  if (timestamps.length >= RATE_LIMIT_MAX) {
    onlineOrderRateMap.set(key, timestamps);
    return false;
  }
  timestamps.push(now);
  onlineOrderRateMap.set(key, timestamps);
  return true;
}

export async function POST(request: Request) {
  try {
    const ip = getClientIp(request);
    if (!checkRateLimit(ip)) {
      return handleOrderRouteError({
        statusCode: 429,
        code: 'RATE_LIMITED',
        message: 'Too many online order requests. Please try again later.',
      });
    }

    const body = await request.json();
    const parsed = createOnlineOrderSchema.parse(body);

    const requestedCode =
      parsed.branch_code || process.env.DEFAULT_BRANCH_CODE || 'KHI1';
    const branch = await getActiveBranchByCode(requestedCode);

    if (!branch) {
      return handleOrderRouteError({
        statusCode: 404,
        code: 'NOT_FOUND',
        message: 'Selected restaurant branch was not found or is inactive.',
      });
    }

    const created = await placeOrder({
      branchId: branch.branch_id,
      channel: 'ONLINE',
      tableId: null,
      customerName: parsed.customer_name,
      customerPhone: parsed.customer_phone,
      employeeId: null,
      instructions: parsed.instructions?.trim() || null,
      items: parsed.items.map((item) => ({
        size_id: item.size_id,
        quantity: item.quantity,
        notes: item.notes ?? undefined,
        add_ons: item.add_ons,
      })),
      onlinePaymentMethod: parsed.payment_method,
    });

    return NextResponse.json(created, { status: 201 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}