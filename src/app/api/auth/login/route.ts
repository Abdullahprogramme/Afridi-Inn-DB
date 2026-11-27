import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import pool from '@/lib/db/pool';
import { verifyPassword } from '@/lib/auth/password';
import { createSession, setSessionCookie } from '@/lib/auth/session';
import type { EmployeeRole } from '@/types';

const loginSchema = z.object({
  username: z.string().min(1, 'Username is required.'),
  password: z.string().min(1, 'Password is required.'),
});

// ── Simple in-memory rate limiter: 5 failures / 10 min per username ──
const failMap = new Map<string, { count: number; firstAt: number }>();
const MAX_FAILURES = 5;
const WINDOW_MS = 10 * 60 * 1000; // 10 minutes

function checkRateLimit(key: string): boolean {
  const now = Date.now();
  const entry = failMap.get(key);
  if (!entry) return true;
  if (now - entry.firstAt > WINDOW_MS) {
    failMap.delete(key);
    return true;
  }
  return entry.count < MAX_FAILURES;
}

function recordFailure(key: string): void {
  const now = Date.now();
  const entry = failMap.get(key);
  if (!entry || now - entry.firstAt > WINDOW_MS) {
    failMap.set(key, { count: 1, firstAt: now });
  } else {
    entry.count += 1;
  }
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: { code: 'VALIDATION_ERROR', message: parsed.error.issues[0]?.message || 'Invalid input.' } },
        { status: 400 }
      );
    }

    const { username, password } = parsed.data;

    // Rate limit by username (IP can be added but is optional for local dev)
    const rateLimitKey = `login:${username}`;
    if (!checkRateLimit(rateLimitKey)) {
      return NextResponse.json(
        { error: { code: 'RATE_LIMITED', message: 'Too many login attempts. Please try again later.' } },
        { status: 429 }
      );
    }

    // Screen: Staff Login / Purpose: Authenticate staff / CRUD: Read / Tables: employee
    const result = await pool.query(
      `SELECT employee_id, branch_id, full_name, nic, role, staff_level,
              username, password_hash, is_active
       FROM employee
       WHERE username = $1`,
      [username]
    );

    if (result.rows.length === 0) {
      recordFailure(rateLimitKey);
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Incorrect username or password.' } },
        { status: 401 }
      );
    }

    const emp = result.rows[0];

    if (!emp.is_active) {
      recordFailure(rateLimitKey);
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Incorrect username or password.' } },
        { status: 401 }
      );
    }

    const passwordValid = await verifyPassword(password, emp.password_hash);
    if (!passwordValid) {
      recordFailure(rateLimitKey);
      return NextResponse.json(
        { error: { code: 'UNAUTHORIZED', message: 'Incorrect username or password.' } },
        { status: 401 }
      );
    }

    // Clear failures on success
    failMap.delete(rateLimitKey);

    // Create session JWT and set cookie
    const token = await createSession({
      employee_id: emp.employee_id,
      role: emp.role as EmployeeRole,
      branch_id: emp.branch_id,
    });
    await setSessionCookie(token);

    return NextResponse.json({
      employee: {
        employee_id: emp.employee_id,
        branch_id: emp.branch_id,
        full_name: emp.full_name,
        role: emp.role,
        staff_level: emp.staff_level,
        username: emp.username,
        is_active: emp.is_active,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return NextResponse.json(
      { error: { code: 'INTERNAL_ERROR', message: 'An unexpected error occurred.' } },
      { status: 500 }
    );
  }
}

