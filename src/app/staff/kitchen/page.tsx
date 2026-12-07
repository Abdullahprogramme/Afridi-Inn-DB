'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { ChefHat, Flame, CheckCircle2, Clock, RefreshCw, Moon, Sun } from 'lucide-react';
import { KitchenQueueItem } from '@/types';
import { apiClient } from '@/lib/api-client';
import { usePolling } from '@/hooks/usePolling';
import { Button } from '@/components/ui/Button';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { toast } from 'sonner';

export default function KitchenQueuePage() {
  const [items, setItems] = useState<KitchenQueueItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [darkMode, setDarkMode] = useState(true);
  const [busyLineId, setBusyLineId] = useState<number | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);

  const fetchQueue = useCallback(async () => {
    try {
      const data = await apiClient.getKitchenQueue();
      setItems(data);
      setLoadError(null);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load kitchen queue.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchQueue();
  }, [fetchQueue]);

  usePolling(fetchQueue, 5000, true);

  const handleAdvance = async (line: KitchenQueueItem, nextStatus: 'COOKING' | 'READY') => {
    setBusyLineId(line.order_item_id);
    try {
      const res = await apiClient.advanceOrderLine(line.order_id, line.order_item_id, nextStatus);
      toast.success(
        nextStatus === 'COOKING'
          ? `Cooking started: ${line.item_name}`
          : `${line.item_name} ready! Order status: ${res.order_status}`
      );
      await fetchQueue();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update line.');
    } finally {
      setBusyLineId(null);
    }
  };

  return (
    <div
      className={`rounded-xl p-5 sm:p-6 min-h-[80vh] transition-colors ${
        darkMode ? 'bg-[#1C1917] text-[#FAF7F2]' : 'bg-white text-[#1C1917] border border-[#E7E0D6]'
      }`}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-stone-700/40">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold flex items-center gap-2.5">
            <ChefHat className="w-7 h-7 text-[#C2410C]" />
            Kitchen &amp; Grill Queue
          </h1>
          <p className={`text-sm mt-1 ${darkMode ? 'text-stone-400' : 'text-[#57534E]'}`}>
            Non-meat dishes and butcher-ready meat lines · Auto-polls every 5 seconds
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setDarkMode((d) => !d)}>
            {darkMode ? <Sun className="w-4 h-4 mr-1.5" /> : <Moon className="w-4 h-4 mr-1.5" />}
            {darkMode ? 'Light Mode' : 'Kitchen Dark'}
          </Button>
          <Button size="sm" variant="secondary" onClick={fetchQueue}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
        </div>
      </div>

      <p className="sr-only" role="status" aria-live="polite" aria-atomic="true">
        {loading
          ? 'Loading kitchen queue.'
          : loadError
            ? ''
            : `${items.length} lines waiting in the kitchen queue.`}
      </p>
      {loadError && (
        <p
          role="alert"
          className="mt-4 rounded-md border border-[#FECACA] bg-[#FEE2E2] p-3 text-sm text-[#991B1B]"
        >
          Could not refresh the kitchen queue: {loadError}
        </p>
      )}

      <div className="mt-6">
        {loading ? (
          <p className="text-sm text-[#57534E]">Loading kitchen queue...</p>
        ) : loadError && items.length === 0 ? null : items.length === 0 ? (
          <EmptyState
            icon={ChefHat}
            title="Kitchen queue is clear"
            description="No dishes are currently awaiting preparation."
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-3 gap-4">
            {items.map((line) => {
              const isLate = line.waiting_minutes > 15;
              const isCooking = line.line_status === 'COOKING';
              return (
                <div
                  key={line.order_item_id}
                  className={`rounded-lg p-5 border flex flex-col justify-between gap-4 ${
                    darkMode
                      ? 'bg-[#292524] border-stone-700 text-[#FAF7F2]'
                      : 'bg-white border-[#E7E0D6] text-[#1C1917]'
                  }`}
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-sm text-[#C2410C]">
                        {line.bill_number}
                      </span>
                      <div className="flex items-center gap-2">
                        <StatusBadge status={line.line_status} type="line" />
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold ${
                            isLate
                              ? 'bg-[#FEF9C3] text-[#A16207]'
                              : darkMode
                                ? 'bg-stone-700 text-stone-200'
                                : 'bg-[#F3EEE6] text-[#57534E]'
                          }`}
                        >
                          <Clock className="w-3.5 h-3.5" />
                          {line.waiting_minutes}m
                        </span>
                      </div>
                    </div>

                    <div
                      className={`text-xs font-semibold uppercase tracking-wider ${
                        darkMode ? 'text-stone-300' : 'text-[#57534E]'
                      }`}
                    >
                      {line.order_channel === 'DINE_IN'
                        ? `Dine-In · Table ${line.table_no ?? line.table_id}`
                        : 'ONLINE ORDER'}
                    </div>

                    <div className="pt-2 border-t border-stone-700/40">
                      <p className="text-xl font-extrabold">
                        {line.quantity}x {line.item_name}
                      </p>
                      <p
                        className={`text-sm mt-0.5 ${darkMode ? 'text-stone-300' : 'text-[#57534E]'}`}
                      >
                        Portion: {line.size_label}
                      </p>
                      {line.item_notes && (
                        <p
                          className={`mt-2 p-2.5 rounded border text-xs ${
                            darkMode
                              ? 'bg-amber-950/60 border-amber-700 text-amber-100'
                              : 'bg-amber-50 border-amber-200 text-amber-900'
                          }`}
                        >
                          Note: {line.item_notes}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {!isCooking ? (
                      <Button
                        size="lg"
                        variant="secondary"
                        className="w-full"
                        isLoading={busyLineId === line.order_item_id}
                        onClick={() => handleAdvance(line, 'COOKING')}
                      >
                        <Flame className="w-5 h-5 mr-2 text-[#C2410C]" />
                        Start Cooking
                      </Button>
                    ) : (
                      <Button
                        size="lg"
                        className="w-full"
                        isLoading={busyLineId === line.order_item_id}
                        onClick={() => handleAdvance(line, 'READY')}
                      >
                        <CheckCircle2 className="w-5 h-5 mr-2" />
                        Mark Ready
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
