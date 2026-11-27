import pool from '@/lib/db/pool';
import { withTransaction } from '@/lib/db/tx';
import type { FullMenuItem, MenuCategory, MenuItem, MenuItemSize, AddOn } from '@/types';

/**
 * Screen: Public Menu (/menu), Online Order (/order), Dine-In Order (/staff/orders/new), Staff Menu (/staff/menu)
 * Purpose: Read flattened menu items with categories and sizes from v_menu_full
 * CRUD: Read
 * Tables: v_menu_full (menu_category, menu_item, menu_item_size)
 */
export async function getFullMenu(includeInactive = false): Promise<FullMenuItem[]> {
  const sql = includeInactive
    ? `SELECT category_id, category_name, category_is_active, menu_item_id, item_name,
              item_description, size_id, size_label, price, requires_butcher, is_available
       FROM v_menu_full`
    : `SELECT category_id, category_name, category_is_active, menu_item_id, item_name,
              item_description, size_id, size_label, price, requires_butcher, is_available
       FROM v_menu_full
       WHERE category_is_active = TRUE`;
  const result = await pool.query(sql);
  return result.rows.map((r) => ({
    ...r,
    price: parseFloat(r.price),
  }));
}

/**
 * Screen: Public Menu (/menu), Staff Menu (/staff/menu)
 * Purpose: List menu categories
 * CRUD: Read
 * Tables: menu_category
 */
