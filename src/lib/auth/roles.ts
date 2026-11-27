import type { EmployeeRole } from '@/types';

/**
 * All valid employee roles in the system.
 */
export const ALL_ROLES: EmployeeRole[] = [
  'OWNER',
  'MANAGER',
  'FB_MANAGER',
  'GRO',
  'ORDER_TAKER',
  'WAITER',
  'CASHIER',
  'CHEF',
  'BUTCHER',
  'DISPATCH',
];

/**
 * Role groupings for common permission checks.
 */
export const MANAGEMENT_ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'FB_MANAGER'];
export const CANCEL_APPROVER_ROLES: EmployeeRole[] = ['MANAGER', 'GRO'];
export const ORDER_ENTRY_ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'GRO', 'CASHIER', 'ORDER_TAKER', 'WAITER'];
export const BILLING_ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'CASHIER'];
export const TABLE_ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'FB_MANAGER', 'GRO', 'CASHIER', 'ORDER_TAKER', 'WAITER'];
export const REPORT_ROLES: EmployeeRole[] = ['OWNER', 'MANAGER', 'FB_MANAGER'];
export const TABLE_MANAGE_ROLES: EmployeeRole[] = ['OWNER', 'GRO'];

/**
 * Checks whether a user's role is included in the allowed roles list.
 */
export function canAccess(userRole: EmployeeRole, allowedRoles: EmployeeRole[]): boolean {
  return allowedRoles.includes(userRole);
}

