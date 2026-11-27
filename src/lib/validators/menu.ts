import { z } from 'zod';

export const createCategorySchema = z.object({
  category_name: z.string().min(1, 'Category name is required.').max(50),
  description: z.string().max(255).optional().nullable(),
});

export const updateCategorySchema = z.object({
  category_id: z.number().int().positive(),
  category_name: z.string().min(1).max(50).optional(),
  description: z.string().max(255).optional().nullable(),
  is_active: z.boolean().optional(),
});

export const createItemSchema = z.object({
  category_id: z.number().int().positive(),
  item_name: z.string().min(1, 'Item name is required.').max(100),
  description: z.string().max(255).optional().nullable(),
  requires_butcher: z.boolean(),
  sizes: z
    .array(
      z.object({
        size_label: z.string().min(1, 'Size label is required.'),
        price: z.number().positive('Price must be positive.'),
      })
    )
    .min(1, 'At least one size is required.'),
});

export const updateItemSchema = z.object({
  menu_item_id: z.number().int().positive(),
  category_id: z.number().int().positive().optional(),
  item_name: z.string().min(1).max(100).optional(),
  description: z.string().max(255).optional().nullable(),
  requires_butcher: z.boolean().optional(),
  is_available: z.boolean().optional(),
});

export const createSizeSchema = z.object({
  menu_item_id: z.number().int().positive(),
  size_label: z.string().min(1, 'Size label is required.'),
  price: z.number().positive('Price must be positive.'),
});

export const updateSizeSchema = z.object({
  size_id: z.number().int().positive(),
  size_label: z.string().min(1).optional(),
  price: z.number().positive('Price must be positive.').optional(),
});

export const createAddOnSchema = z.object({
  add_on_name: z.string().min(1, 'Add-on name is required.').max(100),
  price: z.number().nonnegative('Price must be non-negative.'),
});

export const updateAddOnSchema = z.object({
  add_on_id: z.number().int().positive(),
  add_on_name: z.string().min(1).max(100).optional(),
  price: z.number().nonnegative().optional(),
  is_available: z.boolean().optional(),
});

