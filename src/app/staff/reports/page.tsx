'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import {
  BarChart3,
  Download,
  TrendingUp,
  ShoppingBag,
  XCircle,
  Star,
  Calculator,
} from 'lucide-react';
import {
  CustomerOrder,
  FeedbackListResponse,
  MenuCategory,
  OrderChannel,
  SalesReportItem,
} from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { formatOrderTime } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Tabs } from '@/components/ui/Tabs';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { SimulatedPaymentBadge } from '@/components/shared/SimulatedPaymentBadge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { toast } from 'sonner';

const RevenueChart = dynamic(
  () => import('@/components/reports/RevenueChart').then((mod) => mod.RevenueChart),
  {
    ssr: false,
    loading: () => (
      <div className="h-80 flex items-center justify-center text-sm text-stone-400">
        Loading revenue chart...
      </div>
    ),
  }
);

export default function ReportsPage() {
  const [salesRows, setSalesRows] = useState<SalesReportItem[]>([]);
  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [feedbackData, setFeedbackData] = useState<FeedbackListResponse>({
    summary: { average_rating: 0, total_reviews: 0 },
    feedback: [],
  });
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [loading, setLoading] = useState(true);

  const [activeTab, setActiveTab] = useState('ITEMS');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [channel, setChannel] = useState<'' | OrderChannel>('');
  const [category, setCategory] = useState('');

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [sales, allOrders, fb, cats] = await Promise.all([
        apiClient.getSalesReport({
          from: fromDate || undefined,
          to: toDate || undefined,
          channel: channel || undefined,
          category: category || undefined,
        }),
        apiClient.getOrders({ channel: channel || undefined }),
        apiClient.getFeedbackList(),
        apiClient.getCategories(),
      ]);
      setSalesRows(sales);
      setOrders(allOrders);
      setFeedbackData(fb);
      setCategories(cats);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load sales report.');
    } finally {
      setLoading(false);
    }
  }, [fromDate, toDate, channel, category]);

  useEffect(() => {
    loadReports();
  }, [loadReports]);

  const totalRevenue = useMemo(
    () => salesRows.reduce((s, r) => s + r.total_revenue, 0),
    [salesRows]
  );

  const completedOrders = useMemo(
    () => orders.filter((o) => o.order_status === 'COMPLETED'),
    [orders]
  );
  const cancelledOrders = useMemo(
    () => orders.filter((o) => o.order_status === 'CANCELLED'),
    [orders]
  );
  const avgOrderValue =
    completedOrders.length > 0 ? totalRevenue / completedOrders.length : 0;

  const dailySeries = useMemo(() => {
    const map = new Map<string, { date: string; revenue: number; itemsSold: number }>();
    for (const r of salesRows) {
      const cur = map.get(r.order_date) ?? { date: r.order_date, revenue: 0, itemsSold: 0 };
      cur.revenue += r.total_revenue;
      cur.itemsSold += r.quantity_sold;
      map.set(r.order_date, cur);
    }
    return Array.from(map.values()).sort((a, b) => a.date.localeCompare(b.date));
  }, [salesRows]);

  const handleExportCsv = () => {
    const header = [
      'Date',
      'Branch',
      'Channel',
      'Category',
      'Item',
      'Size',
      'Qty Sold',
      'Item Revenue',
      'Add-ons Revenue',
      'Total Revenue',
    ];
    const csvRows = [
      header.join(','),
      ...salesRows.map((r) =>
        [
          r.order_date,
          r.branch_code,
          r.order_channel,
          `"${r.category_name}"`,
          `"${r.item_name}"`,
          `"${r.size_label}"`,
          r.quantity_sold,
          r.item_revenue,
          r.add_ons_revenue,
          r.total_revenue,
        ].join(',')
      ),
    ];
    const blob = new Blob([csvRows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `afridi-inn-sales-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Sales CSV exported');
  };

  const tabs = [
    { id: 'ITEMS', label: 'Sales by Item', badge: salesRows.length },
    { id: 'CHART', label: 'Daily Revenue' },
    { id: 'ORDERS', label: 'Orders', badge: orders.length },
    { id: 'FEEDBACK', label: 'Customer Feedback', badge: feedbackData.summary.total_reviews },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
              Sales Report &amp; Feedback
            </h1>
            <SimulatedPaymentBadge />
          </div>
          <p className="text-sm text-[#57534E] mt-1">
            Aggregated COMPLETED sales from <span className="font-mono">v_sales_report</span> and
            customer ratings.
          </p>
        </div>

        <Button size="sm" variant="secondary" onClick={handleExportCsv}>
          <Download className="w-4 h-4 mr-1.5" />
          Export CSV
        </Button>
      </div>

      {/* Filters */}
      <Card className="p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
        <Input
          label="From Date"
          type="date"
          value={fromDate}
          onChange={(e) => setFromDate(e.target.value)}
        />
        <Input
          label="To Date"
          type="date"
          value={toDate}
          onChange={(e) => setToDate(e.target.value)}
        />
        <Select
          label="Channel"
          value={channel}
          onChange={(e) => setChannel(e.target.value as '' | OrderChannel)}
        >
          <option value="">All Channels</option>
          <option value="DINE_IN">Dine-In</option>
          <option value="ONLINE">Online</option>
        </Select>
        <Select
          label="Menu Category"
          value={category}
          onChange={(e) => setCategory(e.target.value)}
        >
          <option value="">All Categories</option>
          {categories.map((c) => (
            <option key={c.category_id} value={c.category_name}>
              {c.category_name}
            </option>
          ))}
        </Select>
      </Card>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#57534E] uppercase">Completed Orders</p>
            <p className="text-2xl font-bold font-mono text-[#1C1917] mt-1">
              {completedOrders.length}
            </p>
          </div>
          <ShoppingBag className="w-5 h-5 text-[#C2410C]" />
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#57534E] uppercase">
              Revenue (Simulated)
            </p>
            <p className="text-2xl font-bold font-mono text-[#15803D] mt-1">
              {formatMoney(totalRevenue)}
            </p>
          </div>
          <TrendingUp className="w-5 h-5 text-[#15803D]" />
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#57534E] uppercase">Avg Order Value</p>
            <p className="text-2xl font-bold font-mono text-[#0369A1] mt-1">
              {formatMoney(avgOrderValue)}
            </p>
          </div>
          <Calculator className="w-5 h-5 text-[#0369A1]" />
        </Card>

        <Card className="p-5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-[#57534E] uppercase">Cancelled Orders</p>
            <p className="text-2xl font-bold font-mono text-[#B91C1C] mt-1">
              {cancelledOrders.length}
            </p>
          </div>
          <XCircle className="w-5 h-5 text-[#B91C1C]" />
        </Card>
      </div>

      <Tabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {loading ? (
        <p className="text-sm text-stone-500">Loading analytics...</p>
      ) : activeTab === 'ITEMS' ? (
        <Card className="p-0 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Date</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Dish &amp; Size</TableHead>
                <TableHead className="text-right">Qty Sold</TableHead>
                <TableHead className="text-right">Total Revenue</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {salesRows.map((row, idx) => (
                <TableRow key={idx}>
                  <TableCell className="font-mono text-xs">{row.order_date}</TableCell>
                  <TableCell className="font-mono text-xs">{row.branch_code}</TableCell>
                  <TableCell className="text-xs">{row.order_channel}</TableCell>
                  <TableCell>
                    <p className="font-semibold text-sm">{row.item_name}</p>
                    <p className="text-xs text-[#78716C]">
                      {row.category_name} · {row.size_label}
                    </p>
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold">
                    {row.quantity_sold}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold text-[#C2410C]">
                    {formatMoney(row.total_revenue)}
                  </TableCell>
                </TableRow>
              ))}
              {salesRows.length === 0 && (
                <TableRow>
                  <TableCell colSpan={6} className="text-center text-xs text-stone-400 py-8">
                    No completed sales match the current filters.
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </Card>
      ) : activeTab === 'CHART' ? (
        <Card className="p-6 space-y-4">
          <h2 className="font-bold text-base text-[#1C1917] flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#C2410C]" />
            Daily Revenue Breakdown (PKR)
          </h2>
          <RevenueChart data={dailySeries} />
        </Card>
      ) : activeTab === 'ORDERS' ? (
        <Card className="p-0 overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Bill Number</TableHead>
                <TableHead>Channel</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Time</TableHead>
                <TableHead className="text-right">Total</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((ord) => (
                <TableRow key={ord.order_id}>
                  <TableCell className="font-mono text-xs font-semibold">
                    <Link
                      href={`/staff/orders/${ord.order_id}`}
                      className="text-[#C2410C] hover:underline"
                    >
                      {ord.bill_number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-xs">{ord.order_channel}</TableCell>
                  <TableCell>
                    <StatusBadge status={ord.order_status} type="order" />
                  </TableCell>
                  <TableCell className="font-mono text-xs text-stone-500">
                    {formatOrderTime(ord.created_at)}
                  </TableCell>
                  <TableCell className="text-right font-mono font-bold">
                    {formatMoney(ord.totals?.grand_total ?? 0)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      ) : (
        <div className="space-y-4">
          <Card className="p-5 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-12 h-12 rounded-full bg-[#FEF9C3] text-[#A16207] flex items-center justify-center">
                <Star className="w-6 h-6 fill-current" />
              </div>
              <div>
                <p className="text-xs uppercase font-bold text-[#57534E]">Average Rating</p>
                <p className="text-2xl font-extrabold font-mono text-[#1C1917]">
                  {feedbackData.summary.average_rating.toFixed(1)} / 5.0
                </p>
              </div>
            </div>
            <span className="text-sm font-semibold text-[#57534E]">
              {feedbackData.summary.total_reviews} total review(s)
            </span>
          </Card>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {feedbackData.feedback.map((fb) => (
              <Card key={fb.feedback_id} className="p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-mono text-xs font-bold text-[#C2410C]">
                    {fb.bill_number || `Order #${fb.order_id ?? '—'}`}
                  </span>
                  <div className="flex items-center gap-1 text-[#A16207] font-bold text-xs">
                    <Star className="w-4 h-4 fill-current" />
                    {fb.rating} / 5
                  </div>
                </div>
                <p className="text-sm text-[#1C1917]">
                  {fb.comments || <em className="text-stone-400">No comment left</em>}
                </p>
                <p className="text-xs text-stone-400">
                  {fb.customer_name || 'Guest'} · {formatOrderTime(fb.submitted_at)}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
