'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ArrowLeft,
  Printer,
  Receipt,
  CheckCircle2,
  Banknote,
  CreditCard,
  Smartphone,
} from 'lucide-react';
import { CustomerOrder, PaymentMethod } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { formatOrderTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SimulatedPaymentBadge } from '@/components/shared/SimulatedPaymentBadge';
import { toast } from 'sonner';

export default function BillingDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const orderId = Number(id);

  const [order, setOrder] = useState<CustomerOrder | null>(null);
  const [loading, setLoading] = useState(true);
  const [method, setMethod] = useState<PaymentMethod>('Cash');
  const [isProcessing, setIsProcessing] = useState(false);

  const loadOrder = useCallback(async () => {
    try {
      const data = await apiClient.getOrderById(orderId);
      setOrder(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load order.');
    } finally {
      setLoading(false);
    }
  }, [orderId]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const handleGenerateBill = async () => {
    if (!order) return;
    setIsProcessing(true);
    try {
      await apiClient.generateBill(order.order_id);
      toast.success('Bill generated — table status set to Billing');
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not generate bill.');
    } finally {
      setIsProcessing(false);
    }
  };

  const handleRecordPayment = async () => {
    if (!order) return;
    setIsProcessing(true);
    try {
      await apiClient.recordPayment(order.order_id, method);
      toast.success('Simulated payment recorded — order COMPLETED');
      await loadOrder();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Payment failed.');
    } finally {
      setIsProcessing(false);
    }
  };

  if (loading) {
    return <div className="p-8 text-sm text-stone-500">Loading billing details...</div>;
  }

  if (!order) {
    return (
      <div className="p-8 space-y-3">
        <p className="font-bold text-[#1C1917]">Order #{id} not found.</p>
        <Link href="/staff/orders">
          <Button size="sm" variant="secondary">
            Back to Orders
          </Button>
        </Link>
      </div>
    );
  }

  const grandTotal = order.totals?.grand_total ?? 0;
  const isPaid = order.order_status === 'COMPLETED';
  const canGenerateBill = ['READY', 'DISPATCHED'].includes(order.order_status);
  const canPay = ['BILLED', 'DISPATCHED'].includes(order.order_status);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 no-print">
        <div>
          <Link
            href={`/staff/orders/${order.order_id}`}
            className="inline-flex items-center text-xs font-semibold text-[#C2410C] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Order Detail
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Billing &amp; Simulated Checkout
          </h1>
        </div>

        <Button
          variant="secondary"
          size="sm"
          onClick={() => window.print()}
        >
          <Printer className="w-4 h-4 mr-1.5" />
          Print Bill
        </Button>
      </div>

      <div className="receipt-layout grid grid-cols-1 lg:grid-cols-3 gap-6 items-start">
        {/* Printable Bill Card */}
        <Card className="receipt-card lg:col-span-2 p-6 sm:p-8 space-y-6">
          <div className="receipt-header flex flex-col sm:flex-row sm:items-start justify-between gap-4 pb-6 border-b border-[#E7E0D6]">
            <div>
              <h2 className="text-2xl font-extrabold text-[#1C1917]">Afridi Inn</h2>
              <p className="text-xs text-[#57534E] mt-1">
                Branch: {order.branch_code || 'KHI1'} · University Road, Karachi
              </p>
              <p className="text-xs text-[#57534E]">Phone: 021-38104700</p>
            </div>
            <div className="sm:text-right space-y-1">
              <p className="text-xs uppercase font-bold text-[#57534E]">Bill Number</p>
              <p className="font-mono font-extrabold text-lg text-[#1C1917]">
                {order.bill_number}
              </p>
              <p className="text-xs text-stone-500">
                Date: {order.order_date} · {formatOrderTime(order.created_at)}
              </p>
              <div className="pt-1">
                <StatusBadge status={order.order_status} type="order" />
              </div>
            </div>
          </div>

          <div className="receipt-meta flex flex-wrap justify-between gap-2 text-xs bg-[#FAF7F2] p-3 rounded-md border border-[#E7E0D6]">
            <span>
              <strong>Channel:</strong> {order.order_channel}
            </span>
            <span>
              <strong>
                {order.order_channel === 'DINE_IN' ? 'Table No:' : 'Customer:'}
              </strong>{' '}
              {order.order_channel === 'DINE_IN'
                ? `Table ${order.table_no ?? order.table_id}`
                : `${order.customer_name || 'Online Guest'} (${order.customer_phone || ''})`}
            </span>
          </div>

          {/* Line Items */}
          <div className="receipt-screen-items overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-[#E7E0D6] text-xs uppercase text-[#57534E]">
                <tr>
                  <th className="py-2">Dish / Size</th>
                  <th className="py-2 text-center">Qty</th>
                  <th className="py-2 text-right">Unit</th>
                  <th className="py-2 text-right">Line Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E7E0D6]">
                {(order.items ?? [])
                  .filter((it) => it.line_status !== 'CANCELLED')
                  .map((item) => (
                    <tr key={item.order_item_id}>
                      <td className="py-3">
                        <p className="font-semibold text-[#1C1917]">
                          {item.item_name}{' '}
                          <span className="text-xs font-normal text-stone-500">
                            ({item.size_label})
                          </span>
                        </p>
                        {(item.add_ons ?? []).map((ao) => (
                          <p key={ao.add_on_id} className="text-xs text-stone-500">
                            + {ao.quantity}x {ao.add_on_name} @{' '}
                            {formatMoney(ao.unit_price_at_order)}
                          </p>
                        ))}
                      </td>
                      <td className="py-3 text-center font-mono">{item.quantity}</td>
                      <td className="py-3 text-right font-mono">
                        {formatMoney(item.unit_price_at_order)}
                      </td>
                      <td className="py-3 text-right font-mono font-semibold">
                        {formatMoney(item.quantity * item.unit_price_at_order)}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>

          <div className="receipt-print-items">
            {(order.items ?? [])
              .filter((item) => item.line_status !== 'CANCELLED')
              .map((item) => (
                <div key={item.order_item_id} className="receipt-print-item">
                  <p className="font-semibold">
                    {item.item_name} <span className="font-normal">({item.size_label})</span>
                  </p>
                  <div className="flex justify-between gap-2 text-xs font-mono">
                    <span>
                      {item.quantity} × {formatMoney(item.unit_price_at_order)}
                    </span>
                    <span>{formatMoney(item.quantity * item.unit_price_at_order)}</span>
                  </div>
                  {(item.add_ons ?? []).map((addOn) => (
                    <p key={addOn.add_on_id} className="text-xs">
                      + {addOn.quantity} × {addOn.add_on_name} @{' '}
                      {formatMoney(addOn.unit_price_at_order)}
                    </p>
                  ))}
                </div>
              ))}
          </div>

          {/* Totals */}
          <div className="receipt-totals pt-4 border-t border-[#E7E0D6] space-y-2 max-w-xs ml-auto">
            <div className="flex justify-between text-sm text-[#57534E]">
              <span>Items Total</span>
              <span className="font-mono">{formatMoney(order.totals?.items_total ?? 0)}</span>
            </div>
            <div className="flex justify-between text-sm text-[#57534E]">
              <span>Add-ons Total</span>
              <span className="font-mono">{formatMoney(order.totals?.add_ons_total ?? 0)}</span>
            </div>
            <div className="pt-2 border-t border-[#E7E0D6] flex justify-between text-lg font-extrabold text-[#1C1917]">
              <span>Grand Total</span>
              <span className="font-mono text-[#C2410C]">{formatMoney(grandTotal)}</span>
            </div>
          </div>

          <p className="receipt-footer text-center text-xs text-stone-400 pt-4 border-t border-dashed border-[#E7E0D6]">
            Thank you for dining at Afridi Inn · Prices include all applicable charges.
          </p>
        </Card>

        {/* Right Payment Panel */}
        <Card className="p-6 space-y-5 no-print">
          <div className="flex items-center justify-between">
            <h2 className="font-bold text-base text-[#1C1917]">Payment Panel</h2>
            <SimulatedPaymentBadge />
          </div>

          {isPaid ? (
            <div className="p-4 rounded-lg bg-[#DCFCE7] border border-[#BBF7D0] text-[#15803D] space-y-2">
              <div className="flex items-center gap-2 font-bold text-sm">
                <CheckCircle2 className="w-5 h-5" />
                Payment Recorded (Paid)
              </div>
              <p className="text-xs">
                Order is COMPLETED and any dine-in table has been freed to Available.
              </p>
              <Button
                variant="secondary"
                size="sm"
                className="w-full mt-2"
                onClick={() => window.print()}
              >
                <Printer className="w-4 h-4 mr-1.5" />
                Print Receipt
              </Button>
            </div>
          ) : (
            <>
              {canGenerateBill && (
                <div className="p-4 rounded-md bg-[#FAF7F2] border border-[#E7E0D6] space-y-3">
                  <p className="text-xs text-[#57534E]">
                    Step 1: Generate the final bill to lock order items and mark the table as{' '}
                    <strong>Billing</strong>.
                  </p>
                  <Button
                    variant="secondary"
                    className="w-full"
                    isLoading={isProcessing}
                    onClick={handleGenerateBill}
                  >
                    <Receipt className="w-4 h-4 mr-2" />
                    Generate Bill
                  </Button>
                </div>
              )}

              <div className="space-y-3">
                <label className="block text-xs font-bold uppercase tracking-wider text-[#57534E]">
                  Payment Method (Simulated)
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { key: 'Cash', icon: Banknote },
                      { key: 'Card', icon: CreditCard },
                      { key: 'Online', icon: Smartphone },
                    ] as const
                  ).map((m) => {
                    const Icon = m.icon;
                    return (
                      <button
                        key={m.key}
                        type="button"
                        onClick={() => setMethod(m.key)}
                        className={`p-3 rounded-md border flex flex-col items-center gap-1 text-xs font-semibold transition-colors ${
                          method === m.key
                            ? 'bg-[#FFEDD5] border-[#C2410C] text-[#9A3412]'
                            : 'bg-white border-[#E7E0D6] text-[#57534E] hover:bg-stone-50'
                        }`}
                      >
                        <Icon className="w-4 h-4" />
                        {m.key}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 rounded-md bg-[#F3EEE6] flex items-center justify-between">
                <span className="text-xs font-semibold text-[#57534E]">
                  Amount Due (Read-Only)
                </span>
                <span className="font-mono font-extrabold text-base text-[#1C1917]">
                  {formatMoney(grandTotal)}
                </span>
              </div>

              <Button
                size="lg"
                className="w-full"
                isLoading={isProcessing}
                disabled={!canPay}
                onClick={handleRecordPayment}
              >
                <CheckCircle2 className="w-4 h-4 mr-2" />
                Record Payment ({formatMoney(grandTotal)})
              </Button>

              {!canPay && !isPaid && (
                <p className="text-xs text-stone-500 text-center">
                  Order must be DISPATCHED or BILLED before recording payment.
                </p>
              )}
            </>
          )}
        </Card>
      </div>
    </div>
  );
}
