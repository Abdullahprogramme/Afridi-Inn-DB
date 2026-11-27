import { z } from 'zod';

export const createTableSchema = z.object({
  branch_id: z.number().int().positive().optional(),
  table_no: z
    .number()
    .int()
    .positive('Table number must be positive.')
    .refine((n) => n % 10 !== 0, { message: 'Table number cannot be a multiple of 10.' }),
  capacity: z.number().int().positive('Capacity must be positive.'),
});

export const updateTableSchema = z.object({
  table_id: z.number().int().positive(),
  capacity: z.number().int().positive('Capacity must be positive.').optional(),
  status: z.enum(['Available', 'Reserved']).optional(),
});

