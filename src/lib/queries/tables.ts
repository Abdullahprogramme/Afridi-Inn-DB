import pool from '@/lib/db/pool';
import type { RestaurantTable } from '@/types';

/**
 * Screen: Staff Tables (/staff/tables), New Dine-in Order (/staff/orders/new)
 * Purpose: List all tables for a branch ordered by table_no
 * CRUD: Read
 * Tables: restaurant_table
 */
export async function getTables(branchId: number): Promise<RestaurantTable[]> {
  const result = await pool.query<RestaurantTable>(
    `SELECT table_id, branch_id, table_no, capacity, status
     FROM restaurant_table
     WHERE branch_id = $1
     ORDER BY table_no ASC`,
    [branchId]
  );
  return result.rows;
}

/**
 * Screen: Staff Tables (/staff/tables)
 * Purpose: Fetch a single table by ID
 * CRUD: Read
 * Tables: restaurant_table
 */
export async function getTableById(tableId: number): Promise<RestaurantTable | null> {
  const result = await pool.query<RestaurantTable>(
    `SELECT table_id, branch_id, table_no, capacity, status
     FROM restaurant_table
     WHERE table_id = $1`,
    [tableId]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Tables (/staff/tables)
 * Purpose: Add a new numbered table (positive, not a multiple of 10)
 * CRUD: Create
 * Tables: restaurant_table
 */
export async function createTable(data: {
  branch_id: number;
  table_no: number;
  capacity: number;
}): Promise<RestaurantTable> {
  const result = await pool.query<RestaurantTable>(
    `INSERT INTO restaurant_table (branch_id, table_no, capacity, status)
     VALUES ($1, $2, $3, 'Available')
     RETURNING table_id, branch_id, table_no, capacity, status`,
    [data.branch_id, data.table_no, data.capacity]
  );
  return result.rows[0];
}

/**
 * Screen: Staff Tables (/staff/tables)
 * Purpose: Update table capacity or manual status (Available / Reserved only; Occupied/Billing are set by order procedures)
 * CRUD: Update
 * Tables: restaurant_table
 */
export async function updateTable(
  tableId: number,
  branchId: number | null,
  data: { capacity?: number; status?: 'Available' | 'Reserved' }
): Promise<RestaurantTable | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.capacity !== undefined) {
    fields.push(`capacity = $${idx++}`);
    params.push(data.capacity);
  }
  if (data.status !== undefined) {
    fields.push(`status = $${idx++}`);
    params.push(data.status);
  }

  if (fields.length === 0) {
    return getTableById(tableId);
  }

  params.push(tableId);
  const whereBranch = branchId !== null ? ` AND branch_id = $${idx + 1}` : '';
  if (branchId !== null) {
    params.push(branchId);
  }

  const result = await pool.query<RestaurantTable>(
    `UPDATE restaurant_table
     SET ${fields.join(', ')}
     WHERE table_id = $${idx}${whereBranch}
     RETURNING table_id, branch_id, table_no, capacity, status`,
    params
  );
  return result.rows[0] ?? null;
}
