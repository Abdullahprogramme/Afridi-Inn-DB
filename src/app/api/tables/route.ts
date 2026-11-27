import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { TABLE_ROLES, TABLE_MANAGE_ROLES } from '@/lib/auth/roles';
import { dbErrorResponse } from '@/lib/db/errors';
import { createTableSchema, updateTableSchema } from '@/lib/validators/tables';
import { getTables, createTable, updateTable } from '@/lib/queries/tables';

export async function GET(request: NextRequest) {
  try {
    const session = await requireRole(TABLE_ROLES);
    const branchIdParam = request.nextUrl.searchParams.get('branchId');

    // Non-owner staff are ALWAYS scoped to their session branch_id
    const branchId =
      session.branch_id !== null
        ? session.branch_id
        : branchIdParam
          ? parseInt(branchIdParam, 10)
          : 1;

    if (isNaN(branchId) || branchId <= 0) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid branchId parameter.' } },
        { status: 400 }
      );
    }

    const tables = await getTables(branchId);
    return NextResponse.json(tables);
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const session = await requireRole(TABLE_MANAGE_ROLES);
    const body = await request.json();
    const parsed = createTableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const targetBranchId =
      session.branch_id !== null ? session.branch_id : parsed.data.branch_id ?? 1;

    const table = await createTable({
      branch_id: targetBranchId,
      table_no: parsed.data.table_no,
      capacity: parsed.data.capacity,
    });
    return NextResponse.json({ table }, { status: 201 });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}

export async function PATCH(request: NextRequest) {
  try {
    const session = await requireRole(TABLE_MANAGE_ROLES);
    const body = await request.json();
    const parsed = updateTableSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { table_id, ...updates } = parsed.data;
    const table = await updateTable(table_id, session.branch_id, updates);
    if (!table) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Table not found in your branch.' } },
        { status: 404 }
      );
    }
    return NextResponse.json({ table });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
