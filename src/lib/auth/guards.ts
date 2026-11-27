import { getSession } from './session';
import type { SessionPayload } from './session';
import type { EmployeeRole } from '@/types';

/**
 * Custom error class for authentication/authorization failures.
 */
export class AuthError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(code: 'UNAUTHORIZED' | 'FORBIDDEN', message: string) {
    super(message);
    this.name = 'AuthError';
    this.code = code;
    this.statusCode = code === 'UNAUTHORIZED' ? 401 : 403;
  }
}

/**
 * Requires the caller to be authenticated and to hold one of the allowed roles.
 * Throws AuthError on failure; returns the session payload on success.
 */
export async function requireRole(allowedRoles: EmployeeRole[]): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError('UNAUTHORIZED', 'Authentication required. Please sign in.');
  }
  if (!allowedRoles.includes(session.role)) {
    throw new AuthError('FORBIDDEN', 'You do not have permission to perform this action.');
  }
  return session;
}

/**
 * Requires the caller to be authenticated (any role).
 * Throws AuthError if not authenticated.
 */
export async function requireAuth(): Promise<SessionPayload> {
  const session = await getSession();
  if (!session) {
    throw new AuthError('UNAUTHORIZED', 'Authentication required. Please sign in.');
  }
  return session;
}

export type { SessionPayload };

