import { NextResponse } from 'next/server';

interface DbErrorInfo {
  statusCode: number;
  code: string;
  message: string;
}

/**
 * Maps PostgreSQL error codes (SQLSTATE) and PL/pgSQL RAISE EXCEPTION
 * messages to user-friendly HTTP error responses.
 */
export function mapDbError(error: unknown): DbErrorInfo {
  if (error && typeof error === 'object' && 'code' in error) {
    const pgError = error as { code: string; detail?: string; message?: string; constraint?: string };

    switch (pgError.code) {
      // 23505 — unique_violation
      case '23505': {
        let message = 'A record with this value already exists.';
        if (pgError.constraint) {
          if (pgError.constraint.includes('username')) message = 'This username is already taken.';
          else if (pgError.constraint.includes('nic')) message = 'This NIC is already registered.';
          else if (pgError.constraint.includes('branch_code')) message = 'This branch code already exists.';
          else if (pgError.constraint.includes('category_name')) message = 'This category name already exists.';
          else if (pgError.constraint.includes('add_on_name')) message = 'This add-on name already exists.';
          else if (pgError.constraint.includes('table_no') || pgError.constraint.includes('branch_id'))
            message = 'This table number already exists at this branch.';
          else if (pgError.constraint.includes('payment_order')) message = 'A payment for this order already exists.';
          else if (pgError.constraint.includes('feedback_customer_order'))
            message = 'Feedback has already been submitted for this order.';
          else if (pgError.constraint.includes('size_label'))
            message = 'This size label already exists for this menu item.';
        }
        return { statusCode: 409, code: 'CONFLICT', message };
      }

      // 23503 — foreign_key_violation
      case '23503':
        return {
          statusCode: 409,
          code: 'CONFLICT',
          message: pgError.detail || 'Referenced record does not exist.',
        };

      // 23514 — check_violation
      case '23514': {
        let message = 'Value violates a business rule constraint.';
        if (pgError.constraint) {
          if (pgError.constraint.includes('rating')) message = 'Rating must be between 1 and 5.';
          else if (pgError.constraint.includes('quantity')) message = 'Quantity must be greater than 0.';
          else if (pgError.constraint.includes('price') || pgError.constraint.includes('amount'))
            message = 'Price/amount must be non-negative.';
          else if (pgError.constraint.includes('table_no')) message = 'Table number must be positive.';
          else if (pgError.constraint.includes('capacity')) message = 'Capacity must be positive.';
          else if (pgError.constraint.includes('role')) message = 'Invalid employee role.';
          else if (pgError.constraint.includes('level')) message = 'Staff level must be Senior or Junior.';
          else if (pgError.constraint.includes('channel')) message = 'Order channel must be DINE_IN or ONLINE.';
          else if (pgError.constraint.includes('method')) message = 'Payment method must be Cash, Card, or Online.';
          else if (pgError.constraint.includes('nic')) message = 'NIC must be exactly 13 digits.';
          else if (pgError.constraint.includes('branch_code')) message = 'Branch code must be uppercase alphanumeric.';
        }
        return { statusCode: 400, code: 'VALIDATION_ERROR', message };
      }

      // P0001 — raise_exception (PL/pgSQL custom error)
      case 'P0001':
        return {
          statusCode: 400,
          code: 'BUSINESS_RULE_ERROR',
          message: pgError.message || 'A business rule was violated.',
        };

      default:
        break;
    }
  }

  // Generic fallback
  const msg = error instanceof Error ? error.message : 'An unexpected database error occurred.';
  return { statusCode: 500, code: 'INTERNAL_ERROR', message: msg };
}

/**
 * Convenience: maps a database error directly into a NextResponse.
 */
export function dbErrorResponse(error: unknown): NextResponse {
  const info = mapDbError(error);
  return NextResponse.json(
    { error: { code: info.code, message: info.message } },
    { status: info.statusCode }
  );
}

