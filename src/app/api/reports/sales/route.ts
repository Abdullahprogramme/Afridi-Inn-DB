import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { REPORT_ROLES } from '@/lib/auth/roles';
import { dbErrorResponse } from '@/lib/db/errors';
import { salesReportQuerySchema } from '@/lib/validators/reports';
import { getSalesReport } from '@/lib/queries/reports';

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(REPORT_ROLES);
    const sp = request.nextUrl.searchParams;

    const parsed = salesReportQuerySchema.safeParse({
      branchId: sp.get('branchId') || undefined,
      from: sp.get('from') || undefined,
      to: sp.get('to') || undefined,
      channel: sp.get('channel') || undefined,
      category: sp.get('category') || undefined,
    });

    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid query parameters.' } },
        { status: 400 }
      );
    }

    // Non-owner staff are ALWAYS scoped to their session branch_id
    const effectiveBranchId =
      session.branch_id !== null ? session.branch_id : parsed.data.branchId;

    const rows = await getSalesReport({
      branchId: effectiveBranchId,
      from: parsed.data.from,
      to: parsed.data.to,
      channel: parsed.data.channel,
      category: parsed.data.category,
    });

    return NextResponse.json(rows);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
