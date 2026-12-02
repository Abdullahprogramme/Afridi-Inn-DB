import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { AuthError } from '@/lib/auth/guards';
import { dbErrorResponse } from '@/lib/db/errors';
import type { SessionPayload } from '@/lib/auth/session';

export function jsonError(
  statusCode: number,
  code: string,
  message: string
): NextResponse {
  return NextResponse.json({ error: { code, message } }, { status: statusCode });
}

export function handleOrderRouteError(err: unknown): NextResponse {
  if (err instanceof AuthError) {
    return jsonError(err.statusCode, err.code, err.message);
  }
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return jsonError(
      400,
      'VALIDATION_ERROR',
      firstIssue?.message || 'Invalid request data.'
    );
  }
  if (
    err &&
    typeof err === 'object' &&
    'statusCode' in err &&
    'code' in err &&
    'message' in err
  ) {
    const appErr = err as { statusCode: number; code: string; message: string };
    return jsonError(appErr.statusCode, appErr.code, appErr.message);
  }
  return dbErrorResponse(err);
}

export function parsePositiveIntId(raw: string, label = 'ID'): number {
  if (!/^\d+$/.test(raw)) {
    throw {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: `Invalid ${label}.`,
    };
  }
  const num = Number(raw);
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw {
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: `Invalid ${label}.`,
    };
  }
  return num;
}

/**
 * Resolves effective branchId for staff reads/writes:
 * - Non-OWNER staff are strictly locked to session.branch_id.
 * - OWNER may pass an explicit branchId or leave undefined for all branches.
 */
export function resolveStaffBranchId(
  session: SessionPayload,
  requestedBranchId?: number
): number | undefined {
  if (session.role !== 'OWNER') {
    if (session.branch_id === null || session.branch_id === undefined) {
      throw {
        statusCode: 403,
        code: 'FORBIDDEN',
        message: 'Staff account is not assigned to a branch.',
      };
    }
    return session.branch_id;
  }
  return requestedBranchId;
}

export function getClientIp(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for');
  if (forwarded) {
    return forwarded.split(',')[0].trim();
  }
  return request.headers.get('x-real-ip')?.trim() || 'unknown';
}