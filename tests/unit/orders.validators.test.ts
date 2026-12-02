import { describe, expect, it } from 'vitest';
import {
  advanceLineSchema,
  cancelOrderSchema,
  createDineInOrderSchema,
  createOnlineOrderSchema,
  modifyOrderSchema,
  pakistaniPhoneSchema,
  trackingTokenSchema,
} from '@/lib/validators/orders';

describe('Order validators (Person 2)', () => {
  describe('pakistaniPhoneSchema', () => {
    it('accepts valid Pakistani mobile numbers and rejects invalid ones', () => {
      expect(pakistaniPhoneSchema.safeParse('03001112233').success).toBe(true);
      expect(pakistaniPhoneSchema.safeParse('12345').success).toBe(false);
    });
  });

  describe('createOnlineOrderSchema', () => {
    it('accepts valid online order payload', () => {
      const parsed = createOnlineOrderSchema.safeParse({
        branch_code: 'KHI1',
        customer_name: 'Ayesha Siddiqui',
        customer_phone: '03001112233',
        payment_method: 'Online',
        instructions: 'Call on arrival',
        items: [
          {
            size_id: 1,
            quantity: 1,
            notes: 'Medium spice',
            add_ons: [{ add_on_id: 1, quantity: 1 }],
          },
        ],
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects invalid payment_method or empty items', () => {
      const badPayment = createOnlineOrderSchema.safeParse({
        branch_code: 'KHI1',
        customer_name: 'Test User',
        customer_phone: '03001234567',
        payment_method: 'COD',
        items: [{ size_id: 1, quantity: 1 }],
      });
      expect(badPayment.success).toBe(false);

      const emptyItems = createOnlineOrderSchema.safeParse({
        branch_code: 'KHI1',
        customer_name: 'Test User',
        customer_phone: '03001234567',
        payment_method: 'Cash',
        items: [],
      });
      expect(emptyItems.success).toBe(false);
    });
  });

  describe('createDineInOrderSchema', () => {
    it('accepts dine-in order with table_id and items', () => {
      const parsed = createDineInOrderSchema.safeParse({
        table_id: 2,
        instructions: 'No raw onions',
        items: [{ size_id: 3, quantity: 2 }],
      });
      expect(parsed.success).toBe(true);
    });

    it('rejects non-positive quantity', () => {
      const parsed = createDineInOrderSchema.safeParse({
        table_id: 2,
        items: [{ size_id: 3, quantity: 0 }],
      });
      expect(parsed.success).toBe(false);
    });
  });

  describe('modifyOrderSchema', () => {
    it('accepts partial updates before billing', () => {
      const parsed = modifyOrderSchema.safeParse({
        instructions: 'Updated note',
        add_items: [{ size_id: 1, quantity: 1 }],
        update_items: [{ order_item_id: 10, quantity: 2 }],
        remove_item_ids: [11],
      });
      expect(parsed.success).toBe(true);
    });
  });

  describe('advanceLineSchema', () => {
    it('accepts valid line statuses and rejects invalid ones', () => {
      for (const status of [
        'AT_BUTCHER',
        'BUTCHER_DONE',
        'COOKING',
        'READY',
      ] as const) {
        expect(advanceLineSchema.safeParse({ new_status: status }).success).toBe(
          true
        );
      }

      expect(
        advanceLineSchema.safeParse({ new_status: 'DISPATCHED' }).success
      ).toBe(false);
    });
  });

  describe('cancelOrderSchema', () => {
    it('requires reason and approver credentials', () => {
      const valid = cancelOrderSchema.safeParse({
        reason: 'Guest left before prep',
        approver_username: 'tariq_mgr',
        approver_password: 'Afridi@2026',
      });
      expect(valid.success).toBe(true);

      const missingReason = cancelOrderSchema.safeParse({
        reason: '',
        approver_username: 'tariq_mgr',
        approver_password: 'Afridi@2026',
      });
      expect(missingReason.success).toBe(false);
    });
  });

  describe('trackingTokenSchema', () => {
    it('validates non-empty tracking token string', () => {
      expect(
        trackingTokenSchema.safeParse('9b636051b2d64abd8c48cdfc501be52a').success
      ).toBe(true);
      expect(trackingTokenSchema.safeParse('').success).toBe(false);
    });
  });
});