export async function getCategories(includeInactive = true): Promise<MenuCategory[]> {
  const sql = includeInactive
    ? `SELECT category_id, category_name, description, is_active
       FROM menu_category
       ORDER BY category_id ASC`
    : `SELECT category_id, category_name, description, is_active
       FROM menu_category
       WHERE is_active = TRUE
       ORDER BY category_id ASC`;
  const result = await pool.query<MenuCategory>(sql);
  return result.rows;
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Create a new menu category (Owner only)
 * CRUD: Create
 * Tables: menu_category
 */
export async function createCategory(data: {
  category_name: string;
  description?: string | null;
}): Promise<MenuCategory> {
  const result = await pool.query<MenuCategory>(
    `INSERT INTO menu_category (category_name, description)
     VALUES ($1, $2)
     RETURNING category_id, category_name, description, is_active`,
    [data.category_name, data.description ?? null]
  );
  return result.rows[0];
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Update or activate/deactivate a menu category (Owner only)
 * CRUD: Update
 * Tables: menu_category
 */
export async function updateCategory(
  categoryId: number,
  data: { category_name?: string; description?: string | null; is_active?: boolean }
): Promise<MenuCategory | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.category_name !== undefined) {
    fields.push(`category_name = $${idx++}`);
    params.push(data.category_name);
  }
  if (data.description !== undefined) {
    fields.push(`description = $${idx++}`);
    params.push(data.description);
  }
  if (data.is_active !== undefined) {
    fields.push(`is_active = $${idx++}`);
    params.push(data.is_active);
  }

  if (fields.length === 0) {
    const res = await pool.query<MenuCategory>(
      `SELECT category_id, category_name, description, is_active FROM menu_category WHERE category_id = $1`,
      [categoryId]
    );
    return res.rows[0] ?? null;
  }

  params.push(categoryId);
  const result = await pool.query<MenuCategory>(
    `UPDATE menu_category
     SET ${fields.join(', ')}
     WHERE category_id = $${idx}
     RETURNING category_id, category_name, description, is_active`,
    params
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: List menu items with their sizes
 * CRUD: Read
 * Tables: menu_item, menu_item_size
 */
export async function getMenuItems(): Promise<MenuItem[]> {
  const itemsRes = await pool.query<MenuItem>(
    `SELECT menu_item_id, category_id, item_name, description, requires_butcher, is_available
     FROM menu_item
     ORDER BY menu_item_id ASC`
  );
  const sizesRes = await pool.query<MenuItemSize>(
    `SELECT size_id, menu_item_id, size_label, price
     FROM menu_item_size
     ORDER BY price ASC`
  );

  const sizesByItem = new Map<number, MenuItemSize[]>();
  for (const s of sizesRes.rows) {
    const list = sizesByItem.get(s.menu_item_id) ?? [];
    list.push({ ...s, price: parseFloat(String(s.price)) });
    sizesByItem.set(s.menu_item_id, list);
  }

  return itemsRes.rows.map((item) => ({
    ...item,
    sizes: sizesByItem.get(item.menu_item_id) ?? [],
  }));
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Create a menu item and its initial sizes atomically in one transaction (Owner only)
 * CRUD: Create
 * Tables: menu_item, menu_item_size
 */
export async function createMenuItem(data: {
  category_id: number;
  item_name: string;
  description?: string | null;
  requires_butcher: boolean;
  sizes: { size_label: string; price: number }[];
}): Promise<MenuItem> {
  return withTransaction(async (client) => {
    const itemRes = await client.query<MenuItem>(
      `INSERT INTO menu_item (category_id, item_name, description, requires_butcher)
       VALUES ($1, $2, $3, $4)
       RETURNING menu_item_id, category_id, item_name, description, requires_butcher, is_available`,
      [data.category_id, data.item_name, data.description ?? null, data.requires_butcher]
    );
    const item = itemRes.rows[0];

    const createdSizes: MenuItemSize[] = [];
    for (const s of data.sizes) {
      const sizeRes = await client.query<MenuItemSize>(
        `INSERT INTO menu_item_size (menu_item_id, size_label, price)
         VALUES ($1, $2, $3)
         RETURNING size_id, menu_item_id, size_label, price`,
        [item.menu_item_id, s.size_label, s.price]
      );
      createdSizes.push({
        ...sizeRes.rows[0],
        price: parseFloat(String(sizeRes.rows[0].price)),
      });
    }

    return { ...item, sizes: createdSizes };
  });
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Update a menu item or toggle is_available (Owner only)
 * CRUD: Update
 * Tables: menu_item
 */
export async function updateMenuItem(
  menuItemId: number,
  data: {
    category_id?: number;
    item_name?: string;
    description?: string | null;
    requires_butcher?: boolean;
    is_available?: boolean;
  }
): Promise<MenuItem | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.category_id !== undefined) {
    fields.push(`category_id = $${idx++}`);
    params.push(data.category_id);
  }
  if (data.item_name !== undefined) {
    fields.push(`item_name = $${idx++}`);
    params.push(data.item_name);
  }
  if (data.description !== undefined) {
    fields.push(`description = $${idx++}`);
    params.push(data.description);
  }
  if (data.requires_butcher !== undefined) {
    fields.push(`requires_butcher = $${idx++}`);
    params.push(data.requires_butcher);
  }
  if (data.is_available !== undefined) {
    fields.push(`is_available = $${idx++}`);
    params.push(data.is_available);
  }

  if (fields.length === 0) {
    const res = await pool.query<MenuItem>(
      `SELECT menu_item_id, category_id, item_name, description, requires_butcher, is_available
       FROM menu_item WHERE menu_item_id = $1`,
      [menuItemId]
    );
    return res.rows[0] ?? null;
  }

  params.push(menuItemId);
  const result = await pool.query<MenuItem>(
    `UPDATE menu_item
     SET ${fields.join(', ')}
     WHERE menu_item_id = $${idx}
     RETURNING menu_item_id, category_id, item_name, description, requires_butcher, is_available`,
    params
  );
  return result.rows[0] ?? null;
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Add a new size option to an existing menu item (Owner only)
 * CRUD: Create
 * Tables: menu_item_size
 */
export async function createMenuItemSize(data: {
  menu_item_id: number;
  size_label: string;
  price: number;
}): Promise<MenuItemSize> {
  const result = await pool.query<MenuItemSize>(
    `INSERT INTO menu_item_size (menu_item_id, size_label, price)
     VALUES ($1, $2, $3)
     RETURNING size_id, menu_item_id, size_label, price`,
    [data.menu_item_id, data.size_label, data.price]
  );
  return { ...result.rows[0], price: parseFloat(String(result.rows[0].price)) };
}

/**
 * Screen: Staff Menu (/staff/menu)
 * Purpose: Update size label or price (affects future orders only; snapshots protect history)
 * CRUD: Update
 * Tables: menu_item_size
 */
export async function updateMenuItemSize(
  sizeId: number,
  data: { size_label?: string; price?: number }
): Promise<MenuItemSize | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.size_label !== undefined) {
    fields.push(`size_label = $${idx++}`);
    params.push(data.size_label);
  }
  if (data.price !== undefined) {
    fields.push(`price = $${idx++}`);
    params.push(data.price);
  }

  if (fields.length === 0) {
    const res = await pool.query<MenuItemSize>(
      `SELECT size_id, menu_item_id, size_label, price FROM menu_item_size WHERE size_id = $1`,
      [sizeId]
    );
    return res.rows[0] ? { ...res.rows[0], price: parseFloat(String(res.rows[0].price)) } : null;
  }

  params.push(sizeId);
  const result = await pool.query<MenuItemSize>(
    `UPDATE menu_item_size
     SET ${fields.join(', ')}
     WHERE size_id = $${idx}
     RETURNING size_id, menu_item_id, size_label, price`,
    params
  );
  return result.rows[0]
    ? { ...result.rows[0], price: parseFloat(String(result.rows[0].price)) }
    : null;
}

/**
 * Screen: Online Order (/order), Staff Add-Ons (/staff/add-ons)
 * Purpose: List add-ons (active only for public, optionally all for owner)
 * CRUD: Read
 * Tables: add_on
 */
export async function getAddOns(includeInactive = false): Promise<AddOn[]> {
  const sql = includeInactive
    ? `SELECT add_on_id, add_on_name, price, is_available FROM add_on ORDER BY add_on_id ASC`
    : `SELECT add_on_id, add_on_name, price, is_available FROM add_on WHERE is_available = TRUE ORDER BY add_on_id ASC`;
  const result = await pool.query<AddOn>(sql);
  return result.rows.map((r) => ({ ...r, price: parseFloat(String(r.price)) }));
}

/**
 * Screen: Staff Add-Ons (/staff/add-ons)
 * Purpose: Create a new add-on (Owner only)
 * CRUD: Create
 * Tables: add_on
 */
export async function createAddOn(data: { add_on_name: string; price: number }): Promise<AddOn> {
  const result = await pool.query<AddOn>(
    `INSERT INTO add_on (add_on_name, price)
     VALUES ($1, $2)
     RETURNING add_on_id, add_on_name, price, is_available`,
    [data.add_on_name, data.price]
  );
  return { ...result.rows[0], price: parseFloat(String(result.rows[0].price)) };
}

/**
 * Screen: Staff Add-Ons (/staff/add-ons)
 * Purpose: Update an add-on name, price, or availability (Owner only)
 * CRUD: Update
 * Tables: add_on
 */
export async function updateAddOn(
  addOnId: number,
  data: { add_on_name?: string; price?: number; is_available?: boolean }
): Promise<AddOn | null> {
  const fields: string[] = [];
  const params: unknown[] = [];
  let idx = 1;

  if (data.add_on_name !== undefined) {
    fields.push(`add_on_name = $${idx++}`);
    params.push(data.add_on_name);
  }
  if (data.price !== undefined) {
    fields.push(`price = $${idx++}`);
    params.push(data.price);
  }
  if (data.is_available !== undefined) {
    fields.push(`is_available = $${idx++}`);
    params.push(data.is_available);
  }

  if (fields.length === 0) {
    const res = await pool.query<AddOn>(
      `SELECT add_on_id, add_on_name, price, is_available FROM add_on WHERE add_on_id = $1`,
      [addOnId]
    );
    return res.rows[0] ? { ...res.rows[0], price: parseFloat(String(res.rows[0].price)) } : null;
  }

  params.push(addOnId);
  const result = await pool.query<AddOn>(
    `UPDATE add_on
     SET ${fields.join(', ')}
     WHERE add_on_id = $${idx}
     RETURNING add_on_id, add_on_name, price, is_available`,
    params
  );
  return result.rows[0]
    ? { ...result.rows[0], price: parseFloat(String(result.rows[0].price)) }
    : null;
}
