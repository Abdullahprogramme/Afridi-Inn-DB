import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import { createBranchSchema, updateBranchSchema } from '@/lib/validators/branches';
import { getAllBranches, createBranch, updateBranch } from '@/lib/queries/branch';

export async function GET() {
  try {
    await requireRole(['OWNER']);
    const branches = await getAllBranches();
    return NextResponse.json(branches);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = createBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const branch = await createBranch(parsed.data);
    return NextResponse.json({ branch }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const body = await request.json();
    const parsed = updateBranchSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { branch_id, ...updates } = parsed.data;
    const branch = await updateBranch(branch_id, updates);
    if (!branch) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Branch not found.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ branch });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
