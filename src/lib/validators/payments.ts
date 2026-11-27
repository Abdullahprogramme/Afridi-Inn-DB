import { z } from 'zod';

export const recordPaymentSchema = z.object({
  method_name: z.enum(['Cash', 'Card', 'Online']),
});
