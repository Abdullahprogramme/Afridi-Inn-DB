import { describe, expect, it } from 'vitest';

type LineStatus =
  | 'PENDING'
  | 'AT_BUTCHER'
  | 'BUTCHER_DONE'
  | 'COOKING'
  | 'READY'
  | 'CANCELLED';

type OrderStatus =
  | 'PLACED'
  | 'AT_BUTCHER'
  | 'AT_CHEF'
  | 'READY'
  | 'DISPATCHED'
  | 'BILLED'
  | 'COMPLETED'
  | 'CANCELLED';

const ALLOWED_LINE_TRANSITIONS: Record<LineStatus, readonly LineStatus[]> = {
  PENDING: ['AT_BUTCHER', 'COOKING', 'CANCELLED'],
  AT_BUTCHER: ['BUTCHER_DONE', 'CANCELLED'],
  BUTCHER_DONE: ['COOKING', 'CANCELLED'],
  COOKING: ['READY', 'CANCELLED'],
  READY: ['CANCELLED'],
  CANCELLED: [],
};

const ALLOWED_ORDER_TRANSITIONS: Record<OrderStatus, readonly OrderStatus[]> = {
  PLACED: ['AT_BUTCHER', 'AT_CHEF', 'CANCELLED'],
  AT_BUTCHER: ['AT_CHEF', 'CANCELLED'],
  AT_CHEF: ['READY', 'CANCELLED'],
  READY: ['DISPATCHED', 'CANCELLED'],
  DISPATCHED: ['BILLED', 'CANCELLED'],
  BILLED: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

function canAdvanceLine(from: LineStatus, to: LineStatus): boolean {
  return ALLOWED_LINE_TRANSITIONS[from].includes(to);
}

function canTransitionOrder(from: OrderStatus, to: OrderStatus): boolean {
  return ALLOWED_ORDER_TRANSITIONS[from].includes(to);
}

describe('Order & line status transitions (Person 2)', () => {
  it('allows butcher -> chef -> ready flow for meat lines', () => {
    expect(canAdvanceLine('PENDING', 'AT_BUTCHER')).toBe(true);
    expect(canAdvanceLine('AT_BUTCHER', 'BUTCHER_DONE')).toBe(true);
    expect(canAdvanceLine('BUTCHER_DONE', 'COOKING')).toBe(true);
    expect(canAdvanceLine('COOKING', 'READY')).toBe(true);
  });

  it('allows direct cooking -> ready flow for non-meat lines', () => {
    expect(canAdvanceLine('PENDING', 'COOKING')).toBe(true);
    expect(canAdvanceLine('COOKING', 'READY')).toBe(true);
    expect(canAdvanceLine('PENDING', 'BUTCHER_DONE')).toBe(false);
  });

  it('enforces order lifecycle progression and terminal states', () => {
    expect(canTransitionOrder('PLACED', 'AT_BUTCHER')).toBe(true);
    expect(canTransitionOrder('PLACED', 'AT_CHEF')).toBe(true);
    expect(canTransitionOrder('AT_BUTCHER', 'AT_CHEF')).toBe(true);
    expect(canTransitionOrder('AT_CHEF', 'READY')).toBe(true);
    expect(canTransitionOrder('READY', 'DISPATCHED')).toBe(true);
    expect(canTransitionOrder('DISPATCHED', 'BILLED')).toBe(true);
    expect(canTransitionOrder('BILLED', 'COMPLETED')).toBe(true);

    expect(canTransitionOrder('COMPLETED', 'CANCELLED')).toBe(false);
    expect(canTransitionOrder('CANCELLED', 'READY')).toBe(false);
    expect(canTransitionOrder('PLACED', 'COMPLETED')).toBe(false);
  });
});