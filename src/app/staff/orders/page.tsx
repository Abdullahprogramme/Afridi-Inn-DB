'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ClipboardList,
  PlusCircle,
  CheckCircle2,
  Eye,
  Receipt,
  RefreshCw,
} from 'lucide-react';
import { CustomerOrder } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { formatOrderTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Tabs } from '@/components/ui/Tabs';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { EmptyState } from '@/components/shared/EmptyState';
import { Skeleton } from '@/components/shared/Skeleton';
import { toast } from 'sonner';

export default function StaffOrdersPage() {
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('ACTIVE');
  const [confirmingId, setConfirmingId] = useState<number | null>(null);

  const loadOrders = useCallback(async () => {
    try {
      const data = await apiClient.getOrders();
      setOrders(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load orders.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  const handleConfirmOnline = async (orderId: number) => {
    setConfirmingId(orderId);
    try {
      const res = await apiClient.confirmOnlineOrder(orderId);
      toast.success(`Order confirmed — routed to ${res.order_status}`);
      await loadOrders();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not confirm order.');
    } finally {
      setConfirmingId(null);
    }
  };

  const activeOrders = orders.filter(
    (o) => !['PLACED', 'COMPLETED', 'CANCELLED'].includes(o.order_status)
  );
  const onlinePlaced = orders.filter((o) => o.order_status === 'PLACED');
  const completedOrders = orders.filter((o) => o.order_status === 'COMPLETED');
  const cancelledOrders = orders.filter((o) => o.order_status === 'CANCELLED');

  const tabs = [
    { id: 'ACTIVE', label: 'Active Kitchen & Floor', badge: activeOrders.length },
    { id: 'PLACED', label: 'Online Queue (PLACED)', badge: onlinePlaced.length },
    { id: 'COMPLETED', label: 'Completed', badge: completedOrders.length },
    { id: 'CANCELLED', label: 'Cancelled', badge: cancelledOrders.length },
  ];

  const displayedOrders =
    activeTab === 'PLACED'
      ? onlinePlaced
      : activeTab === 'COMPLETED'
        ? completedOrders
        : activeTab === 'CANCELLED'
          ? cancelledOrders
          : activeOrders;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Orders Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Monitor active dine-in tables, confirm incoming online orders, and manage bills.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" size="sm" onClick={loadOrders}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Link href="/staff/orders/new">
            <Button size="sm">
              <PlusCircle className="w-4 h-4 mr-1.5" />
              New Dine-In Order
            </Button>
          </Link>
        </div>
      </div>

      {/* Filter Tabs */}
      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {/* Loading Skeleton */}
      {loading ? (
        <div className="space-y-3">
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
          <Skeleton className="h-14 w-full" />
        </div>
      ) : displayedOrders.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No orders in this queue"
          description="Orders matching this status tab will appear here automatically."
          actionLabel="Create Dine-In Order"
          onAction={() => {
            window.location.href = '/staff/orders/new';
          }}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden md:block p-0 overflow-hidden">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Bill Number</TableHead>
                  <TableHead>Channel</TableHead>
                  <TableHead>Table / Customer</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Time</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {displayedOrders.map((order) => (
                  <TableRow key={order.order_id}>
                    <TableCell className="font-mono font-semibold text-xs">
                      <Link
                        href={`/staff/orders/${order.order_id}`}
                        className="text-[#C2410C] hover:underline"
                      >
                        {order.bill_number}
                      </Link>
                    </TableCell>
                    <TableCell>
                      <span
                        className={`px-2 py-0.5 rounded-full text-xs font-semibold ${
                          order.order_channel === 'ONLINE'
                            ? 'bg-[#E0F2FE] text-[#0369A1]'
                            : 'bg-[#F3EEE6] text-[#57534E]'
                        }`}
                      >
                        {order.order_channel}
                      </span>
                    </TableCell>
                    <TableCell className="text-xs text-[#57534E]">
                      {order.order_channel === 'DINE_IN'
                        ? `Table ${order.table_no ?? order.table_id}`
                        : `${order.customer_name || 'Online Guest'} (${order.customer_phone || ''})`}
                    </TableCell>
                    <TableCell>
                      <StatusBadge status={order.order_status} type="order" />
                    </TableCell>
                    <TableCell className="font-mono text-xs text-stone-500">
                      {formatOrderTime(order.created_at)}
                    </TableCell>
                    <TableCell className="text-right font-mono font-bold text-xs">
                      {formatMoney(order.totals?.grand_total ?? 0)}
                    </TableCell>
                    <TableCell className="text-right space-x-2">
                      {order.order_status === 'PLACED' && (
                        <Button
                          size="sm"
                          isLoading={confirmingId === order.order_id}
                          onClick={() => handleConfirmOnline(order.order_id)}
                        >
                          <CheckCircle2 className="w-3.5 h-3.5 mr-1" />
                          Confirm
                        </Button>
                      )}
                      {['READY', 'DISPATCHED', 'BILLED'].includes(order.order_status) && (
                        <Link href={`/staff/billing/${order.order_id}`}>
                          <Button size="sm" variant="secondary">
                            <Receipt className="w-3.5 h-3.5 mr-1" />
                            Billing
                          </Button>
                        </Link>
                      )}
                      <Link href={`/staff/orders/${order.order_id}`}>
                        <Button size="sm" variant="ghost">
                          <Eye className="w-3.5 h-3.5 mr-1" />
                          View
                        </Button>
                      </Link>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          {/* Mobile Stacked Cards */}
          <div className="md:hidden space-y-3">
            {displayedOrders.map((order) => (
              <Card key={order.order_id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <Link
                      href={`/staff/orders/${order.order_id}`}
                      className="font-mono font-bold text-sm text-[#C2410C]"
                    >
                      {order.bill_number}
                    </Link>
                    <p className="text-xs text-[#57534E] mt-0.5">
                      {order.order_channel === 'DINE_IN'
                        ? `Table ${order.table_no ?? order.table_id}`
                        : order.customer_name || 'Online Guest'}
                    </p>
                  </div>
                  <StatusBadge status={order.order_status} type="order" />
                </div>

                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E7E0D6]">
                  <span className="font-mono text-stone-500">
                    {formatOrderTime(order.created_at)}
                  </span>
                  <span className="font-mono font-bold text-sm text-[#1C1917]">
                    {formatMoney(order.totals?.grand_total ?? 0)}
                  </span>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  {order.order_status === 'PLACED' && (
                    <Button
                      size="sm"
                      className="flex-1"
                      isLoading={confirmingId === order.order_id}
                      onClick={() => handleConfirmOnline(order.order_id)}
                    >
                      Confirm Order
                    </Button>
                  )}
                  <Link href={`/staff/orders/${order.order_id}`} className="flex-1">
                    <Button size="sm" variant="secondary" className="w-full">
                      Details
                    </Button>
                  </Link>
                </div>
              </Card>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
