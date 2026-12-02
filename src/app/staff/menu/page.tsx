'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Edit2, BookOpen, AlertCircle } from 'lucide-react';
import { MenuCategory, MenuItem } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { Badge } from '@/components/ui/Badge';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { toast } from 'sonner';

export default function MenuManagementPage() {
  const [categories, setCategories] = useState<MenuCategory[]>([]);
  const [items, setItems] = useState<MenuItem[]>([]);
  const [selectedCatId, setSelectedCatId] = useState<number | null>(null);
  const [loading, setLoading] = useState(true);

  // Category modal
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [catName, setCatName] = useState('');
  const [catDesc, setCatDesc] = useState('');

  // Item modal
  const [itemModalOpen, setItemModalOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<MenuItem | null>(null);
  const [itemName, setItemName] = useState('');
  const [itemDesc, setItemDesc] = useState('');
  const [requiresButcher, setRequiresButcher] = useState(false);
  const [sizeLabel, setSizeLabel] = useState('Regular');
  const [sizePrice, setSizePrice] = useState('1200');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [cats, allItems] = await Promise.all([
        apiClient.getCategories(),
        apiClient.getMenuItems(),
      ]);
      setCategories(cats);
      setItems(allItems);
      if (cats.length > 0 && selectedCatId === null) {
        setSelectedCatId(cats[0].category_id);
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load menu admin data.');
    } finally {
      setLoading(false);
    }
  }, [selectedCatId]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleCreateCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.createCategory({
        category_name: catName.trim(),
        description: catDesc.trim() || null,
      });
      toast.success('Category added');
      setCatName('');
      setCatDesc('');
      setCatModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not create category.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleCategory = async (cat: MenuCategory) => {
    try {
      await apiClient.updateCategory({
        category_id: cat.category_id,
        is_active: !cat.is_active,
      });
      toast.success(`Category ${cat.category_name} ${cat.is_active ? 'deactivated' : 'activated'}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update category.');
    }
  };

  const handleToggleItemAvail = async (item: MenuItem) => {
    try {
      await apiClient.updateMenuItem({
        menu_item_id: item.menu_item_id,
        is_available: !item.is_available,
      });
      toast.success(`${item.item_name} marked ${item.is_available ? 'Unavailable' : 'Available'}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to toggle availability.');
    }
  };

  const openNewItemModal = () => {
    setEditingItem(null);
    setItemName('');
    setItemDesc('');
    setRequiresButcher(false);
    setSizeLabel('Regular');
    setSizePrice('1200');
    setItemModalOpen(true);
  };

  const openEditItemModal = (item: MenuItem) => {
    setEditingItem(item);
    setItemName(item.item_name);
    setItemDesc(item.description || '');
    setRequiresButcher(item.requires_butcher);
    const firstSize = item.sizes?.[0];
    setSizeLabel(firstSize?.size_label || 'Regular');
    setSizePrice(String(firstSize?.price ?? 0));
    setItemModalOpen(true);
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedCatId) return;
    setSaving(true);
    try {
      if (editingItem) {
        await apiClient.updateMenuItem({
          menu_item_id: editingItem.menu_item_id,
          item_name: itemName.trim(),
          description: itemDesc.trim() || null,
          requires_butcher: requiresButcher,
        });
        const firstSize = editingItem.sizes?.[0];
        if (firstSize) {
          await apiClient.updateMenuSize({
            size_id: firstSize.size_id,
            size_label: sizeLabel.trim(),
            price: Number(sizePrice),
          });
        }
        toast.success('Item & price updated (applies to new orders only)');
      } else {
        await apiClient.createMenuItem({
          category_id: selectedCatId,
          item_name: itemName.trim(),
          description: itemDesc.trim() || null,
          requires_butcher: requiresButcher,
          sizes: [{ size_label: sizeLabel.trim(), price: Number(sizePrice) }],
        });
        toast.success('New menu item created');
      }
      setItemModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save menu item.');
    } finally {
      setSaving(false);
    }
  };

  const visibleItems = selectedCatId
    ? items.filter((i) => i.category_id === selectedCatId)
    : items;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Menu Administration
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Owner Portal · Manage categories, items, portion sizes, and prices.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={() => setCatModalOpen(true)}>
            <PlusCircle className="w-4 h-4 mr-1.5" />
            Add Category
          </Button>
          <Button size="sm" onClick={openNewItemModal} disabled={!selectedCatId}>
            <PlusCircle className="w-4 h-4 mr-1.5" />
            Add Menu Item
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-stone-500">Loading menu administration...</p>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 items-start">
          {/* Categories List */}
          <Card className="p-4 space-y-2">
            <h2 className="text-xs font-bold uppercase tracking-wider text-[#57534E] px-2 pb-2 border-b border-[#E7E0D6]">
              Categories
            </h2>
            {categories.map((cat) => (
              <div
                key={cat.category_id}
                onClick={() => setSelectedCatId(cat.category_id)}
                className={`p-2.5 rounded-md cursor-pointer flex items-center justify-between gap-2 transition-colors ${
                  selectedCatId === cat.category_id
                    ? 'bg-[#FFEDD5] text-[#9A3412] font-bold'
                    : 'hover:bg-[#FAF7F2] text-[#1C1917]'
                }`}
              >
                <span className="text-sm truncate">{cat.category_name}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleToggleCategory(cat);
                  }}
                  className={`text-[10px] px-2 py-0.5 rounded-full font-semibold ${
                    cat.is_active
                      ? 'bg-[#DCFCE7] text-[#15803D]'
                      : 'bg-[#FEE2E2] text-[#B91C1C]'
                  }`}
                >
                  {cat.is_active ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </Card>

          {/* Items Table */}
          <Card className="lg:col-span-3 p-0 overflow-hidden">
            <div className="px-5 py-4 border-b border-[#E7E0D6] flex items-center justify-between">
              <h2 className="font-bold text-base text-[#1C1917] flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-[#C2410C]" />
                {categories.find((c) => c.category_id === selectedCatId)?.category_name || 'Items'}
              </h2>
              <span className="text-xs text-[#78716C]">
                {visibleItems.length} item(s)
              </span>
            </div>

            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Dish Name</TableHead>
                  <TableHead>Butcher</TableHead>
                  <TableHead>Sizes &amp; Prices</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visibleItems.map((item) => (
                  <TableRow key={item.menu_item_id}>
                    <TableCell>
                      <p className="font-bold text-sm text-[#1C1917]">{item.item_name}</p>
                      <p className="text-xs text-[#78716C] truncate max-w-xs">
                        {item.description}
                      </p>
                    </TableCell>
                    <TableCell>
                      <Badge variant={item.requires_butcher ? 'warning' : 'default'}>
                        {item.requires_butcher ? 'Meat / Butcher' : 'Direct Chef'}
                      </Badge>
                    </TableCell>
                    <TableCell className="text-xs font-mono">
                      {(item.sizes ?? []).map((s) => (
                        <div key={s.size_id}>
                          {s.size_label}: <strong>{formatMoney(s.price)}</strong>
                        </div>
                      ))}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleToggleItemAvail(item)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          item.is_available
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {item.is_available ? 'Available' : 'Unavailable'}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => openEditItemModal(item)}
                      >
                        <Edit2 className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </div>
      )}

      {/* Add Category Modal */}
      <Dialog
        open={catModalOpen}
        onOpenChange={setCatModalOpen}
        title="Add Menu Category"
      >
        <form onSubmit={handleCreateCategory} className="space-y-4">
          <Input
            label="Category Name *"
            required
            value={catName}
            onChange={(e) => setCatName(e.target.value)}
            placeholder="e.g. Fish & Seafood"
          />
          <Input
            label="Description"
            value={catDesc}
            onChange={(e) => setCatDesc(e.target.value)}
            placeholder="Optional description"
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setCatModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Category
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Add / Edit Item Modal */}
      <Dialog
        open={itemModalOpen}
        onOpenChange={setItemModalOpen}
        title={editingItem ? `Edit ${editingItem.item_name}` : 'Add Menu Item'}
      >
        <form onSubmit={handleSaveItem} className="space-y-4">
          {editingItem && (
            <div className="p-3 rounded-md bg-[#E0F2FE] text-[#0369A1] text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>
                Price edits apply to <strong>new orders only</strong>. Past order totals remain
                locked by unit_price_at_order snapshots.
              </span>
            </div>
          )}
          <Input
            label="Item Name *"
            required
            value={itemName}
            onChange={(e) => setItemName(e.target.value)}
          />
          <Input
            label="Description"
            value={itemDesc}
            onChange={(e) => setItemDesc(e.target.value)}
          />
          <label className="flex items-center gap-2 text-sm font-medium text-[#1C1917] cursor-pointer">
            <input
              type="checkbox"
              checked={requiresButcher}
              onChange={(e) => setRequiresButcher(e.target.checked)}
              className="rounded text-[#C2410C] focus:ring-[#C2410C]"
            />
            Requires Butcher Preparation (Fresh Meat)
          </label>
          <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[#E7E0D6]">
            <Input
              label="Primary Size Label *"
              required
              value={sizeLabel}
              onChange={(e) => setSizeLabel(e.target.value)}
            />
            <Input
              label="Price (PKR) *"
              type="number"
              min={0}
              required
              value={sizePrice}
              onChange={(e) => setSizePrice(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setItemModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              {editingItem ? 'Save Changes' : 'Create Dish'}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
