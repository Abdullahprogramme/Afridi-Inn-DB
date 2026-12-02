'use client';

import React, { use, useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Star, RefreshCw } from 'lucide-react';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { OrderStatusStepper } from '@/components/orders/OrderStatusStepper';
import { PublicTrackingPayload } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { formatOrderTime } from '@/lib/utils';

export default function TrackLivePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = use(params);
  const [payload, setPayload] = useState<PublicTrackingPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const fetchTracking = useCallback(async () => {
    try {
      const data = await apiClient.getPublicTracking(token);
      setPayload(data);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }, [token]);

  useEffect(() => {
    fetchTracking();
    const interval = setInterval(fetchTracking, 10000);
    return () => clearInterval(interval);
  }, [fetchTracking]);

  if (loading) {
    return (
      <div className="max-w-2xl mx-auto px-4 py-20 text-center text-stone-500">
        Loading live order tracking...
      </div>
    );
  }

  if (!payload) {
    return (
      <div className="max-w-xl mx-auto px-4 py-16 text-center space-y-4">
        <h2 className="text-xl font-bold text-stone-800">Order Not Found</h2>
        <p className="text-sm text-stone-500">
          We could not find an active order matching token:{' '}
          <span className="font-mono">{token}</span>
        </p>
        <Link href="/track">
          <Button variant="secondary" size="sm">
            Try another code
          </Button>
        </Link>
      </div>
    );
  }

  const { tracking, items, totals } = payload;
  const isCompleted = tracking.order_status === 'COMPLETED';

  return (
    <div className="max-w-3xl mx-auto px-4 py-10 space-y-6">
      <Card className="p-6 border-[#E7E0D6]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#E7E0D6]">
          <div>
            <span className="text-xs font-semibold text-[#57534E] uppercase tracking-wider">
              Live Order Status
            </span>
            <div className="flex items-center gap-3 mt-1">
              <h1 className="text-xl font-bold font-mono text-[#1C1917]">
                {tracking.bill_number}
              </h1>
              <span className="text-xs px-2.5 py-0.5 rounded-full bg-stone-100 font-semibold text-stone-700">
                {tracking.order_channel}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <StatusBadge status={tracking.order_status} type="order" />
            <button
              onClick={() => {
                setIsRefreshing(true);
                fetchTracking();
              }}
              title="Refresh status"
              className="p-2 rounded-md hover:bg-stone-100 text-stone-500"
            >
              <RefreshCw className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="pt-6 pb-2">
          <OrderStatusStepper
            status={tracking.order_status}
            cancellationReason={tracking.cancellation_reason}
          />
        </div>

        <div className="mt-4 pt-4 border-t border-[#E7E0D6] flex justify-between text-xs text-stone-500">
          <span>Placed: {formatOrderTime(tracking.created_at)}</span>
          <span>Auto-refreshes every 10 seconds</span>
        </div>
      </Card>

      {/* Order Items & Total */}
      <Card className="p-6 border-[#E7E0D6] space-y-4">
        <h2 className="text-base font-bold text-[#1C1917]">Order Summary</h2>
        <div className="divide-y divide-[#E7E0D6]">
          {items.map((item) => (
            <div key={item.order_item_id} className="py-3 flex items-start justify-between gap-4">
              <div>
                <p className="text-sm font-semibold text-[#1C1917]">
                  {item.quantity}x {item.item_name}{' '}
                  <span className="text-xs font-normal text-stone-500">
                    ({item.size_label})
                  </span>
                </p>
                {item.add_ons.map((ao, idx) => (
                  <p key={idx} className="text-xs text-stone-500">
                    + {ao.quantity}x {ao.add_on_name} ({formatMoney(ao.unit_price_at_order)})
                  </p>
                ))}
              </div>
              <span className="font-mono text-sm font-semibold text-[#1C1917]">
                {formatMoney(item.quantity * item.unit_price_at_order)}
              </span>
            </div>
          ))}
        </div>
        <div className="pt-3 border-t border-[#E7E0D6] flex justify-between items-center text-base font-extrabold">
          <span>Grand Total</span>
          <span className="font-mono text-[#C2410C]">{formatMoney(totals.grand_total)}</span>
        </div>
      </Card>

      {isCompleted && (
        <Card className="p-6 bg-[#FFEDD5]/30 border-[#FED7AA] flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-full bg-[#FFEDD5] text-[#C2410C] flex items-center justify-center shrink-0">
              <Star className="w-5 h-5 fill-current" />
            </div>
            <div>
              <h3 className="font-bold text-sm text-[#1C1917]">How was your meal?</h3>
              <p className="text-xs text-[#57534E]">
                Rate your dining experience to help us maintain authentic quality.
              </p>
            </div>
          </div>
          <Link href={`/feedback/${token}`}>
            <Button size="sm">Rate Your Order</Button>
          </Link>
        </Card>
      )}
    </div>
  );
}
