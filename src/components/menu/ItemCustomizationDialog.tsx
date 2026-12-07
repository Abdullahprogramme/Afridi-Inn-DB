'use client';

import React, { useEffect, useState } from 'react';
import { AddOn, FullMenuItem } from '@/types';
import { formatMoney } from '@/lib/constants';
import { Dialog } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';

export interface CustomizedCartSelection {
  menu_item_id: number;
  item_name: string;
  size_id: number;
  size_label: string;
  unit_price: number;
  quantity: number;
  notes?: string;
  add_ons: Array<{
    add_on_id: number;
    add_on_name: string;
    price: number;
    quantity: number;
  }>;
}

export function ItemCustomizationDialog({
  item,
  allMenuRows,
  addOns,
  onClose,
  onAdd,
  buttonLabel = 'Add to Cart',
}: {
  item: FullMenuItem | null;
  allMenuRows: FullMenuItem[];
  addOns: AddOn[];
  onClose: () => void;
  onAdd: (selection: CustomizedCartSelection) => void;
  buttonLabel?: string;
}) {
  const [selectedSize, setSelectedSize] = useState<FullMenuItem | null>(item);
  const [selectedAddOns, setSelectedAddOns] = useState<Record<number, number>>({});
  const [quantity, setQuantity] = useState(1);
  const [notes, setNotes] = useState('');

  useEffect(() => {
    setSelectedSize(item);
    setSelectedAddOns({});
    setQuantity(1);
    setNotes('');
  }, [item]);

  if (!item) return null;

  const sizesForDish = allMenuRows.filter(
    (m) => m.menu_item_id === item.menu_item_id && m.is_available
  );

  const toggleAddOn = (id: number) => {
    setSelectedAddOns((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = 1;
      return next;
    });
  };

  const handleConfirm = () => {
    const chosen = selectedSize || item;
    const chosenAddOns = Object.entries(selectedAddOns).map(([idStr, qty]) => {
      const ao = addOns.find((a) => a.add_on_id === Number(idStr));
      return {
        add_on_id: Number(idStr),
        add_on_name: ao?.add_on_name ?? 'Add-on',
        price: ao?.price ?? 0,
        quantity: qty,
      };
    });

    onAdd({
      menu_item_id: chosen.menu_item_id,
      item_name: chosen.item_name,
      size_id: chosen.size_id,
      size_label: chosen.size_label,
      unit_price: chosen.price,
      quantity,
      notes: notes.trim() || undefined,
      add_ons: chosenAddOns,
    });
    onClose();
  };

  return (
    <Dialog
      open={!!item}
      onOpenChange={(open) => !open && onClose()}
      title={item.item_name}
      description={item.item_description || 'Select portion size and optional add-ons.'}
    >
      <div className="space-y-4">
        <div>
          <p className="text-xs font-bold text-[#1C1917] mb-2 uppercase tracking-wider">
            Portion Size
          </p>
          <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
            {sizesForDish.map((sizeRow) => (
              <label
                key={sizeRow.size_id}
                className={`flex items-center justify-between p-3 rounded-lg border cursor-pointer transition-colors ${
                  selectedSize?.size_id === sizeRow.size_id
                    ? 'border-[#C2410C] bg-[#FFEDD5]/40 text-[#1C1917]'
                    : 'border-[#E7E0D6] hover:bg-stone-50'
                }`}
              >
                <div className="flex items-center gap-2">
                  <input
                    type="radio"
                    name="size"
                    checked={selectedSize?.size_id === sizeRow.size_id}
                    onChange={() => setSelectedSize(sizeRow)}
                    className="text-[#C2410C] focus:ring-[#C2410C]"
                  />
                  <span className="text-sm font-semibold">{sizeRow.size_label}</span>
                </div>
                <span className="font-mono font-bold text-sm text-[#C2410C]">
                  {formatMoney(sizeRow.price)}
                </span>
              </label>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#1C1917] uppercase tracking-wider">
            Quantity
          </span>
          <div className="flex items-center gap-2">
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            >
              -
            </Button>
            <span className="font-mono font-bold w-8 text-center">{quantity}</span>
            <Button
              type="button"
              size="sm"
              variant="secondary"
              aria-label="Increase quantity"
              onClick={() => setQuantity((q) => Math.min(50, q + 1))}
            >
              +
            </Button>
          </div>
        </div>

        {addOns.length > 0 && (
          <div>
            <p className="text-xs font-bold text-[#1C1917] mb-2 uppercase tracking-wider">
              Add-Ons & Sides (Optional)
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-40 overflow-y-auto pr-1">
              {addOns.map((addon) => {
                const isChecked = !!selectedAddOns[addon.add_on_id];
                return (
                  <label
                    key={addon.add_on_id}
                    className={`flex items-center justify-between p-2.5 rounded-md border text-xs cursor-pointer ${
                      isChecked
                        ? 'border-[#C2410C] bg-[#FFEDD5]/30 font-semibold'
                        : 'border-[#E7E0D6] hover:bg-stone-50'
                    }`}
                  >
                    <div className="flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={isChecked}
                        onChange={() => toggleAddOn(addon.add_on_id)}
                        className="rounded text-[#C2410C] focus:ring-[#C2410C]"
                      />
                      <span>{addon.add_on_name}</span>
                    </div>
                    <span className="font-mono text-stone-600">+{formatMoney(addon.price)}</span>
                  </label>
                );
              })}
            </div>
          </div>
        )}

        <Input
          label="Item Cooking Notes"
          placeholder="e.g. Less spice, well done"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
        />

        <Button type="button" onClick={handleConfirm} className="w-full">
          {buttonLabel}
        </Button>
      </div>
    </Dialog>
  );
}
