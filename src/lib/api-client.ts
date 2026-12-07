import {
  AddOn,
  Branch,
  ButcherQueueItem,
  CustomerFeedback,
  CustomerOrder,
  DispatchQueueItem,
  Employee,
  EmployeeRole,
  FeedbackListResponse,
  FullMenuItem,
  KitchenQueueItem,
  LineStatus,
  MenuCategory,
  MenuItem,
  MenuItemSize,
  OrderChannel,
  OrderStatus,
  OrderTotals,
  Payment,
  PaymentMethod,
  PlaceOrderInput,
  PlaceOrderResponse,
  PublicTrackingPayload,
  RestaurantTable,
  SalesReportItem,
  StaffLevel,
} from '@/types';
import {
  mockAddOns,
  mockBranches,
  mockButcherQueue,
  mockCategories,
  mockDispatchQueue,
  mockEmployees,
  mockFeedbackResponse,
  mockKitchenQueue,
  mockMenuItems,
  mockOrders,
  mockPayments,
  mockSalesReport,
  mockTables,
} from '@/lib/mocks';

/**
 * Universal API Client with explicit mock mode for isolated demos and tests.
 * Set NEXT_PUBLIC_USE_MOCKS='true' to use in-memory data; otherwise calls the
 * live Next.js App Router API endpoints backed by PostgreSQL.
 */
export const USE_MOCKS = process.env.NEXT_PUBLIC_USE_MOCKS === 'true';

class ApiResponseError extends Error {
  constructor(
    message: string,
    readonly status: number
  ) {
    super(message);
    this.name = 'ApiResponseError';
  }
}

export const MOCK_DEMO_PASSWORD = 'demo';
export const MOCK_DEMO_MANAGER_USERNAME = 'demo_manager';
export const MOCK_DEMO_ACCOUNTS = [
  { role: 'Owner', username: 'demo_owner', employeeRole: 'OWNER' },
  { role: 'Manager', username: MOCK_DEMO_MANAGER_USERNAME, employeeRole: 'MANAGER' },
  { role: 'Cashier', username: 'demo_cashier', employeeRole: 'CASHIER' },
  { role: 'Chef', username: 'demo_chef', employeeRole: 'CHEF' },
  { role: 'Butcher', username: 'demo_butcher', employeeRole: 'BUTCHER' },
] as const;

export const SEEDED_STAFF_PASSWORD = 'Afridi@2026';
export const SEEDED_STAFF_MANAGER_USERNAME = 'tariq_mgr';
export const SEEDED_STAFF_ACCOUNTS = [
  { role: 'Owner', username: 'junaid_owner' },
  { role: 'Manager', username: SEEDED_STAFF_MANAGER_USERNAME },
  { role: 'F&B Manager', username: 'faisal_fb' },
  { role: 'GRO', username: 'zeeshan_gro' },
  { role: 'Cashier', username: 'kamran_cashier' },
  { role: 'Order Taker', username: 'bilal_taker' },
  { role: 'Waiter', username: 'imran_waiter' },
  { role: 'Butcher', username: 'bashir_butcher' },
  { role: 'Chef', username: 'shafi_chef' },
  { role: 'Dispatch', username: 'sohail_dispatch' },
] as const;

type MockOrderItem = NonNullable<CustomerOrder['items']>[number] & {
  item_name: string;
  size_label: string;
  requires_butcher: boolean;
};

function createMockOrderItems(
  inputItems: PlaceOrderInput['items'],
  orderId: number,
  channel: OrderChannel
): MockOrderItem[] {
  if (inputItems.length === 0) throw new Error('Order must contain at least one item.');

  return inputItems.map((inputItem, index) => {
    if (!Number.isInteger(inputItem.quantity) || inputItem.quantity <= 0) {
      throw new Error('Item quantity must be greater than zero.');
    }

    const menuItem = mockMenuItems.find((item) => item.size_id === inputItem.size_id);
    if (!menuItem || !menuItem.is_available || !menuItem.category_is_active) {
      throw new Error('Menu item is not available.');
    }

    const orderItemId = orderId * 100 + index + 1;

    return {
      order_item_id: orderItemId,
      order_id: orderId,
      size_id: inputItem.size_id,
      quantity: inputItem.quantity,
      unit_price_at_order: menuItem.price,
      line_status: channel === 'DINE_IN' && menuItem.requires_butcher ? 'AT_BUTCHER' : 'PENDING',
      item_notes: inputItem.notes ?? null,
      item_name: menuItem.item_name,
      size_label: menuItem.size_label,
      requires_butcher: menuItem.requires_butcher,
      add_ons: (inputItem.add_ons ?? []).map((inputAddOn) => {
        if (!Number.isInteger(inputAddOn.quantity) || inputAddOn.quantity <= 0) {
          throw new Error('Add-on quantity must be greater than zero.');
        }

        const addOn = mockAddOns.find((item) => item.add_on_id === inputAddOn.add_on_id);
        if (!addOn || !addOn.is_available) {
          throw new Error('Selected add-on is unavailable.');
        }

        return {
          order_item_id: orderItemId,
          add_on_id: inputAddOn.add_on_id,
          quantity: inputAddOn.quantity,
          unit_price_at_order: addOn.price,
          add_on_name: addOn.add_on_name,
        };
      }),
    };
  });
}

