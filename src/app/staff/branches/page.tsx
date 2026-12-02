'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Edit2 } from 'lucide-react';
import { Branch } from '@/types';
import { apiClient } from '@/lib/api-client';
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

export default function BranchesManagementPage() {
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Branch | null>(null);

  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [saving, setSaving] = useState(false);

  const loadBranches = useCallback(async () => {
    try {
      const data = await apiClient.getBranches();
      setBranches(data);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load branches.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadBranches();
  }, [loadBranches]);

  const openNew = () => {
    setEditing(null);
    setCode('');
    setName('');
    setPhone('');
    setAddress('');
    setModalOpen(true);
  };

  const openEdit = (b: Branch) => {
    setEditing(b);
    setCode(b.branch_code);
    setName(b.branch_name);
    setPhone(b.phone);
    setAddress(b.address);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editing) {
        await apiClient.updateBranch({
          branch_id: editing.branch_id,
          branch_name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        });
        toast.success('Branch updated');
      } else {
        await apiClient.createBranch({
          branch_code: code.trim().toUpperCase(),
          branch_name: name.trim(),
          phone: phone.trim(),
          address: address.trim(),
        });
        toast.success('Branch created');
      }
      setModalOpen(false);
      await loadBranches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save branch.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (b: Branch) => {
    try {
      await apiClient.updateBranch({
        branch_id: b.branch_id,
        is_active: !b.is_active,
      });
      await loadBranches();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Branch Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Owner Portal · Manage branch codes, addresses, and phone numbers.
          </p>
        </div>
        <Button size="sm" onClick={openNew}>
          <PlusCircle className="w-4 h-4 mr-1.5" />
          Add Branch
        </Button>
      </div>

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-stone-500">Loading branches...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Code</TableHead>
                <TableHead>Branch Name</TableHead>
                <TableHead>Phone</TableHead>
                <TableHead>Address</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {branches.map((b) => (
                <TableRow key={b.branch_id}>
                  <TableCell className="font-mono font-bold text-[#C2410C]">
                    {b.branch_code}
                  </TableCell>
                  <TableCell className="font-semibold text-sm">{b.branch_name}</TableCell>
                  <TableCell className="font-mono text-xs">{b.phone}</TableCell>
                  <TableCell className="text-xs text-[#57534E]">{b.address}</TableCell>
                  <TableCell>
                    <button
                      type="button"
                      onClick={() => handleToggle(b)}
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                        b.is_active
                          ? 'bg-[#DCFCE7] text-[#15803D]'
                          : 'bg-[#FEE2E2] text-[#B91C1C]'
                      }`}
                    >
                      {b.is_active ? 'Active' : 'Inactive'}
                    </button>
                  </TableCell>
                  <TableCell className="text-right">
                    <Button size="sm" variant="ghost" onClick={() => openEdit(b)}>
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
        title={editing ? `Edit ${editing.branch_code}` : 'Add Branch'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          {!editing && (
            <Input
              label="Branch Code (Uppercase Alphanumeric) *"
              required
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="e.g. KHI3"
            />
          )}
          <Input
            label="Branch Name *"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Afridi Inn - DHA Phase 6"
          />
          <Input
            label="Phone *"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
          />
          <Input
            label="Address *"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
          />
          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Branch
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
