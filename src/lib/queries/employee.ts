import pool from '@/lib/db/pool';
import type { Employee, EmployeeRole, StaffLevel } from '@/types';

/**
 * Screen: Staff Employees (/staff/employees)
 * Purpose: List all employees (optionally filtered by branch_id), omitting password_hash
 * CRUD: Read
 * Tables: employee
 */
export async function getEmployees(branchId?: number): Promise<Employee[]> {
  if (branchId !== undefined) {
    const result = await pool.query<Employee>(
      `SELECT employee_id, branch_id, full_name, nic, role, staff_level, username, is_active
       FROM employee
       WHERE branch_id = $1
       ORDER BY employee_id ASC`,
      [branchId]
    );
    return result.rows;
  }

  const result = await pool.query<Employee>(
    `SELECT employee_id, branch_id, full_name, nic, role, staff_level, username, is_active
     FROM employee
     ORDER BY employee_id ASC`
  );
  return result.rows;
}

/**
 * Screen: Staff Employees (/staff/employees), Staff Home (/staff)
 * Purpose: Fetch a single employee by ID without password_hash
 * CRUD: Read
 * Tables: employee
 */
export async function getEmployeeById(employeeId: number): Promise<Employee | null> {
  const result = await pool.query<Employee>(
    `SELECT employee_id, branch_id, full_name, nic, role, staff_level, username, is_active
     FROM employee
     WHERE employee_id = $1`,
    [employeeId]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Login (/staff/login), Cancel Order Dialog
 * Purpose: Fetch employee record including password_hash for authentication
 * CRUD: Read
 * Tables: employee
 */
export async function getEmployeeByUsername(
  username: string
): Promise<(Employee & { password_hash: string }) | null> {
  const result = await pool.query<Employee & { password_hash: string }>(
    `SELECT employee_id, branch_id, full_name, nic, role, staff_level, username, password_hash, is_active
     FROM employee
     WHERE username = $1`,
    [username]
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Employees (/staff/employees)
 * Purpose: Create a new staff member with a bcrypt-hashed password (Owner only)
 * CRUD: Create
 * Tables: employee
 */
export async function createEmployee(data: {
  branch_id: number | null;
  full_name: string;
  nic: string;
  role: EmployeeRole;
  staff_level: StaffLevel;
  username: string;
  password_hash: string;
}): Promise<Employee> {
  const result = await pool.query<Employee>(
    `INSERT INTO employee (branch_id, full_name, nic, role, staff_level, username, password_hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7)
     RETURNING employee_id, branch_id, full_name, nic, role, staff_level, username, is_active`,
    [
      data.branch_id,
      data.full_name,
      data.nic,
      data.role,
      data.staff_level,
      data.username,
      data.password_hash,
    ]
  );
  return result.rows[0];
}

/**
 * Screen: Staff Employees (/staff/employees)
 * Purpose: Update employee details, role, status, or password (Owner only; soft-delete via is_active)
 * CRUD: Update
 * Tables: employee
 */
export async function updateEmployee(
  employeeId: number,
  data: {
    branch_id?: number | null;
    full_name?: string;
    role?: EmployeeRole;
    staff_level?: StaffLevel;
    is_active?: boolean;
    password_hash?: string;
  }
): Promise<Employee | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.branch_id !== undefined) {
    fields.push(`branch_id = $${idx++}`);
    params.push(data.branch_id);
  }
  if (data.full_name !== undefined) {
    fields.push(`full_name = $${idx++}`);
    params.push(data.full_name);
  }
  if (data.role !== undefined) {
    fields.push(`role = $${idx++}`);
    params.push(data.role);
  }
  if (data.staff_level !== undefined) {
    fields.push(`staff_level = $${idx++}`);
    params.push(data.staff_level);
  }
  if (data.is_active !== undefined) {
    fields.push(`is_active = $${idx++}`);
    params.push(data.is_active);
  }
  if (data.password_hash !== undefined) {
    fields.push(`password_hash = $${idx++}`);
    params.push(data.password_hash);
  }

  if (fields.length === 0) {
    return getEmployeeById(employeeId);
  }

  params.push(employeeId);
  const result = await pool.query<Employee>(
    `UPDATE employee
     SET ${fields.join(', ')}
     WHERE employee_id = $${idx}
     RETURNING employee_id, branch_id, full_name, nic, role, staff_level, username, is_active`,
    params
  );
  return result.rows[0] ?? null;
}