function getMockOrderTotals(orderId: number, items: MockOrderItem[]): OrderTotals {
  const itemsTotal = items.reduce(
    (total, item) => total + item.quantity * item.unit_price_at_order,
    0
  );
  const addOnsTotal = items.reduce(
    (total, item) =>
      total +
      (item.add_ons ?? []).reduce(
        (itemTotal, addOn) => itemTotal + addOn.quantity * addOn.unit_price_at_order,
        0
      ),
    0
  );

  return {
    order_id: orderId,
    items_total: itemsTotal,
    add_ons_total: addOnsTotal,
    grand_total: itemsTotal + addOnsTotal,
  };
}

async function fetchJson<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const message =
      (data as { error?: { message?: string } })?.error?.message ||
      `Request failed (${res.status})`;
    throw new ApiResponseError(message, res.status);
  }
  return data as T;
}

export const apiClient = {
  // ---------------------------------------------------------------------------
  // Auth
  // ---------------------------------------------------------------------------
  async login(username: string, password: string): Promise<{ employee: Employee }> {
    if (USE_MOCKS) {
      const demoAccount = MOCK_DEMO_ACCOUNTS.find((account) => account.username === username);
      if (!demoAccount || password !== MOCK_DEMO_PASSWORD) {
        throw new Error('Invalid demo credentials.');
      }

      const employee = mockEmployees.find(
        (candidate) => candidate.role === demoAccount.employeeRole && candidate.is_active
      );
      if (!employee) throw new Error('Demo account is not configured.');
      return { employee };
    }
    return fetchJson<{ employee: Employee }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    });
  },

  async logout(): Promise<void> {
    if (USE_MOCKS) return;
    await fetchJson<{ success: boolean }>('/api/auth/logout', { method: 'POST' });
  },

  // ---------------------------------------------------------------------------
  // Public & Owner Menu
  // ---------------------------------------------------------------------------
  async getMenu(includeInactive = false): Promise<FullMenuItem[]> {
    if (USE_MOCKS) {
      return includeInactive
        ? mockMenuItems
        : mockMenuItems.filter((i) => i.category_is_active && i.is_available);
    }
    return fetchJson<FullMenuItem[]>(`/api/menu${includeInactive ? '?includeInactive=true' : ''}`);
  },

  async getCategories(): Promise<MenuCategory[]> {
    if (USE_MOCKS) return mockCategories;
    return fetchJson<MenuCategory[]>('/api/menu/categories');
  },

  async createCategory(data: {
    category_name: string;
    description?: string | null;
  }): Promise<{ category: MenuCategory }> {
    if (USE_MOCKS) {
      const cat: MenuCategory = {
        category_id: Date.now(),
        category_name: data.category_name,
        description: data.description,
        is_active: true,
      };
      mockCategories.push(cat);
      return { category: cat };
    }
    return fetchJson<{ category: MenuCategory }>('/api/menu/categories', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateCategory(data: {
    category_id: number;
    category_name?: string;
    description?: string | null;
    is_active?: boolean;
  }): Promise<{ category: MenuCategory }> {
    if (USE_MOCKS) {
      const idx = mockCategories.findIndex((c) => c.category_id === data.category_id);
      if (idx >= 0) Object.assign(mockCategories[idx], data);
      return { category: mockCategories[idx] };
    }
    return fetchJson<{ category: MenuCategory }>('/api/menu/categories', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getMenuItems(): Promise<MenuItem[]> {
    if (USE_MOCKS) {
      const map = new Map<number, MenuItem>();
      for (const row of mockMenuItems) {
        const existing = map.get(row.menu_item_id);
        const size: MenuItemSize = {
          size_id: row.size_id,
          menu_item_id: row.menu_item_id,
          size_label: row.size_label,
          price: row.price,
        };
        if (existing) {
          existing.sizes?.push(size);
        } else {
          map.set(row.menu_item_id, {
            menu_item_id: row.menu_item_id,
            category_id: row.category_id,
            item_name: row.item_name,
            description: row.item_description,
            requires_butcher: row.requires_butcher,
            is_available: row.is_available,
            sizes: [size],
          });
        }
      }
      return Array.from(map.values());
    }
    return fetchJson<MenuItem[]>('/api/menu/items');
  },

  async createMenuItem(data: {
    category_id: number;
    item_name: string;
    description?: string | null;
    requires_butcher: boolean;
    sizes: { size_label: string; price: number }[];
  }): Promise<{ item: MenuItem }> {
    if (USE_MOCKS) {
      const id = Date.now();
      const cat = mockCategories.find((c) => c.category_id === data.category_id);
      const sizes: MenuItemSize[] = data.sizes.map((s, idx) => ({
        size_id: id + idx + 1,
        menu_item_id: id,
        size_label: s.size_label,
        price: s.price,
      }));
      sizes.forEach((s) => {
        mockMenuItems.push({
          category_id: data.category_id,
          category_name: cat?.category_name || 'Menu',
          category_is_active: true,
          menu_item_id: id,
          item_name: data.item_name,
          item_description: data.description,
          size_id: s.size_id,
          size_label: s.size_label,
          price: s.price,
          requires_butcher: data.requires_butcher,
          is_available: true,
        });
      });
      return {
        item: {
          menu_item_id: id,
          category_id: data.category_id,
          item_name: data.item_name,
          description: data.description,
          requires_butcher: data.requires_butcher,
          is_available: true,
          sizes,
        },
      };
    }
    return fetchJson<{ item: MenuItem }>('/api/menu/items', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateMenuItem(data: {
    menu_item_id: number;
    category_id?: number;
    item_name?: string;
    description?: string | null;
    requires_butcher?: boolean;
    is_available?: boolean;
  }): Promise<{ item: MenuItem }> {
    if (USE_MOCKS) {
      mockMenuItems.forEach((m) => {
        if (m.menu_item_id === data.menu_item_id) {
          if (data.item_name !== undefined) m.item_name = data.item_name;
          if (data.description !== undefined) m.item_description = data.description;
          if (data.requires_butcher !== undefined) m.requires_butcher = data.requires_butcher;
          if (data.is_available !== undefined) m.is_available = data.is_available;
        }
      });
      const first = mockMenuItems.find((m) => m.menu_item_id === data.menu_item_id);
      return {
        item: {
          menu_item_id: data.menu_item_id,
          category_id: first?.category_id || 1,
          item_name: first?.item_name || '',
          description: first?.item_description,
          requires_butcher: first?.requires_butcher ?? false,
          is_available: first?.is_available ?? true,
        },
      };
    }
    return fetchJson<{ item: MenuItem }>('/api/menu/items', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async createMenuSize(data: {
    menu_item_id: number;
    size_label: string;
    price: number;
  }): Promise<{ size: MenuItemSize }> {
    if (USE_MOCKS) {
      const ref = mockMenuItems.find((m) => m.menu_item_id === data.menu_item_id);
      const sizeId = Date.now();
      if (ref) {
        mockMenuItems.push({
          ...ref,
          size_id: sizeId,
          size_label: data.size_label,
          price: data.price,
        });
      }
      return { size: { size_id: sizeId, ...data } };
    }
    return fetchJson<{ size: MenuItemSize }>('/api/menu/sizes', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateMenuSize(data: {
    size_id: number;
    size_label?: string;
    price?: number;
  }): Promise<{ size: MenuItemSize }> {
    if (USE_MOCKS) {
      const target = mockMenuItems.find((m) => m.size_id === data.size_id);
      if (target) {
        if (data.size_label !== undefined) target.size_label = data.size_label;
        if (data.price !== undefined) target.price = data.price;
      }
      return {
        size: {
          size_id: data.size_id,
          menu_item_id: target?.menu_item_id || 1,
          size_label: target?.size_label || '',
          price: target?.price || 0,
        },
      };
    }
    return fetchJson<{ size: MenuItemSize }>('/api/menu/sizes', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getAddOns(includeInactive = false): Promise<AddOn[]> {
    if (USE_MOCKS) {
      return includeInactive ? mockAddOns : mockAddOns.filter((a) => a.is_available);
    }
    return fetchJson<AddOn[]>(`/api/menu/add-ons${includeInactive ? '?includeInactive=true' : ''}`);
  },

  async createAddOn(data: { add_on_name: string; price: number }): Promise<{ add_on: AddOn }> {
    if (USE_MOCKS) {
      const ao: AddOn = { add_on_id: Date.now(), ...data, is_available: true };
      mockAddOns.push(ao);
      return { add_on: ao };
    }
    return fetchJson<{ add_on: AddOn }>('/api/menu/add-ons', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateAddOn(data: {
    add_on_id: number;
    add_on_name?: string;
    price?: number;
    is_available?: boolean;
  }): Promise<{ add_on: AddOn }> {
    if (USE_MOCKS) {
      const idx = mockAddOns.findIndex((a) => a.add_on_id === data.add_on_id);
      if (idx >= 0) Object.assign(mockAddOns[idx], data);
      return { add_on: mockAddOns[idx] };
    }
    return fetchJson<{ add_on: AddOn }>('/api/menu/add-ons', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // ---------------------------------------------------------------------------
  // Tables
  // ---------------------------------------------------------------------------
  async getTables(branchId?: number): Promise<RestaurantTable[]> {
    if (USE_MOCKS) {
      return branchId ? mockTables.filter((t) => t.branch_id === branchId) : mockTables;
    }
    const qs = branchId ? `?branchId=${branchId}` : '';
    return fetchJson<RestaurantTable[]>(`/api/tables${qs}`);
  },

  async createTable(data: {
    branch_id?: number;
    table_no: number;
    capacity: number;
  }): Promise<{ table: RestaurantTable }> {
    if (USE_MOCKS) {
      const t: RestaurantTable = {
        table_id: Date.now(),
        branch_id: data.branch_id ?? 1,
        table_no: data.table_no,
        capacity: data.capacity,
        status: 'Available',
      };
      mockTables.push(t);
      return { table: t };
    }
    return fetchJson<{ table: RestaurantTable }>('/api/tables', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateTable(data: {
    table_id: number;
    capacity?: number;
    status?: 'Available' | 'Reserved';
  }): Promise<{ table: RestaurantTable }> {
    if (USE_MOCKS) {
      const idx = mockTables.findIndex((t) => t.table_id === data.table_id);
      if (idx >= 0) Object.assign(mockTables[idx], data);
      return { table: mockTables[idx] };
    }
    return fetchJson<{ table: RestaurantTable }>('/api/tables', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  // ---------------------------------------------------------------------------
  // Orders & Workflows
  // ---------------------------------------------------------------------------
  async getOrders(filters?: {
    branchId?: number;
    status?: OrderStatus;
    channel?: OrderChannel;
    date?: string;
  }): Promise<CustomerOrder[]> {
    if (USE_MOCKS) {
      return mockOrders.filter((o) => {
        if (filters?.branchId && o.branch_id !== filters.branchId) return false;
        if (filters?.status && o.order_status !== filters.status) return false;
        if (filters?.channel && o.order_channel !== filters.channel) return false;
        return true;
      });
    }
    const params = new URLSearchParams();
    if (filters?.branchId) params.set('branchId', String(filters.branchId));
    if (filters?.status) params.set('status', filters.status);
    if (filters?.channel) params.set('channel', filters.channel);
    if (filters?.date) params.set('date', filters.date);
    const qs = params.toString();
    return fetchJson<CustomerOrder[]>(`/api/orders${qs ? `?${qs}` : ''}`);
  },

  async getOrderById(orderId: number): Promise<CustomerOrder | null> {
    if (USE_MOCKS) {
      return mockOrders.find((o) => o.order_id === orderId) ?? null;
    }
    return fetchJson<CustomerOrder>(`/api/orders/${orderId}`);
  },

  async placeOnlineOrder(input: {
    branch_code?: string;
    customer_name: string;
    customer_phone: string;
    payment_method: 'Online' | 'Cash';
    instructions?: string;
    items: PlaceOrderInput['items'];
  }): Promise<PlaceOrderResponse> {
    if (USE_MOCKS) {
      const id = 100 + mockOrders.length + 1;
      const bill = `KHI1-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(id).padStart(4, '0')}`;
      const token = (
        Math.random().toString(16).slice(2) +
        Math.random().toString(16).slice(2) +
        '0000000000000000'
      ).slice(0, 32);
      const createdAt = new Date().toISOString();
      const items = createMockOrderItems(input.items, id, 'ONLINE');
      const totals = getMockOrderTotals(id, items);
      const order: CustomerOrder = {
        order_id: id,
        branch_id: 1,
        branch_code: input.branch_code || 'KHI1',
        order_channel: 'ONLINE',
        order_date: new Date().toISOString().slice(0, 10),
        daily_order_number: id,
        bill_number: bill,
        tracking_token: token,
        order_status: 'PLACED',
        customer_name: input.customer_name,
        customer_phone: input.customer_phone,
        special_instructions: input.instructions,
        created_at: createdAt,
        updated_at: createdAt,
        totals,
        items,
      };
      mockOrders.unshift(order);
      return {
        order_id: id,
        bill_number: bill,
        tracking_token: token,
        order_status: 'PLACED',
        grand_total: totals.grand_total,
      };
    }
    return fetchJson<PlaceOrderResponse>('/api/orders/online', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async placeDineInOrder(input: {
    branch_id?: number;
    table_id: number;
    customer_name?: string;
    customer_phone?: string;
    instructions?: string;
    items: PlaceOrderInput['items'];
  }): Promise<PlaceOrderResponse> {
    if (USE_MOCKS) {
      const id = 100 + mockOrders.length + 1;
      const bill = `KHI1-${new Date().toISOString().slice(0, 10).replace(/-/g, '')}-${String(id).padStart(4, '0')}`;
      const tbl = mockTables.find((t) => t.table_id === input.table_id);
      if (!tbl || tbl.branch_id !== (input.branch_id ?? 1) || tbl.status !== 'Available') {
        throw new Error('Selected table is not available.');
      }
      const createdAt = new Date().toISOString();
      const orderItems = createMockOrderItems(input.items, id, 'DINE_IN');
      const totals = getMockOrderTotals(id, orderItems);
      tbl.status = 'Occupied';
      for (const item of orderItems) {
        const queueLine = {
          order_item_id: item.order_item_id,
          order_id: id,
          branch_id: input.branch_id ?? 1,
          bill_number: bill,
          order_channel: 'DINE_IN' as const,
          table_id: input.table_id,
          table_no: tbl.table_no,
          item_name: item.item_name,
          size_label: item.size_label,
          quantity: item.quantity,
          item_notes: item.item_notes ?? null,
          created_at: createdAt,
          waiting_minutes: 0,
        };
        if (item.requires_butcher) {
          mockButcherQueue.push({ ...queueLine, line_status: 'AT_BUTCHER' });
        } else {
          mockKitchenQueue.push({ ...queueLine, line_status: 'PENDING', requires_butcher: false });
        }
      }
      const orderStatus = orderItems.some((item) => item.requires_butcher)
        ? 'AT_BUTCHER'
        : 'AT_CHEF';
      const newOrder: CustomerOrder = {
        order_id: id,
        branch_id: input.branch_id ?? 1,
        branch_code: 'KHI1',
        table_id: input.table_id,
        table_no: tbl.table_no,
        order_channel: 'DINE_IN',
        order_date: new Date().toISOString().slice(0, 10),
        daily_order_number: id,
        bill_number: bill,
        order_status: orderStatus,
        special_instructions: input.instructions,
        created_at: createdAt,
        updated_at: createdAt,
        totals,
        items: orderItems,
      };
      mockOrders.unshift(newOrder);
      return {
        order_id: id,
        bill_number: bill,
        tracking_token: null,
        order_status: orderStatus,
        grand_total: totals.grand_total,
      };
    }
    return fetchJson<PlaceOrderResponse>('/api/orders', {
      method: 'POST',
      body: JSON.stringify(input),
    });
  },

  async modifyOrder(
    orderId: number,
    payload: {
      instructions?: string | null;
      add_items?: PlaceOrderInput['items'];
      update_items?: Array<{ order_item_id: number; quantity: number; notes?: string | null }>;
      remove_item_ids?: number[];
    }
  ): Promise<CustomerOrder> {
    if (USE_MOCKS) {
      const order = mockOrders.find((o) => o.order_id === orderId);
      if (!order) throw new Error('Order not found');
      if (payload.instructions !== undefined) order.special_instructions = payload.instructions;
      if (payload.remove_item_ids && order.items) {
        order.items = order.items.filter(
          (i) => !payload.remove_item_ids?.includes(i.order_item_id)
        );
      }
      if (payload.update_items && order.items) {
        for (const u of payload.update_items) {
          const found = order.items.find((i) => i.order_item_id === u.order_item_id);
          if (found) found.quantity = u.quantity;
        }
      }
      return order;
    }
    return fetchJson<CustomerOrder>(`/api/orders/${orderId}`, {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
  },

  async confirmOnlineOrder(
    orderId: number
  ): Promise<{ order_id: number; order_status: OrderStatus }> {
    if (USE_MOCKS) {
      const order = mockOrders.find((o) => o.order_id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.order_status !== 'PLACED') {
        return { order_id: orderId, order_status: order.order_status };
      }
      for (const item of order.items ?? []) {
        const itemName = item.item_name;
        const sizeLabel = item.size_label;
        if (!itemName || !sizeLabel) {
          throw new Error('Order item details are incomplete.');
        }

        const lineStatus = item.requires_butcher ? 'AT_BUTCHER' : 'PENDING';
        item.line_status = lineStatus;
        const queueLine = {
          order_item_id: item.order_item_id,
          order_id: order.order_id,
          branch_id: order.branch_id,
          bill_number: order.bill_number,
          order_channel: 'ONLINE' as const,
          table_id: null,
          table_no: null,
          item_name: itemName,
          size_label: sizeLabel,
          quantity: item.quantity,
          item_notes: item.item_notes ?? null,
          created_at: order.created_at,
          waiting_minutes: 0,
        };
        if (item.requires_butcher) {
          mockButcherQueue.push({ ...queueLine, line_status: 'AT_BUTCHER' });
        } else {
          mockKitchenQueue.push({ ...queueLine, line_status: 'PENDING', requires_butcher: false });
        }
      }
      order.order_status = order.items?.some((item) => item.requires_butcher)
        ? 'AT_BUTCHER'
        : 'AT_CHEF';
      order.updated_at = new Date().toISOString();
      return { order_id: orderId, order_status: order.order_status };
    }
    return fetchJson<{ order_id: number; order_status: OrderStatus }>(
      `/api/orders/${orderId}/confirm`,
      { method: 'POST' }
    );
  },

  async advanceOrderLine(
    orderId: number,
    lineId: number,
    newStatus: LineStatus
  ): Promise<{
    order_id: number;
    order_item_id: number;
    line_status: LineStatus;
    order_status: OrderStatus;
  }> {
    if (USE_MOCKS) {
      const order = mockOrders.find((candidate) => candidate.order_id === orderId);
      if (!order) throw new Error('Order not found.');
      const orderItem = order.items?.find((item) => item.order_item_id === lineId);
      if (!orderItem) throw new Error('Order item not found.');

      const bIdx = mockButcherQueue.findIndex((b) => b.order_item_id === lineId);
      if (bIdx >= 0 && newStatus === 'BUTCHER_DONE') {
        const [done] = mockButcherQueue.splice(bIdx, 1);
        mockKitchenQueue.push({
          ...done,
          line_status: 'BUTCHER_DONE',
          requires_butcher: true,
        });
      }
      const kIdx = mockKitchenQueue.findIndex((k) => k.order_item_id === lineId);
      if (kIdx >= 0) {
        if (newStatus === 'READY') {
          mockKitchenQueue.splice(kIdx, 1);
        } else {
          mockKitchenQueue[kIdx].line_status = newStatus;
        }
      }
      orderItem.line_status = newStatus;
      order.updated_at = new Date().toISOString();
      const activeItems = order.items?.filter((item) => item.line_status !== 'CANCELLED') ?? [];
      if (
        newStatus === 'READY' &&
        activeItems.length > 0 &&
        activeItems.every((item) => item.line_status === 'READY')
      ) {
        order.order_status = 'READY';
        mockDispatchQueue.push({
          order_id: order.order_id,
          branch_id: order.branch_id,
          bill_number: order.bill_number,
          order_channel: order.order_channel,
          table_id: order.table_id ?? null,
          table_no: order.table_no ?? null,
          customer_name: order.customer_name ?? null,
          customer_phone: order.customer_phone ?? null,
          items_count: order.items?.length ?? 0,
          special_instructions: order.special_instructions ?? null,
          created_at: order.created_at,
          updated_at: new Date().toISOString(),
        });
      } else if (newStatus === 'READY') {
        order.order_status = activeItems.some((item) => item.line_status === 'AT_BUTCHER')
          ? 'AT_BUTCHER'
          : 'AT_CHEF';
      }
      return {
        order_id: orderId,
        order_item_id: lineId,
        line_status: newStatus,
        order_status: order.order_status,
      };
    }
    return fetchJson(`/api/orders/${orderId}/lines/${lineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ new_status: newStatus }),
    });
  },

  async dispatchOrder(orderId: number): Promise<{ order_id: number; order_status: OrderStatus }> {
    if (USE_MOCKS) {
      const order = mockOrders.find((candidate) => candidate.order_id === orderId);
      if (!order) throw new Error('Order not found.');
      if (order.order_status !== 'READY') throw new Error('Order is not ready for dispatch.');

      const dIdx = mockDispatchQueue.findIndex((d) => d.order_id === orderId);
      if (dIdx >= 0) mockDispatchQueue.splice(dIdx, 1);
      order.order_status = 'DISPATCHED';
      order.updated_at = new Date().toISOString();
      return { order_id: orderId, order_status: 'DISPATCHED' };
    }
    return fetchJson<{ order_id: number; order_status: OrderStatus }>(
      `/api/orders/${orderId}/dispatch`,
      { method: 'POST' }
    );
  },

  async cancelOrder(
    orderId: number,
    payload: { reason: string; approver_username: string; approver_password: string }
  ): Promise<{ order_id: number; order_status: OrderStatus }> {
    if (USE_MOCKS) {
      const emp = mockEmployees.find((e) => e.username === payload.approver_username);
      if (!emp || !['MANAGER', 'GRO'].includes(emp.role)) {
        throw new Error('Only an active MANAGER or GRO can approve order cancellation.');
      }
      const o = mockOrders.find((ord) => ord.order_id === orderId);
      if (o) {
        o.order_status = 'CANCELLED';
        o.cancellation_reason = payload.reason;
      }
      return { order_id: orderId, order_status: 'CANCELLED' };
    }
    return fetchJson<{ order_id: number; order_status: OrderStatus }>(
      `/api/orders/${orderId}/cancel`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    );
  },

  // ---------------------------------------------------------------------------
  // Queues
  // ---------------------------------------------------------------------------
  async getButcherQueue(branchId?: number): Promise<ButcherQueueItem[]> {
    if (USE_MOCKS) {
      return branchId ? mockButcherQueue.filter((q) => q.branch_id === branchId) : mockButcherQueue;
    }
    return fetchJson<ButcherQueueItem[]>(
      `/api/queues/butcher${branchId ? `?branchId=${branchId}` : ''}`
    );
  },

  async getKitchenQueue(branchId?: number): Promise<KitchenQueueItem[]> {
    if (USE_MOCKS) {
      return branchId ? mockKitchenQueue.filter((q) => q.branch_id === branchId) : mockKitchenQueue;
    }
    return fetchJson<KitchenQueueItem[]>(
      `/api/queues/kitchen${branchId ? `?branchId=${branchId}` : ''}`
    );
  },

  async getDispatchQueue(branchId?: number): Promise<DispatchQueueItem[]> {
    if (USE_MOCKS) {
      return branchId
        ? mockDispatchQueue.filter((q) => q.branch_id === branchId)
        : mockDispatchQueue;
    }
    return fetchJson<DispatchQueueItem[]>(
      `/api/queues/dispatch${branchId ? `?branchId=${branchId}` : ''}`
    );
  },

  // ---------------------------------------------------------------------------
  // Billing & Simulated Payments
  // ---------------------------------------------------------------------------
  async generateBill(
    orderId: number
  ): Promise<{ order_id: number; order_status: string; totals: OrderTotals }> {
    if (USE_MOCKS) {
      const o = mockOrders.find((ord) => ord.order_id === orderId);
      if (!o) throw new Error('Order not found.');
      if (!['READY', 'DISPATCHED'].includes(o.order_status)) {
        throw new Error('Order must be ready or dispatched before billing.');
      }

      o.order_status = 'BILLED';
      o.updated_at = new Date().toISOString();
      const table = mockTables.find((candidate) => candidate.table_id === o.table_id);
      if (table) table.status = 'Billing';
      return {
        order_id: orderId,
        order_status: 'BILLED',
        totals: o.totals ?? { order_id: orderId, items_total: 0, add_ons_total: 0, grand_total: 0 },
      };
    }
    return fetchJson(`/api/orders/${orderId}/bill`, { method: 'POST' });
  },

  async recordPayment(
    orderId: number,
    methodName: PaymentMethod
  ): Promise<{ simulated: boolean; payment: Payment; order_status: string }> {
    if (USE_MOCKS) {
      const o = mockOrders.find((ord) => ord.order_id === orderId);
      if (!o) throw new Error('Order not found.');
      if (!['BILLED', 'DISPATCHED'].includes(o.order_status)) {
        throw new Error('Order must be billed before payment.');
      }

      const amt = o.totals?.grand_total ?? 0;
      o.order_status = 'COMPLETED';
      o.updated_at = new Date().toISOString();
      const table = mockTables.find((candidate) => candidate.table_id === o.table_id);
      if (table) table.status = 'Available';
      const payment: Payment = {
        payment_id: Date.now(),
        order_id: orderId,
        method_name: methodName,
        payment_status: 'Paid',
        amount: amt,
        paid_at: new Date().toISOString(),
      };
      mockPayments[orderId] = payment;
      return { simulated: true, payment, order_status: 'COMPLETED' };
    }
    return fetchJson(`/api/orders/${orderId}/pay`, {
      method: 'POST',
      body: JSON.stringify({ method_name: methodName }),
    });
  },

  // ---------------------------------------------------------------------------
  // Tracking & Feedback
  // ---------------------------------------------------------------------------
  async getPublicTracking(token: string): Promise<PublicTrackingPayload | null> {
    if (USE_MOCKS) {
      const order = mockOrders.find((o) => o.tracking_token === token);
      if (!order) return null;
      return {
        tracking: {
          order_id: order.order_id,
          branch_id: order.branch_id,
          bill_number: order.bill_number,
          tracking_token: order.tracking_token,
          order_status: order.order_status,
          order_channel: order.order_channel,
          cancellation_reason: order.cancellation_reason,
          created_at: order.created_at,
          updated_at: order.updated_at,
        },
        items: (order.items ?? []).map((it) => ({
          order_item_id: it.order_item_id,
          item_name: it.item_name ?? 'Dish',
          size_label: it.size_label ?? 'Regular',
          quantity: it.quantity,
          unit_price_at_order: it.unit_price_at_order,
          line_status: it.line_status,
          add_ons: (it.add_ons ?? []).map((a) => ({
            add_on_name: a.add_on_name ?? 'Add-on',
            quantity: a.quantity,
            unit_price_at_order: a.unit_price_at_order,
          })),
        })),
        totals: order.totals ?? {
          order_id: order.order_id,
          items_total: 0,
          add_ons_total: 0,
          grand_total: 0,
        },
      };
    }
    try {
      return await fetchJson<PublicTrackingPayload>(`/api/tracking/${token}`);
    } catch (error) {
      if (error instanceof ApiResponseError && error.status === 404) return null;
      throw error;
    }
  },

  async submitFeedback(data: {
    tracking_token: string;
    rating: number;
    comments?: string;
  }): Promise<{ feedback: CustomerFeedback }> {
    if (USE_MOCKS) {
      const order = mockOrders.find(
        (candidate) => candidate.tracking_token === data.tracking_token
      );
      if (!order) throw new Error('Order not found for this tracking token.');
      if (order.order_status !== 'COMPLETED') {
        throw new Error('Feedback can only be submitted after the order is completed.');
      }

      const fb: CustomerFeedback = {
        feedback_id: Date.now(),
        customer_id: 1,
        order_id: order.order_id,
        rating: data.rating,
        comments: data.comments ?? null,
        submitted_at: new Date().toISOString(),
      };
      mockFeedbackResponse.feedback.unshift({
        ...fb,
        bill_number: order.bill_number,
        customer_name: order.customer_name ?? 'Guest',
      });
      return { feedback: fb };
    }
    return fetchJson<{ feedback: CustomerFeedback }>('/api/feedback', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async getFeedbackList(branchId?: number): Promise<FeedbackListResponse> {
    if (USE_MOCKS) return mockFeedbackResponse;
    return fetchJson<FeedbackListResponse>(
      `/api/feedback${branchId ? `?branchId=${branchId}` : ''}`
    );
  },

  // ---------------------------------------------------------------------------
  // Reports
  // ---------------------------------------------------------------------------
  async getSalesReport(filters?: {
    branchId?: number;
    from?: string;
    to?: string;
    channel?: OrderChannel;
    category?: string;
  }): Promise<SalesReportItem[]> {
    if (USE_MOCKS) {
      return mockSalesReport.filter((r) => {
        if (filters?.branchId && r.branch_id !== filters.branchId) return false;
        if (filters?.from && r.order_date < filters.from) return false;
        if (filters?.to && r.order_date > filters.to) return false;
        if (filters?.channel && r.order_channel !== filters.channel) return false;
        if (filters?.category && r.category_name !== filters.category) return false;
        return true;
      });
    }
    const params = new URLSearchParams();
    if (filters?.branchId) params.set('branchId', String(filters.branchId));
    if (filters?.from) params.set('from', filters.from);
    if (filters?.to) params.set('to', filters.to);
    if (filters?.channel) params.set('channel', filters.channel);
    if (filters?.category) params.set('category', filters.category);
    const qs = params.toString();
    return fetchJson<SalesReportItem[]>(`/api/reports/sales${qs ? `?${qs}` : ''}`);
  },

  // ---------------------------------------------------------------------------
  // Owner: Employees & Branches
  // ---------------------------------------------------------------------------
  async getEmployees(branchId?: number): Promise<Employee[]> {
    if (USE_MOCKS) {
      return branchId ? mockEmployees.filter((e) => e.branch_id === branchId) : mockEmployees;
    }
    return fetchJson<Employee[]>(`/api/employees${branchId ? `?branchId=${branchId}` : ''}`);
  },

  async createEmployee(data: {
    branch_id: number | null;
    full_name: string;
    nic: string;
    role: EmployeeRole;
    staff_level: StaffLevel;
    username: string;
    password: string;
  }): Promise<{ employee: Employee }> {
    if (USE_MOCKS) {
      const emp: Employee = {
        employee_id: Date.now(),
        branch_id: data.branch_id,
        full_name: data.full_name,
        nic: data.nic,
        role: data.role,
        staff_level: data.staff_level,
        username: data.username,
        is_active: true,
      };
      mockEmployees.push(emp);
      return { employee: emp };
    }
    return fetchJson<{ employee: Employee }>('/api/employees', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateEmployee(data: {
    employee_id: number;
    branch_id?: number | null;
    full_name?: string;
    role?: EmployeeRole;
    staff_level?: StaffLevel;
    is_active?: boolean;
    password?: string;
  }): Promise<{ employee: Employee }> {
    if (USE_MOCKS) {
      const idx = mockEmployees.findIndex((e) => e.employee_id === data.employee_id);
      if (idx >= 0) Object.assign(mockEmployees[idx], data);
      return { employee: mockEmployees[idx] };
    }
    return fetchJson<{ employee: Employee }>('/api/employees', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },

  async getBranches(): Promise<Branch[]> {
    if (USE_MOCKS) return mockBranches;
    return fetchJson<Branch[]>('/api/branches');
  },

  async createBranch(data: {
    branch_code: string;
    branch_name: string;
    phone: string;
    address: string;
  }): Promise<{ branch: Branch }> {
    if (USE_MOCKS) {
      const b: Branch = { branch_id: Date.now(), ...data, is_active: true };
      mockBranches.push(b);
      return { branch: b };
    }
    return fetchJson<{ branch: Branch }>('/api/branches', {
      method: 'POST',
      body: JSON.stringify(data),
    });
  },

  async updateBranch(data: {
    branch_id: number;
    branch_name?: string;
    phone?: string;
    address?: string;
    is_active?: boolean;
  }): Promise<{ branch: Branch }> {
    if (USE_MOCKS) {
      const idx = mockBranches.findIndex((b) => b.branch_id === data.branch_id);
      if (idx >= 0) Object.assign(mockBranches[idx], data);
      return { branch: mockBranches[idx] };
    }
    return fetchJson<{ branch: Branch }>('/api/branches', {
      method: 'PATCH',
      body: JSON.stringify(data),
    });
  },
};
