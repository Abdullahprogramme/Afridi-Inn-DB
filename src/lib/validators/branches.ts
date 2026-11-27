import { z } from 'zod';

export const createBranchSchema = z.object({
  branch_code: z
    .string()
    .min(1, 'Branch code is required.')
    .max(10)
    .regex(/^[A-Z0-9]+$/, 'Branch code must be uppercase alphanumeric.'),
  branch_name: z.string().min(1, 'Branch name is required.').max(100),
  phone: z.string().min(1, 'Phone is required.').max(20),
  address: z.string().min(1, 'Address is required.').max(255),
});

export const updateBranchSchema = z.object({
  branch_id: z.number().int().positive(),
  branch_name: z.string().min(1).max(100).optional(),
  phone: z.string().min(1).max(20).optional(),
  address: z.string().min(1).max(255).optional(),
  is_active: z.boolean().optional(),
});

