'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Armchair, Minus, Plus, ShoppingBag, Trash2, ArrowLeft, Send } from 'lucide-react';
import { AddOn, FullMenuItem, MenuCategory, RestaurantTable } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { useCart } from '@/hooks/useCart';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { StatusBadge } from '@/components/shared/StatusBadge';
import {
  ItemCustomizationDialog,
  CustomizedCartSelection,
} from '@/components/menu/ItemCustomizationDialog';
import { toast } from 'sonner';

export default function NewDineInOrderPage() {
  const router = useRouter();
  const { items: cartItems, addItem, removeItem, updateQuantity, subtotal, clearCart } = useCart();

  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [menuItems, setMenuItems] = useState<FullMenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [addOns, setAddOns] = useState<AddOn[]>([]);

  const [selectedTableId, setSelectedTableId] = useState<number | null>(null);
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  const [modalItem, setModalItem] = useState<FullMenuItem | null>(null);
  const [instructions, setInstructions] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([
      apiClient.getTables(),
      apiClient.getMenu(),
      apiClient.getCategories(),
      apiClient.getAddOns(),
    ])
      .then(([tbls, menu, cats, aos]) => {
        setTables(tbls);
        setMenuItems(menu);
        setCategories(cats.filter((c) => c.is_active));
        setAddOns(aos.filter((a) => a.is_available));
      })
      .catch(() => toast.error('Failed to load tables or menu.'));
  }, []);

  const handleAddToCart = (selection: CustomizedCartSelection) => {
    addItem(selection);
    toast.success(`Added ${selection.item_name}`);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTableId) {
      toast.error('Please select an Available table first.');
      return;
    }
    if (cartItems.length === 0) {
      toast.error('Add at least one dish to the order.');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.placeDineInOrder({
        table_id: selectedTableId,
        instructions: instructions.trim() || undefined,
        items: cartItems.map((c) => ({
          size_id: c.size_id,
          quantity: c.quantity,
          notes: c.notes,
          add_ons: c.add_ons.map((a) => ({ add_on_id: a.add_on_id, quantity: a.quantity })),
        })),
      });

      clearCart();
      toast.success(`Order ${res.bill_number} sent to ${res.order_status}!`);
      router.push(`/staff/orders/${res.order_id}`);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create dine-in order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedItems = selectedCat
    ? menuItems.filter((i) => i.category_id === selectedCat)
    : menuItems;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <Link
            href="/staff/orders"
            className="inline-flex items-center text-xs font-semibold text-[#C2410C] hover:underline mb-1"
          >
            <ArrowLeft className="w-3.5 h-3.5 mr-1" /> Back to Orders
          </Link>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">New Dine-In Order</h1>
          <p className="text-sm text-[#57534E]">
            1. Select an available table · 2. Pick dishes · 3. Send straight to kitchen.
          </p>
        </div>
      </div>

      {/* Step 1: Table Selector */}
      <Card className="p-5 space-y-3">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="font-bold text-sm text-[#1C1917] flex items-center gap-2">
            <Armchair className="w-4 h-4 text-[#C2410C]" />
            Step 1 — Select Floor Table
          </h2>
          <span className="max-w-full text-xs text-[#78716C] sm:text-right">
            Note: Table numbers are never multiples of 10
          </span>
        </div>

        <div className="grid min-w-0 grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
          {tables.map((t) => {
            const isAvailable = t.status === 'Available';
            const isSelected = selectedTableId === t.table_id;
            return (
              <button
                key={t.table_id}
                type="button"
                disabled={!isAvailable}
                onClick={() => setSelectedTableId(t.table_id)}
                className={`min-w-0 p-3 rounded-lg border text-left transition-all ${
                  isSelected
                    ? 'bg-[#FFEDD5] border-2 border-[#C2410C] shadow-sm'
                    : isAvailable
                      ? 'bg-white border-[#E7E0D6] hover:border-[#C2410C]'
                      : 'bg-[#F3EEE6] border-[#E7E0D6] opacity-65 cursor-not-allowed'
                }`}
              >
                <div className="flex min-w-0 items-center justify-between gap-1 mb-1.5">
                  <span className="min-w-0 font-mono font-bold text-base text-[#1C1917]">
                    T-{t.table_no}
                  </span>
                  <span className="shrink-0 text-[11px] text-[#57534E]">{t.capacity} seats</span>
                </div>
                <StatusBadge status={t.status} type="table" />
              </button>
            );
          })}
        </div>
      </Card>

      {/* Step 2 & 3: Menu Picker + Live Cart */}
      <div className="flex min-w-0 flex-col items-start gap-6 xl:flex-row">
        <div className="w-full min-w-0 flex-1 space-y-4">
          <div className="flex min-w-0 flex-wrap items-center gap-2 border-b border-[#E7E0D6] pb-2">
            <button
              type="button"
              onClick={() => setSelectedCat(null)}
              className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                selectedCat === null
                  ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA]'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E]'
              }`}
            >
              All Categories
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                type="button"
                onClick={() => setSelectedCat(cat.category_id)}
                className={`shrink-0 px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap ${
                  selectedCat === cat.category_id
                    ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA]'
                    : 'bg-white border border-[#E7E0D6] text-[#57534E]'
                }`}
              >
                {cat.category_name}
              </button>
            ))}
          </div>

          <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2">
            {displayedItems.map((item) => (
              <Card
                key={`${item.menu_item_id}-${item.size_id}`}
                className="p-4 flex flex-col justify-between hover:border-[#C2410C] transition-colors"
              >
                <div>
                  <div className="flex min-w-0 items-start justify-between gap-2">
                    <h3 className="min-w-0 break-words text-sm font-bold text-[#1C1917]">
                      {item.item_name}
                    </h3>
                    <span className="shrink-0 font-mono text-sm font-bold text-[#C2410C]">
                      {formatMoney(item.price)}
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E] mt-1">{item.size_label}</p>
                </div>
                <div className="pt-3 mt-3 border-t border-[#E7E0D6] flex justify-end">
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => setModalItem(item)}
                  >
                    Add Dish
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Cart Summary */}
        <div className="w-full shrink-0 xl:sticky xl:top-6 xl:w-96">
          <Card className="p-5 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D6]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#C2410C]" />
                <h2 className="font-bold text-base text-[#1C1917]">Table Ticket</h2>
              </div>
              <span className="font-mono text-xs font-semibold px-2.5 py-0.5 rounded-full bg-[#FFEDD5] text-[#9A3412]">
                {selectedTableId
                  ? `Table ${tables.find((t) => t.table_id === selectedTableId)?.table_no}`
                  : 'No Table'}
              </span>
            </div>

            {cartItems.length === 0 ? (
              <p className="py-8 text-center text-xs text-[#57534E]">
                Tap dishes on the left to build the guest&apos;s order.
              </p>
            ) : (
              <div className="divide-y divide-[#E7E0D6] max-h-64 overflow-y-auto pr-1">
                {cartItems.map((cItem) => (
                  <div key={cItem.id} className="py-2.5 flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#1C1917] truncate">{cItem.item_name}</p>
                      <p className="text-[11px] text-[#57534E]">
                        {cItem.size_label} · {formatMoney(cItem.unit_price)}
                      </p>
                      {cItem.add_ons.map((ao) => (
                        <p key={ao.add_on_id} className="text-[10px] text-[#57534E]">
                          + {ao.add_on_name} ({formatMoney(ao.price)})
                        </p>
                      ))}
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        aria-label={`Decrease ${cItem.item_name} quantity`}
                        onClick={() => updateQuantity(cItem.id, -1)}
                        className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                      >
                        <Minus className="w-3 h-3" />
                      </button>
                      <span className="text-xs font-mono font-bold w-5 text-center">
                        {cItem.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={`Increase ${cItem.item_name} quantity`}
                        onClick={() => updateQuantity(cItem.id, 1)}
                        className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                      >
                        <Plus className="w-3 h-3" />
                      </button>
                      <button
                        type="button"
                        aria-label={`Remove ${cItem.item_name} from order`}
                        onClick={() => removeItem(cItem.id)}
                        className="min-w-9 min-h-9 flex items-center justify-center text-[#57534E] hover:text-red-700 ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <form onSubmit={handleSubmitOrder} className="space-y-3 pt-3 border-t border-[#E7E0D6]">
              <Input
                label="Kitchen Special Instructions"
                placeholder="e.g. Serve starters first, less oil"
                value={instructions}
                onChange={(e) => setInstructions(e.target.value)}
              />

              <div className="flex items-center justify-between text-base font-extrabold pt-1">
                <span>Estimated Total</span>
                <span className="font-mono text-[#C2410C]">{formatMoney(subtotal)}</span>
              </div>

              <Button
                type="submit"
                size="lg"
                className="w-full"
                isLoading={isSubmitting}
                disabled={!selectedTableId || cartItems.length === 0}
              >
                <Send className="w-4 h-4 mr-2" />
                Send to Kitchen
              </Button>
            </form>
          </Card>
        </div>
      </div>

      <ItemCustomizationDialog
        item={modalItem}
        allMenuRows={menuItems}
        addOns={addOns}
        onClose={() => setModalItem(null)}
        onAdd={handleAddToCart}
      />
    </div>
  );
}
