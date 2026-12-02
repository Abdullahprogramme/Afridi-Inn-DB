'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Edit2 } from 'lucide-react';
import { AddOn } from '@/types';
import { apiClient } from '@/lib/api-client';
import { formatMoney } from '@/lib/constants';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/Table';
import { toast } from 'sonner';

export default function AddOnsManagementPage() {
  const [addOns, setAddOns] = useState<AddOn[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<AddOn | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('100');
  const [saving, setSaving] = useState(false);

  const loadAddOns = useCallback(async () => {
    try {
      const data = await apiClient.getAddOns(true);
      setAddOns(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load add-ons.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAddOns();
  }, [loadAddOns]);

  const openNew = () => {
    setEditing(null);
    setName('');
    setPrice('100');
    setModalOpen(true);
  };

  const openEdit = (ao: AddOn) => {
    setEditing(ao);
    setName(ao.add_on_name);
    setPrice(String(ao.price));
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiClient.updateAddOn({
          add_on_id: editing.add_on_id,
          add_on_name: name.trim(),
          price: Number(price),
        });
        toast.success('Add-on updated');
      } else {
        await apiClient.createAddOn({
          add_on_name: name.trim(),
          price: Number(price),
        });
        toast.success('Add-on created');
      }
      setModalOpen(false);
      await loadAddOns();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save add-on.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (ao: AddOn) => {
    try {
      await apiClient.updateAddOn({
        add_on_id: ao.add_on_id,
        is_available: !ao.is_available,
      });
      await loadAddOns();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Add-Ons Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Owner Portal · Manage sides, dips, raita, and extra modifiers.
          </p>
        </div>
        <Button size="sm" onClick={openNew}>
          <PlusCircle className="w-4 h-4 mr-1.5" />
          Add New Add-On
        </Button>
      </div>

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-stone-500">Loading add-ons...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Add-On Name</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Availability</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {addOns.map((ao) => (
                <TableRow key={ao.add_on_id}>
                  <TableCell className="font-bold text-sm">{ao.add_on_name}</TableCell>
                  <TableCell className="font-mono font-semibold text-sm text-[#C2410C]">
                    {formatMoney(ao.price)}
                  </TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => handleToggle(ao)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        ao.is_available
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {ao.is_available ? 'Available' : 'Unavailable'}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(ao)}>
                      <Edit2 className="w-4 h-4 mr-1" />
                      Edit
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? 'Edit Add-On' : 'New Add-On'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <Input
            label="Add-On Name *"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Zeera Raita"
          />
          <Input
            label="Price (PKR) *"
            type="number"
            min={0}
            required
            value={price}
            onChange={(e) => setPrice(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
