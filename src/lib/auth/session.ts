import { SignJWT, jwtVerify } from 'jose';
import { cookies } from 'next/headers';
import type { EmployeeRole } from '@/types';

const COOKIE_NAME = 'afridi_session';
const EXPIRY_HOURS = 8;

export interface SessionPayload {
  employee_id: number;
  role: EmployeeRole;
  branch_id: number | null;
}

function getSecret(): Uint8Array {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error('SESSION_SECRET must be at least 32 characters.');
  }
  return new TextEncoder().encode(secret);
}

/**
 * Creates a signed JWT token with the given session payload (8h expiry).
 */
export async function createSession(payload: SessionPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime(`${EXPIRY_HOURS}h`)
    .sign(getSecret());
}

/**
 * Verifies a JWT token and returns the session payload, or null if invalid/expired.
 */
export async function verifySession(token: string): Promise<SessionPayload | null> {
  try {
    const { payload } = await jwtVerify(token, getSecret());
    return {
      employee_id: payload.employee_id as number,
      role: payload.role as EmployeeRole,
      branch_id: (payload.branch_id as number | null) ?? null,
    };
  } catch {
    return null;
  }
}

/**
 * Reads the session from the request cookie and verifies it.
 */
export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySession(token);
}

/**
 * Sets the session JWT as an httpOnly, SameSite=Lax cookie.
 */
export async function setSessionCookie(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: EXPIRY_HOURS * 60 * 60,
  });
}

/**
 * Clears the session cookie.
 */
export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(COOKIE_NAME, '', {
    httpOnly: true,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
    path: '/',
    maxAge: 0,
  });
}

