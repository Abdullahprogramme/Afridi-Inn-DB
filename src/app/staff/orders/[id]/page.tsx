'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Plus,
  Minus,
  Trash2,
  Receipt,
  XCircle,
  CheckCircle2,
  PlusCircle,
} from 'lucide-react';
import { AddOn, CustomerOrder, FullMenuItem } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { formatOrderTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { OrderStatusStepper } from '@/components/orders/OrderStatusStepper';
import { CancelOrderDialog } from '@/components/orders/CancelOrderDialog';
import {
  ItemCustomizationDialog,
  CustomizedCartSelection,
} from '@/components/menu/ItemCustomizationDialog';
import { toast } from 'sonner';

export default function OrderDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params);
  const orderId = Number(id);

  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [menuItems, setMenuItems] = useState<FullMenuItem[]>([]);
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [loading, setLoading] = useState(true);
  const [cancelOpen, setCancelOpen] = useState(false);
  const [addItemModalOpen, setAddItemModalOpen] = useState(false);
  const [isMutating, setIsMutating] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const [ord, menu, aos] = await Promise.all([
        apiClient.getOrderById(orderId),
        apiClient.getMenu(),
        apiClient.getAddOns(),
      ]);
      setOrder(ord);
      setMenuItems(menu);
      setAddOns(aos);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const canModifyItems =
    order && !['BILLED', 'COMPLETED', 'CANCELLED'].includes(order.order_status);
  const canCancel = order && !['COMPLETED', 'CANCELLED'].includes(order.order_status);

  const handleQtyChange = async (lineId: number, newQty: number) => {
    if (newQty < 1 || !order) return;
    setIsMutating(true);
    try {
      await apiClient.modifyOrder(order.order_id, {
        update_items: [{ order_item_id: lineId, quantity: newQty }],
      });
      toast.success('Line quantity updated');
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update item.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleRemoveLine = async (lineId: number) => {
    if (!order) return;
    setIsMutating(true);
    try {
      await apiClient.modifyOrder(order.order_id, {
        remove_item_ids: [lineId],
      });
      toast.success('Item removed from order');
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not remove item.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleAddLine = async (selection: CustomizedCartSelection) => {
    if (!order) return;
    setIsMutating(true);
    try {
      await apiClient.modifyOrder(order.order_id, {
        add_items: [
          {
            size_id: selection.size_id,
            quantity: selection.quantity,
            notes: selection.notes,
            add_ons: selection.add_ons.map((a) => ({
              add_on_id: a.add_on_id,
              quantity: a.quantity,
            })),
          },
        ],
      });
      toast.success(`Added ${selection.item_name}`);
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not add item.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleConfirmOnline = async () => {
    if (!order) return;
    setIsMutating(true);
    try {
      await apiClient.confirmOnlineOrder(order.order_id);
      toast.success('Online order confirmed!');
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Confirmation failed.');
    } finally {
      setIsMutating(false);
    }
  };

  const handleCancelOrder = async (payload: {
    reason: string;
    approver_username: string;
    approver_password: string;
  }) => {
    if (!order) return;
    await apiClient.cancelOrder(order.order_id, payload);
    toast.success('Order cancelled with approval');
    await loadOrder();
  };

  if (loading) {
    return <div className="p-8 text-sm text-[#57534E]">Loading order details...</div>;
  }

  if (!order) {
    return (
      <div className="p-8 space-y-3">
        <p className="text-base font-bold text-[#1C1917]">Order #{id} not found.</p>
        <Link href="/staff/orders">
          <Button variant="secondary" size="sm">
            Back to Orders
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <Link
            href="/staff/orders"
            className="inline-flex items-center text-xs font-semibold text-[#C2410C] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> All Orders
          </Link>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-extrabold font-mono text-[#1C1917]">
              {order.bill_number}
            </h1>
            <StatusBadge status={order.order_status} type="order" />
            <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 font-semibold text-stone-700">
              {order.order_channel === 'DINE_IN'
                ? `DINE-IN · Table ${order.table_no ?? order.table_id}`
                : 'ONLINE'}
            </span>
          </div>
          <p className="text-xs text-[#57534E] mt-1">
            Placed at {formatOrderTime(order.created_at)}
            {order.special_instructions && ` · Notes: "${order.special_instructions}"`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {order.order_status === 'PLACED' && (
            <Button size="sm" onClick={handleConfirmOnline} isLoading={isMutating}>
              <CheckCircle2 className="w-4 h-4 mr-1.5" />
              Confirm Online Order
            </Button>
          )}
          {['READY', 'DISPATCHED', 'BILLED', 'COMPLETED'].includes(order.order_status) && (
            <Link href={`/staff/billing/${order.order_id}`}>
              <Button size="sm" variant="secondary">
                <Receipt className="w-4 h-4 mr-1.5" />
                Billing &amp; Payment
              </Button>
            </Link>
          )}
          {canCancel && (
            <Button size="sm" variant="destructive" onClick={() => setCancelOpen(true)}>
              <XCircle className="w-4 h-4 mr-1.5" />
              Cancel Order
            </Button>
          )}
        </div>
      </div>

      {/* Status Stepper */}
      <Card className="p-5">
        <OrderStatusStepper
          status={order.order_status}
          cancellationReason={order.cancellation_reason}
        />
      </Card>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left: Line Items */}
        <Card className="lg:col-span-2 p-5 space-y-4">
          <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D6]">
            <h2 className="text-base font-bold text-[#1C1917]">Order Line Items</h2>
            {canModifyItems && (
              <Button
                size="sm"
                variant="secondary"
                disabled={isMutating || menuItems.length === 0}
                onClick={() => setAddItemModalOpen(true)}
              >
                <PlusCircle className="w-4 h-4 mr-1.5" />
                Add Item
              </Button>
            )}
          </div>

          {!canModifyItems && (
            <p className="text-xs text-[#A16207] bg-[#FEF9C3] px-3 py-2 rounded-md">
              Order is {order.order_status}. Line items are locked by the database trigger.
            </p>
          )}

          <div className="divide-y divide-[#E7E0D6]">
            {(order.items ?? []).map((item) => (
              <div
                key={item.order_item_id}
                className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-sm text-[#1C1917]">{item.item_name}</span>
                    <span className="text-xs text-[#57534E]">({item.size_label})</span>
                    <StatusBadge status={item.line_status} type="line" />
                  </div>
                  {item.item_notes && (
                    <p className="text-xs text-[#57534E]">Note: {item.item_notes}</p>
                  )}
                  {(item.add_ons ?? []).map((ao) => (
                    <p key={ao.add_on_id} className="text-xs text-[#57534E]">
                      + {ao.quantity}x {ao.add_on_name} ({formatMoney(ao.unit_price_at_order)})
                    </p>
                  ))}
                </div>

                <div className="flex items-center gap-3 self-end sm:self-center">
                  {canModifyItems ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isMutating || item.quantity <= 1}
                        aria-label={`Decrease ${item.item_name} quantity`}
                        onClick={() => handleQtyChange(item.order_item_id, item.quantity - 1)}
                        className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C] disabled:opacity-40"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono font-bold text-sm w-6 text-center">
                        {item.quantity}
                      </span>
                      <button
                        type="button"
                        disabled={isMutating}
                        aria-label={`Increase ${item.item_name} quantity`}
                        onClick={() => handleQtyChange(item.order_item_id, item.quantity + 1)}
                        className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        disabled={isMutating}
                        aria-label={`Remove ${item.item_name} from order`}
                        onClick={() => handleRemoveLine(item.order_item_id)}
                        className="min-w-9 min-h-9 flex items-center justify-center text-[#57534E] hover:text-[#B91C1C] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                        title="Remove line item"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  ) : (
                    <span className="font-mono text-xs text-stone-600">Qty: {item.quantity}</span>
                  )}

                  <span className="font-mono font-bold text-sm text-[#1C1917] min-w-[85px] text-right">
                    {formatMoney(item.quantity * item.unit_price_at_order)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </Card>

        {/* Right: Totals & Context */}
        <div className="space-y-4">
          <Card className="p-5 space-y-3">
            <h2 className="text-base font-bold text-[#1C1917] pb-2 border-b border-[#E7E0D6]">
              Bill Totals
            </h2>
            <div className="flex justify-between text-sm text-[#57534E]">
              <span>Items Subtotal</span>
              <span className="font-mono">{formatMoney(order.totals?.items_total ?? 0)}</span>
            </div>
            <div className="flex justify-between text-sm text-[#57534E]">
              <span>Add-ons</span>
              <span className="font-mono">{formatMoney(order.totals?.add_ons_total ?? 0)}</span>
            </div>
            <div className="pt-3 border-t border-[#E7E0D6] flex justify-between text-base font-extrabold text-[#1C1917]">
              <span>Grand Total</span>
              <span className="font-mono text-[#C2410C]">
                {formatMoney(order.totals?.grand_total ?? 0)}
              </span>
            </div>
          </Card>

          <Card className="p-5 space-y-2 text-xs text-[#57534E]">
            <h2 className="text-sm font-bold text-[#1C1917] pb-1 border-b border-[#E7E0D6]">
              Customer &amp; Staff Trace
            </h2>
            {order.customer_name && (
              <p>
                <span className="font-semibold text-[#1C1917]">Customer:</span>{' '}
                {order.customer_name} ({order.customer_phone})
              </p>
            )}
            <p>
              <span className="font-semibold text-[#1C1917]">Created By ID:</span>{' '}
              {order.created_by_employee_id ?? 'Online Guest'}
            </p>
            <p>
              <span className="font-semibold text-[#1C1917]">Butcher ID:</span>{' '}
              {order.assigned_butcher_id ?? '—'}
            </p>
            <p>
              <span className="font-semibold text-[#1C1917]">Chef ID:</span>{' '}
              {order.assigned_chef_id ?? '—'}
            </p>
            <p>
              <span className="font-semibold text-[#1C1917]">Dispatcher ID:</span>{' '}
              {order.dispatched_by_employee_id ?? '—'}
            </p>
            <p>
              <span className="font-semibold text-[#1C1917]">Cashier ID:</span>{' '}
              {order.cashier_employee_id ?? '—'}
            </p>
          </Card>
        </div>
      </div>

      <CancelOrderDialog
        open={cancelOpen}
        onOpenChange={setCancelOpen}
        billNumber={order.bill_number}
        onConfirmCancel={handleCancelOrder}
      />

      <ItemCustomizationDialog
        item={addItemModalOpen ? (menuItems[0] ?? null) : null}
        allMenuRows={menuItems}
        addOns={addOns}
        onClose={() => setAddItemModalOpen(false)}
        onAdd={handleAddLine}
        buttonLabel="Add Item to Order"
      />
    </div>
  );
}
