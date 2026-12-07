'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Plus, Minus, Trash2, ShoppingBag } from 'lucide-react';
import { FullMenuItem, AddOn, MenuCategory } from '@/types';
import { formatMoney } from '@/lib/constants';
import { isValidPakistaniPhone } from '@/lib/utils';
import { apiClient } from '@/lib/api-client';
import { useCart } from '@/hooks/useCart';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { SimulatedPaymentBadge } from '@/components/shared/SimulatedPaymentBadge';
import {
  ItemCustomizationDialog,
  CustomizedCartSelection,
} from '@/components/menu/ItemCustomizationDialog';
import { toast } from 'sonner';

export default function OnlineOrderPage() {
  const router = useRouter();
  const { items: cartItems, addItem, removeItem, updateQuantity, subtotal, clearCart } = useCart();

  const [menuItems, setMenuItems] = useState<FullMenuItem[]>([]);
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [selectedCat, setSelectedCat] = useState<number | null>(null);
  const [modalItem, setModalItem] = useState<FullMenuItem | null>(null);

  const [customerName, setCustomerName] = useState('');
  const [customerPhone, setCustomerPhone] = useState('');
  const [specialInstructions, setSpecialInstructions] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Cash' | 'Online'>('Online');
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    Promise.all([apiClient.getMenu(), apiClient.getCategories(), apiClient.getAddOns()])
      .then(([menu, cats, aos]) => {
        setMenuItems(menu);
        setCategories(cats.filter((c) => c.is_active));
        setAddOns(aos.filter((a) => a.is_available));
      })
      .catch(() => toast.error('Could not load menu items.'));
  }, []);

  const handleAddToCart = (selection: CustomizedCartSelection) => {
    addItem(selection);
    toast.success(`Added ${selection.item_name} to cart`);
  };

  const handleCheckout = async (e: React.FormEvent) => {
    e.preventDefault();

    if (cartItems.length === 0) {
      toast.error('Your cart is empty. Add items first.');
      return;
    }
    if (customerName.trim().length < 2) {
      toast.error('Name must be at least 2 characters.');
      return;
    }
    if (!isValidPakistaniPhone(customerPhone)) {
      toast.error('Please enter a valid Pakistani mobile number (e.g. 03001234567).');
      return;
    }

    setIsSubmitting(true);
    try {
      const res = await apiClient.placeOnlineOrder({
        branch_code: 'KHI1',
        customer_name: customerName.trim(),
        customer_phone: customerPhone.trim(),
        payment_method: paymentMethod,
        instructions: specialInstructions.trim() || undefined,
        items: cartItems.map((ci) => ({
          size_id: ci.size_id,
          quantity: ci.quantity,
          notes: ci.notes,
          add_ons: ci.add_ons.map((a) => ({ add_on_id: a.add_on_id, quantity: a.quantity })),
        })),
      });

      clearCart();
      router.push(
        `/order/confirmed?bill=${encodeURIComponent(res.bill_number)}&token=${encodeURIComponent(
          res.tracking_token || ''
        )}&total=${res.grand_total || subtotal}`
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to submit order.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const displayedItems = selectedCat
    ? menuItems.filter((i) => i.category_id === selectedCat)
    : menuItems;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
      <div className="flex flex-col xl:flex-row gap-8 items-start">
        <div className="flex-1 w-full space-y-6">
          <div>
            <h1 className="text-3xl font-extrabold text-[#1C1917]">Place Online Order</h1>
            <p className="text-sm text-[#57534E] mt-1">
              Select dishes, portion sizes, and add-on sides.
            </p>
          </div>

          <div className="flex items-center gap-2 overflow-x-auto pb-2 border-b border-[#E7E0D6]">
            <button
              onClick={() => setSelectedCat(null)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                selectedCat === null
                  ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA]'
                  : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:border-[#C2410C]'
              }`}
            >
              All Items
            </button>
            {categories.map((cat) => (
              <button
                key={cat.category_id}
                onClick={() => setSelectedCat(cat.category_id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-bold whitespace-nowrap transition-colors ${
                  selectedCat === cat.category_id
                    ? 'bg-[#FFEDD5] text-[#9A3412] border border-[#FED7AA]'
                    : 'bg-white border border-[#E7E0D6] text-[#57534E] hover:border-[#C2410C]'
                }`}
              >
                {cat.category_name}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {displayedItems.map((item) => (
              <Card
                key={`${item.menu_item_id}-${item.size_id}`}
                className="p-4 flex flex-col justify-between hover:border-[#C2410C] transition-colors"
              >
                <div className="space-y-1">
                  <div className="flex items-start justify-between gap-2">
                    <h3 className="font-bold text-sm text-[#1C1917]">{item.item_name}</h3>
                    <span className="font-mono font-bold text-[#C2410C] text-sm shrink-0">
                      {formatMoney(item.price)}
                    </span>
                  </div>
                  <p className="text-xs text-[#57534E] line-clamp-2">{item.item_description}</p>
                  <p className="text-[11px] font-medium text-[#57534E] pt-1">
                    Size: {item.size_label}
                  </p>
                </div>

                <div className="pt-3 mt-3 border-t border-[#E7E0D6] flex justify-end">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="h-8 text-xs"
                    onClick={() => setModalItem(item)}
                  >
                    Choose &amp; Customize
                  </Button>
                </div>
              </Card>
            ))}
          </div>
        </div>

        {/* Right Column: Order Cart */}
        <div className="w-full xl:w-96 shrink-0 xl:sticky xl:top-20">
          <Card className="p-5 shadow-sm space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#E7E0D6]">
              <div className="flex items-center gap-2">
                <ShoppingBag className="w-5 h-5 text-[#C2410C]" />
                <h2 className="font-bold text-base text-[#1C1917]">Your Cart</h2>
              </div>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-[#F3EEE6] text-[#57534E]">
                {cartItems.length} {cartItems.length === 1 ? 'item' : 'items'}
              </span>
            </div>

            {cartItems.length === 0 ? (
              <div className="py-8 text-center text-[#57534E] text-sm">
                Your cart is empty. Click on any dish to add it.
              </div>
            ) : (
              <div className="divide-y divide-[#E7E0D6] max-h-64 overflow-y-auto pr-1">
                {cartItems.map((cItem) => (
                  <div key={cItem.id} className="py-3 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-[#1C1917] truncate">
                          {cItem.item_name}
                        </p>
                        <p className="text-[11px] text-[#57534E]">
                          {cItem.size_label} · {formatMoney(cItem.unit_price)}
                        </p>
                        {cItem.add_ons.map((ao) => (
                          <p key={ao.add_on_id} className="text-[10px] text-[#57534E]">
                            + {ao.add_on_name} ({formatMoney(ao.price)})
                          </p>
                        ))}
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          aria-label={`Decrease ${cItem.item_name} quantity`}
                          onClick={() => updateQuantity(cItem.id, -1)}
                          className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center text-stone-600 hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-xs font-bold w-4 text-center font-mono">
                          {cItem.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${cItem.item_name} quantity`}
                          onClick={() => updateQuantity(cItem.id, 1)}
                          className="min-w-9 min-h-9 rounded bg-stone-100 flex items-center justify-center text-stone-600 hover:bg-stone-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          aria-label={`Remove ${cItem.item_name} from cart`}
                          onClick={() => removeItem(cItem.id)}
                          className="min-w-9 min-h-9 flex items-center justify-center text-[#57534E] hover:text-red-700 ml-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#C2410C]"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="pt-3 border-t border-[#E7E0D6] flex items-center justify-between text-base font-extrabold text-[#1C1917]">
              <span>Order Total:</span>
              <span className="font-mono text-[#C2410C] text-lg">{formatMoney(subtotal)}</span>
            </div>

            <form onSubmit={handleCheckout} className="space-y-3 pt-2">
              <Input
                label="Your Full Name *"
                id="customer-name"
                placeholder="e.g. Abdullah Tariq"
                required
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />

              <Input
                label="Phone Number (WhatsApp) *"
                id="customer-phone"
                placeholder="e.g. 03001234567"
                required
                value={customerPhone}
                onChange={(e) => setCustomerPhone(e.target.value)}
              />

              <Input
                label="Special Cooking Notes"
                placeholder="e.g. Less spice, extra lemons"
                value={specialInstructions}
                onChange={(e) => setSpecialInstructions(e.target.value)}
              />

              <fieldset>
                <legend className="block text-xs font-semibold text-[#1C1917] mb-1">
                  Payment Method
                </legend>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'Online'}
                    onClick={() => setPaymentMethod('Online')}
                    className={`py-2 px-3 text-xs font-semibold rounded-md border text-center transition-colors ${
                      paymentMethod === 'Online'
                        ? 'bg-[#FFEDD5] border-[#C2410C] text-[#C2410C]'
                        : 'bg-white border-[#E7E0D6] text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    Online Payment
                  </button>
                  <button
                    type="button"
                    aria-pressed={paymentMethod === 'Cash'}
                    onClick={() => setPaymentMethod('Cash')}
                    className={`py-2 px-3 text-xs font-semibold rounded-md border text-center transition-colors ${
                      paymentMethod === 'Cash'
                        ? 'bg-[#FFEDD5] border-[#C2410C] text-[#C2410C]'
                        : 'bg-white border-[#E7E0D6] text-stone-600 hover:bg-stone-50'
                    }`}
                  >
                    Cash on Delivery
                  </button>
                </div>
              </fieldset>

              <div className="pt-1">
                <SimulatedPaymentBadge />
              </div>

              <Button
                type="submit"
                className="w-full mt-2"
                size="lg"
                isLoading={isSubmitting}
                disabled={cartItems.length === 0}
              >
                Place Order ({formatMoney(subtotal)})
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
