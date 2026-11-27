import { describe, it, expect } from 'vitest';
import { createEmployeeSchema } from '@/lib/validators/employees';
import { createTableSchema } from '@/lib/validators/tables';
import { createBranchSchema } from '@/lib/validators/branches';
import { createFeedbackSchema } from '@/lib/validators/feedback';
import { recordPaymentSchema } from '@/lib/validators/payments';
import { createItemSchema } from '@/lib/validators/menu';

describe('Person 3 Zod Validators', () => {
  it('validates employee NIC (accepts 13 digits and strips dashes, rejects invalid)', () => {
    const valid = createEmployeeSchema.safeParse({
      branch_id: 1,
      full_name: 'Test Employee',
      nic: '42101-1234567-1',
      role: 'CASHIER',
      staff_level: 'Junior',
      username: 'test_emp',
      password: 'Password123',
    });
    expect(valid.success).toBe(true);
    if (valid.success) {
      expect(valid.data.nic).toBe('4210112345671');
    }

    const shortNic = createEmployeeSchema.safeParse({
      branch_id: 1,
      full_name: 'Test Employee',
      nic: '421011234567',
      role: 'CASHIER',
      staff_level: 'Junior',
      username: 'test_emp',
      password: 'Password123',
    });
    expect(shortNic.success).toBe(false);
  });

  it('rejects table numbers that are 0, negative, or multiples of 10', () => {
    expect(createTableSchema.safeParse({ table_no: 11, capacity: 4 }).success).toBe(true);
    expect(createTableSchema.safeParse({ table_no: 10, capacity: 4 }).success).toBe(false);
    expect(createTableSchema.safeParse({ table_no: 20, capacity: 4 }).success).toBe(false);
    expect(createTableSchema.safeParse({ table_no: 0, capacity: 4 }).success).toBe(false);
    expect(createTableSchema.safeParse({ table_no: -5, capacity: 4 }).success).toBe(false);
  });

  it('validates branch_code uppercase alphanumeric format', () => {
    expect(
      createBranchSchema.safeParse({
        branch_code: 'KHI3',
        branch_name: 'DHA Branch',
        phone: '021-35555555',
        address: 'DHA Phase 6, Karachi',
      }).success
    ).toBe(true);

    expect(
      createBranchSchema.safeParse({
        branch_code: 'khi3',
        branch_name: 'DHA Branch',
        phone: '021-35555555',
        address: 'DHA Phase 6, Karachi',
      }).success
    ).toBe(false);
  });

  it('validates feedback rating 1-5 and 32-char tracking token', () => {
    const token = 'a1b2c3d4e5f6789012345678abcdef12';
    expect(createFeedbackSchema.safeParse({ tracking_token: token, rating: 5 }).success).toBe(true);
    expect(createFeedbackSchema.safeParse({ tracking_token: token, rating: 6 }).success).toBe(false);
    expect(createFeedbackSchema.safeParse({ tracking_token: token, rating: 0 }).success).toBe(false);
    expect(createFeedbackSchema.safeParse({ tracking_token: 'short', rating: 5 }).success).toBe(false);
  });

  it('validates simulated payment methods', () => {
    expect(recordPaymentSchema.safeParse({ method_name: 'Cash' }).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ method_name: 'Card' }).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ method_name: 'Online' }).success).toBe(true);
    expect(recordPaymentSchema.safeParse({ method_name: 'Crypto' }).success).toBe(false);
  });

  it('requires at least one size when creating a menu item', () => {
    expect(
      createItemSchema.safeParse({
        category_id: 1,
        item_name: 'Mutton Karahi',
        requires_butcher: true,
        sizes: [],
      }).success
    ).toBe(false);
  });
});
