'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { Armchair, PlusCircle, Edit2, RefreshCw } from 'lucide-react';
import { RestaurantTable } from '@/types';
import { apiClient } from '@/lib/api-client';
import { isValidTableNumber } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Dialog } from '@/components/ui/Dialog';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { toast } from 'sonner';

export default function TablesManagementPage() {
  const [tables, setTables] = useState<RestaurantTable[]>([]);
  const [loading, setLoading] = useState(true);

  const [addOpen, setAddOpen] = useState(false);
  const [newTableNo, setNewTableNo] = useState('');
  const [newCapacity, setNewCapacity] = useState('4');

  const [editingTable, setEditingTable] = useState<RestaurantTable | null>(null);
  const [editCapacity, setEditCapacity] = useState('');
  const [saving, setSaving] = useState(false);

  const loadTables = useCallback(async () => {
    try {
      const data = await apiClient.getTables();
      setTables(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load tables.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadTables();
  }, [loadTables]);

  const handleToggleReserve = async (table: RestaurantTable) => {
    if (!['Available', 'Reserved'].includes(table.status)) {
      toast.error('Occupied and Billing tables are managed by the order workflow.');
      return;
    }
    const nextStatus = table.status === 'Available' ? 'Reserved' : 'Available';
    try {
      await apiClient.updateTable({ table_id: table.table_id, status: nextStatus });
      toast.success(`Table ${table.table_no} marked ${nextStatus}`);
      await loadTables();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleAddTable = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(newTableNo);
    const cap = Number(newCapacity);
    if (!isValidTableNumber(num)) {
      toast.error('Table number must be positive and NEVER a multiple of 10 (e.g. 11, not 10).');
      return;
    }
    if (!Number.isInteger(cap) || cap <= 0) {
      toast.error('Capacity must be a positive integer.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.createTable({ table_no: num, capacity: cap });
      toast.success(`Table ${num} created`);
      setNewTableNo('');
      setNewCapacity('4');
      setAddOpen(false);
      await loadTables();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to create table.');
    } finally {
      setSaving(false);
    }
  };

  const handleSaveCapacity = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTable) return;
    const cap = Number(editCapacity);
    if (!Number.isInteger(cap) || cap <= 0) {
      toast.error('Capacity must be positive.');
      return;
    }

    setSaving(true);
    try {
      await apiClient.updateTable({ table_id: editingTable.table_id, capacity: cap });
      toast.success(`Table ${editingTable.table_no} capacity updated`);
      setEditingTable(null);
      await loadTables();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Update failed.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Floor &amp; Table Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            GRO &amp; Owner controls · Multiples of 10 are disallowed by database constraint.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button size="sm" variant="secondary" onClick={loadTables}>
            <RefreshCw className="w-4 h-4 mr-1.5" />
            Refresh
          </Button>
          <Button size="sm" onClick={() => setAddOpen(true)}>
            <PlusCircle className="w-4 h-4 mr-1.5" />
            Add Table
          </Button>
        </div>
      </div>

      {loading ? (
        <p className="text-sm text-[#57534E]">Loading floor tables...</p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {tables.map((t) => {
            const manualToggleAllowed = ['Available', 'Reserved'].includes(t.status);
            return (
              <Card key={t.table_id} className="p-5 flex flex-col justify-between gap-4">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-extrabold text-xl text-[#1C1917] flex items-center gap-2">
                      <Armchair className="w-5 h-5 text-[#C2410C]" />
                      Table {t.table_no}
                    </span>
                    <StatusBadge status={t.status} type="table" />
                  </div>
                  <p className="text-xs text-[#57534E]">
                    Seating Capacity: <strong>{t.capacity} guests</strong>
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-3 border-t border-[#E7E0D6]">
                  <Button
                    size="sm"
                    variant="secondary"
                    className="flex-1 text-xs"
                    disabled={!manualToggleAllowed}
                    onClick={() => handleToggleReserve(t)}
                  >
                    {t.status === 'Reserved' ? 'Mark Available' : 'Reserve'}
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    aria-label={`Edit capacity for table ${t.table_no}`}
                    onClick={() => {
                      setEditingTable(t);
                      setEditCapacity(String(t.capacity));
                    }}
                    title="Edit capacity"
                  >
                    <Edit2 className="w-4 h-4" />
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {/* Add Table Dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={setAddOpen}
        title="Add Floor Table"
        description="Table numbers must be positive and never a multiple of 10 (e.g., 10, 20 are rejected)."
      >
        <form onSubmit={handleAddTable} className="space-y-4">
          <Input
            label="Table Number *"
            type="number"
            min={1}
            required
            value={newTableNo}
            onChange={(e) => setNewTableNo(e.target.value)}
            placeholder="e.g. 17"
          />
          <Input
            label="Seating Capacity *"
            type="number"
            min={1}
            required
            value={newCapacity}
            onChange={(e) => setNewCapacity(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Create Table
            </Button>
          </div>
        </form>
      </Dialog>

      {/* Edit Capacity Dialog */}
      <Dialog
        open={!!editingTable}
        onOpenChange={(o) => !o && setEditingTable(null)}
        title={`Edit Table ${editingTable?.table_no ?? ''}`}
      >
        <form onSubmit={handleSaveCapacity} className="space-y-4">
          <Input
            label="Seating Capacity *"
            type="number"
            min={1}
            required
            value={editCapacity}
            onChange={(e) => setEditCapacity(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setEditingTable(null)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Changes
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
