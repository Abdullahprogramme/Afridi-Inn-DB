import { NextRequest, NextResponse } from 'next/server';
import { AuthError, requireRole } from '@/lib/auth/guards';
import { hashPassword } from '@/lib/auth/password';
import { dbErrorResponse } from '@/lib/db/errors';
import { createEmployeeSchema, updateEmployeeSchema } from '@/lib/validators/employees';
import { getEmployees, createEmployee, updateEmployee } from '@/lib/queries/employee';

export async function GET(request: NextRequest) {
  try {
    await requireRole(['OWNER']);
    const branchIdParam = request.nextUrl.searchParams.get('branchId');
    const branchId = branchIdParam ? parseInt(branchIdParam, 10) : undefined;

    if (branchId !== undefined && (isNaN(branchId) || branchId <= 0)) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: 'Invalid branchId parameter.' } },
        { status: 400 }
      );
    }

    const employees = await getEmployees(branchId);
    return NextResponse.json(employees);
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
    const parsed = createEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { password, branch_id, ...rest } = parsed.data;
    const password_hash = await hashPassword(password);

    const employee = await createEmployee({
      ...rest,
      branch_id: branch_id ?? null,
      password_hash,
    });

    return NextResponse.json({ employee }, { status: 201 });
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
    const parsed = updateEmployeeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { employee_id, password, ...rest } = parsed.data;
    const password_hash = password ? await hashPassword(password) : undefined;

    const employee = await updateEmployee(employee_id, {
      ...rest,
      ...(password_hash ? { password_hash } : {}),
    });

    if (!employee) {
      return NextResponse.json(
        { error: { code: 'NOT_FOUND', message: 'Employee not found.' } },
        { status: 404 }
      );
    }

    return NextResponse.json({ employee });
  } catch (error) {
    if (error instanceof AuthError) {
      return NextResponse.json({ error: { code: error.code, message: error.message } }, { status: error.statusCode });
    }
    return dbErrorResponse(error);
  }
}
