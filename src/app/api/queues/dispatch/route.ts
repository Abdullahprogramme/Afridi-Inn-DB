import { NextResponse } from 'next/server';
import { requireRole } from '@/lib/auth/guards';
import { getDispatchQueue } from '@/lib/queries/orders';
import {
  handleOrderRouteError,
  resolveStaffBranchId,
} from '@/lib/api/order-http';

export async function GET(request: Request) {
  try {
    const session = await requireRole(['OWNER', 'MANAGER', 'FB_MANAGER', 'DISPATCH']);
    const { searchParams } = new URL(request.url);
    const rawBranchId = searchParams.get('branchId');
    const requestedBranchId =
      rawBranchId && /^\d+$/.test(rawBranchId) ? Number(rawBranchId) : undefined;

    const effectiveBranchId = resolveStaffBranchId(session, requestedBranchId);
    const items = await getDispatchQueue(effectiveBranchId);

    return NextResponse.json(items, { status: 200 });
  } catch (err) {
    return handleOrderRouteError(err);
  }
}