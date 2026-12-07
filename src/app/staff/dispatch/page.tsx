'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Truck, CheckCircle2, Phone, User, RefreshCw } from 'lucide-react';
import { DispatchQueueItem } from '@/types';
import { apiClient } from '@/lib/api-client';
import { usePolling } from '@/hooks/usePolling';
import { formatOrderTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/shared/EmptyState';
import { toast } from 'sonner';

export default function DispatchQueuePage() {
  const [orders, setOrders] = useState<DispatchQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchDispatch = useCallback(async () => {
    try {
      const data = await apiClient.getDispatchQueue();
      setOrders(data);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load dispatch queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDispatch();
  }, [fetchDispatch]);

  usePolling(fetchDispatch, 5000, true);

  const handleHandOver = async (order: DispatchQueueItem) => {
    setBusyId(order.order_id);
    try {
      await apiClient.dispatchOrder(order.order_id);
      toast.success(`${order.bill_number} handed over!`);
      await fetchDispatch();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to dispatch order.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917] flex items-center gap-2.5">
            <Truck className="w-7 h-7 text-[#C2410C]" />
            Dispatch &amp; Handover
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Orders marked READY by the kitchen · Auto-polls every 5 seconds
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={fetchDispatch}>
          <RefreshCw className="w-4 h-4 mr-1.5" />
          Refresh
        </Button>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {loading
          ? 'Loading dispatch queue.'
          : loadError
            ? ''
            : `${orders.length} orders waiting for dispatch.`}
      </p>
      {loadError && (
        <p
          role="alert"
          className="rounded-md border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]"
        >
          Could not refresh the dispatch queue: {loadError}
        </p>
      )}

      {loading ? (
        <p className="text-sm text-[#57534E]">Loading ready orders...</p>
      ) : loadError && orders.length === 0 ? null : orders.length === 0 ? (
        <EmptyState
          icon={Truck}
          title="No orders waiting for dispatch"
          description="Completed kitchen orders will appear here as soon as all dishes are READY."
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {orders.map((order) => (
            <Card key={order.order_id} className="p-5 flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-base text-[#C2410C]">
                    {order.bill_number}
                  </span>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      order.order_channel === 'ONLINE'
                        ? 'bg-[#E0F2FE] text-[#0369A1]'
                        : 'bg-[#F3EEE6] text-[#57534E]'
                    }`}
                  >
                    {order.order_channel === 'DINE_IN'
                      ? `Table ${order.table_no ?? order.table_id}`
                      : 'ONLINE PICKUP / DELIVERY'}
                  </span>
                </div>

                <div className="text-sm text-[#1C1917] font-semibold">
                  {order.items_count} {order.items_count === 1 ? 'dish' : 'dishes'} ready
                </div>

                {order.order_channel === 'ONLINE' && (
                  <div className="p-3 rounded-md bg-[#FAF7F2] border border-[#E7E0D6] text-xs space-y-1">
                    <p className="flex items-center gap-1.5 font-semibold text-[#1C1917]">
                      <User className="w-3.5 h-3.5 text-[#C2410C]" />
                      {order.customer_name || 'Online Customer'}
                    </p>
                    {order.customer_phone && (
                      <p className="flex items-center gap-1.5 font-mono text-[#57534E]">
                        <Phone className="w-3.5 h-3.5 text-[#C2410C]" />
                        {order.customer_phone}
                      </p>
                    )}
                  </div>
                )}

                {order.special_instructions && (
                  <p className="text-xs text-[#57534E]">Note: {order.special_instructions}</p>
                )}

                <p className="text-xs text-[#57534E] font-mono">
                  Ready since {formatOrderTime(order.updated_at)}
                </p>
              </div>

              <Button
                size="lg"
                className="w-full"
                isLoading={busyId === order.order_id}
                onClick={() => handleHandOver(order)}
              >
                <CheckCircle2 className="w-5 h-5 mr-2" />
                Hand Over Order
              </Button>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
