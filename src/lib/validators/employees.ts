import { z } from 'zod';
import { isValidCNIC } from '@/lib/utils';

export const createEmployeeSchema = z.object({
  branch_id: z.number().int().positive().nullable().optional(),
  full_name: z.string().min(2, 'Full name must be at least 2 characters.').max(100),
  nic: z
    .string()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine(isValidCNIC, { message: 'NIC must be exactly 13 digits.' }),
  role: z.enum([
    'OWNER', 'MANAGER', 'FB_MANAGER', 'GRO', 'ORDER_TAKER',
    'WAITER', 'CASHIER', 'CHEF', 'BUTCHER', 'DISPATCH',
  ]),
  staff_level: z.enum(['Senior', 'Junior']),
  username: z.string().min(3, 'Username must be at least 3 characters.').max(30),
  password: z.string().min(8, 'Password must be at least 8 characters.'),
});

export const updateEmployeeSchema = z.object({
  employee_id: z.number().int().positive(),
  branch_id: z.number().int().positive().nullable().optional(),
  full_name: z.string().min(2).max(100).optional(),
  role: z.enum([
    'OWNER', 'MANAGER', 'FB_MANAGER', 'GRO', 'ORDER_TAKER',
    'WAITER', 'CASHIER', 'CHEF', 'BUTCHER', 'DISPATCH',
  ]).optional(),
  staff_level: z.enum(['Senior', 'Junior']).optional(),
  is_active: z.boolean().optional(),
  password: z.string().min(8).optional(),
});
