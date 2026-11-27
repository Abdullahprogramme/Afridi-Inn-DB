import pool from '@/lib/db/pool';
import type { Branch } from '@/types';

/**
 * Screen: Staff Branches (/staff/branches), Public Footer
 * Purpose: Fetch all branches ordered by branch_id
 * CRUD: Read
 * Tables: branch
 */
export async function getAllBranches(activeOnly = false): Promise<Branch[]> {
  const sql = activeOnly
    ? `SELECT branch_id, branch_code, branch_name, phone, address, is_active
       FROM branch
       WHERE is_active = TRUE
       ORDER BY branch_id ASC`
    : `SELECT branch_id, branch_code, branch_name, phone, address, is_active
       FROM branch
       ORDER BY branch_id ASC`;
  const result = await pool.query<Branch>(sql);
  return result.rows;
}

/**
 * Screen: Staff Branches (/staff/branches)
 * Purpose: Fetch a single branch by ID
 * CRUD: Read
 * Tables: branch
 */
export async function getBranchById(branchId: number): Promise<Branch | null> {
  const result = await pool.query<Branch>(
    `SELECT branch_id, branch_code, branch_name, phone, address, is_active
     FROM branch
     WHERE branch_id = $1`,
    [branchId]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Branches (/staff/branches)
 * Purpose: Create a new branch (Owner only)
 * CRUD: Create
 * Tables: branch
 */
export async function createBranch(data: {
  branch_code: string;
  branch_name: string;
  phone: string;
  address: string;
}): Promise<Branch> {
  const result = await pool.query<Branch>(
    `INSERT INTO branch (branch_code, branch_name, phone, address)
     VALUES ($1, $2, $3, $4)
     RETURNING branch_id, branch_code, branch_name, phone, address, is_active`,
    [data.branch_code, data.branch_name, data.phone, data.address]
  );
  return result.rows[0];
}

/**
 * Screen: Staff Branches (/staff/branches)
 * Purpose: Update branch details or toggle is_active (Owner only)
 * CRUD: Update
 * Tables: branch
 */
export async function updateBranch(
  branchId: number,
  data: {
    branch_name?: string;
    phone?: string;
    address?: string;
    is_active?: boolean;
  }
): Promise<Branch | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.branch_name !== undefined) {
    fields.push(`branch_name = $${idx++}`);
    params.push(data.branch_name);
  }
  if (data.phone !== undefined) {
    fields.push(`phone = $${idx++}`);
    params.push(data.phone);
  }
  if (data.address !== undefined) {
    fields.push(`address = $${idx++}`);
    params.push(data.address);
  }
  if (data.is_active !== undefined) {
    fields.push(`is_active = $${idx++}`);
    params.push(data.is_active);
  }

  if (fields.length === 0) {
    return getBranchById(branchId);
  }

  params.push(branchId);
  const result = await pool.query<Branch>(
    `UPDATE branch
     SET ${fields.join(', ')}
     WHERE branch_id = $${idx}
     RETURNING branch_id, branch_code, branch_name, phone, address, is_active`,
    params
  );
  return result.rows[0] ?? null;
}
