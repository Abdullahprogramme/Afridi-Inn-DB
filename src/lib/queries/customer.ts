import { pool } from '@/lib/db/pool';
import type { Customer } from '@/types';

/**
 * Screen: Online Order (/order) & Customer Lookup
 * Purpose: Find an existing customer record by unique Pakistani phone number.
 * CRUD: Read
 * Tables: customer
 */
export async function getCustomerByPhone(phone: string): Promise<Customer | null> {
  const result = await pool.query<Customer>(
    `SELECT customer_id, customer_name, phone, created_at
     FROM customer
     WHERE phone = $1`,
    [phone.trim()]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Online Order (/order)
 * Purpose: Insert a new customer or update name if phone already exists.
 * CRUD: Create / Update
 * Tables: customer
 */
export async function upsertCustomer(
  customerName: string,
  phone: string
): Promise<Customer> {
  const result = await pool.query<Customer>(
    `INSERT INTO customer (customer_name, phone)
     VALUES ($1, $2)
     ON CONFLICT (phone) DO UPDATE
       SET customer_name = EXCLUDED.customer_name
     RETURNING customer_id, customer_name, phone, created_at`,
    [customerName.trim(), phone.trim()]
  );
  return result.rows[0];
}