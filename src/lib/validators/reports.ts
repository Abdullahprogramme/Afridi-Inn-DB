import { z } from 'zod';

export const salesReportQuerySchema = z.object({
  branchId: z.coerce.number().int().positive().optional(),
  from: z.string().optional(),
  to: z.string().optional(),
  channel: z.enum(['DINE_IN', 'ONLINE']).optional(),
  category: z.string().optional(),
});

