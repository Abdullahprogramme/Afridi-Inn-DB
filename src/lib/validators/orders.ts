import { z } from 'zod';

// Pakistani mobile numbers: 03XX-XXXXXXX, 03XXXXXXXXX, or +923XXXXXXXXX
export const pakistaniPhoneSchema = z
  .string()
  .trim()
  .regex(
    /^(?:\+92|0)3\d{2}-?\d{7}$/,
    'Enter a valid Pakistani mobile number (e.g. 0300-1234567 or +923001234567).'
  );

export const orderStatusSchema = z.enum([
  'PLACED',
  'AT_BUTCHER',
  'AT_CHEF',
  'READY',
  'DISPATCHED',
  'BILLED',
  'COMPLETED',
  'CANCELLED',
]);

export const orderChannelSchema = z.enum(['DINE_IN', 'ONLINE']);

export const advanceLineStatusSchema = z.enum([
  'AT_BUTCHER',
  'BUTCHER_DONE',
  'COOKING',
  'READY',
  'CANCELLED',
]);

export const orderItemAddOnInputSchema = z.object({
  add_on_id: z.number().int().positive(),
  quantity: z.number().int().min(1).max(50),
});

export const orderItemInputSchema = z.object({
  size_id: z.number().int().positive(),
  quantity: z.number().int().min(1).max(100),
  notes: z.string().trim().max(255).optional().nullable(),
  add_ons: z.array(orderItemAddOnInputSchema).optional().default([]),
});

export const createDineInOrderSchema = z.object({
  branch_id: z.number().int().positive().optional(),
  table_id: z.number().int().positive({ message: 'Please select a valid table.' }),
  customer_name: z.string().trim().max(100).optional(),
  customer_phone: pakistaniPhoneSchema.optional().or(z.literal('')),
  instructions: z.string().trim().max(255).optional(),
  items: z.array(orderItemInputSchema).min(1, 'Order must contain at least one item.'),
});

export const createOnlineOrderSchema = z.object({
  branch_code: z.string().trim().min(2).max(10).optional(),
  customer_name: z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be 100 characters or fewer.'),
  customer_phone: pakistaniPhoneSchema,
  payment_method: z.enum(['Online', 'Cash']).default('Online'),
  instructions: z.string().trim().max(255).optional(),
  items: z.array(orderItemInputSchema).min(1, 'Cart must contain at least one item.'),
});

export const modifyOrderSchema = z
  .object({
    instructions: z.string().trim().max(255).nullable().optional(),
    add_items: z.array(orderItemInputSchema).optional().default([]),
    update_items: z
      .array(
        z.object({
          order_item_id: z.number().int().positive(),
          quantity: z.number().int().min(1).max(100),
          notes: z.string().trim().max(255).nullable().optional(),
        })
      )
      .optional()
      .default([]),
    remove_item_ids: z.array(z.number().int().positive()).optional().default([]),
  })
  .refine(
    (data) =>
      data.instructions !== undefined ||
      data.add_items.length > 0 ||
      data.update_items.length > 0 ||
      data.remove_item_ids.length > 0,
    { message: 'At least one modification is required.' }
  );

export const advanceLineSchema = z.object({
  new_status: advanceLineStatusSchema,
});

export const cancelOrderSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, 'Cancellation reason must be at least 5 characters.')
    .max(255),
  approver_username: z.string().trim().min(1, 'Approver username is required.'),
  approver_password: z.string().min(1, 'Approver password is required.'),
});

export const ordersListQuerySchema = z.object({
  branchId: z.coerce.number().int().positive().optional(),
  status: orderStatusSchema.optional(),
  channel: orderChannelSchema.optional(),
  date: z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
    .optional(),
});

export const trackingTokenSchema = z
  .string()
  .trim()
  .regex(/^[a-f0-9]{32}$/i, 'Invalid tracking token format.');