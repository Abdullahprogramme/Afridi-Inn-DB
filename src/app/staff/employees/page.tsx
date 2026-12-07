'use client';

import React, { useCallback, useEffect, useState } from 'react';
import { PlusCircle, Edit2 } from 'lucide-react';
import { Branch, Employee, EmployeeRole, StaffLevel } from '@/types';
import { apiClient } from '@/lib/api-client';
import { ROLE_MAP } from '@/lib/constants';
import { isValidCNIC } from '@/lib/utils';
import { Card } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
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

const ALL_ROLES = Object.keys(ROLE_MAP) as EmployeeRole[];

export default function EmployeesManagementPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [branches, setBranches] = useState<Branch[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Employee | null>(null);
  const [fullName, setFullName] = useState('');
  const [nic, setNic] = useState('');
  const [role, setRole] = useState<EmployeeRole>('WAITER');
  const [staffLevel, setStaffLevel] = useState<StaffLevel>('Junior');
  const [branchId, setBranchId] = useState<string>('1');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  const loadData = useCallback(async () => {
    try {
      const [emps, brs] = await Promise.all([apiClient.getEmployees(), apiClient.getBranches()]);
      setEmployees(emps);
      setBranches(brs);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to load staff roster.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const openNew = () => {
    setEditing(null);
    setFullName('');
    setNic('');
    setRole('WAITER');
    setStaffLevel('Junior');
    setBranchId('1');
    setUsername('');
    setPassword('');
    setModalOpen(true);
  };

  const openEdit = (emp: Employee) => {
    setEditing(emp);
    setFullName(emp.full_name);
    setNic(emp.nic);
    setRole(emp.role);
    setStaffLevel(emp.staff_level);
    setBranchId(emp.branch_id === null ? '' : String(emp.branch_id));
    setUsername(emp.username);
    setPassword('');
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedNic = nic.replace(/[\s-]/g, '');
    if (!editing && !isValidCNIC(cleanedNic)) {
      toast.error('NIC must be exactly 13 digits.');
      return;
    }

    setSaving(true);
    try {
      const resolvedBranchId = branchId === '' ? null : Number(branchId);
      if (editing) {
        await apiClient.updateEmployee({
          employee_id: editing.employee_id,
          full_name: fullName.trim(),
          role,
          staff_level: staffLevel,
          branch_id: resolvedBranchId,
          ...(password.trim() ? { password: password.trim() } : {}),
        });
        toast.success('Employee updated');
      } else {
        await apiClient.createEmployee({
          full_name: fullName.trim(),
          nic: cleanedNic,
          role,
          staff_level: staffLevel,
          branch_id: resolvedBranchId,
          username: username.trim(),
          password,
        });
        toast.success('Employee created');
      }
      setModalOpen(false);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Failed to save employee.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (emp: Employee) => {
    try {
      await apiClient.updateEmployee({
        employee_id: emp.employee_id,
        is_active: !emp.is_active,
      });
      toast.success(`${emp.full_name} ${emp.is_active ? 'deactivated' : 'activated'}`);
      await loadData();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not update status.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#1C1917]">
            Employee Management
          </h1>
          <p className="text-sm text-[#57534E] mt-1">
            Owner Portal · Staff accounts are deactivated instead of deleted to preserve order
            history.
          </p>
        </div>
        <Button size="sm" onClick={openNew}>
          <PlusCircle className="w-4 h-4 mr-1.5" />
          Add Staff Member
        </Button>
      </div>

      <Card className="p-0 overflow-hidden">
        {loading ? (
          <p className="p-6 text-sm text-[#57534E]">Loading employees...</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>Username</TableHead>
                <TableHead>Role</TableHead>
                <TableHead>Level</TableHead>
                <TableHead>Branch</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {employees.map((emp) => {
                const br = branches.find((b) => b.branch_id === emp.branch_id);
                return (
                  <TableRow key={emp.employee_id}>
                    <TableCell>
                      <p className="font-bold text-sm">{emp.full_name}</p>
                      <p className="text-xs font-mono text-[#57534E]">{emp.nic}</p>
                    </TableCell>
                    <TableCell className="font-mono text-xs">{emp.username}</TableCell>
                    <TableCell>
                      <Badge variant="info">{ROLE_MAP[emp.role]?.title || emp.role}</Badge>
                    </TableCell>
                    <TableCell className="text-xs">{emp.staff_level}</TableCell>
                    <TableCell className="text-xs font-mono">
                      {br ? br.branch_code : 'HQ (All)'}
                    </TableCell>
                    <TableCell>
                      <button
                        type="button"
                        onClick={() => handleToggleActive(emp)}
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold ${
                          emp.is_active
                            ? 'bg-[#DCFCE7] text-[#15803D]'
                            : 'bg-[#FEE2E2] text-[#B91C1C]'
                        }`}
                      >
                        {emp.is_active ? 'Active' : 'Inactive'}
                      </button>
                    </TableCell>
                    <TableCell className="text-right">
                      <Button size="sm" variant="ghost" onClick={() => openEdit(emp)}>
                        <Edit2 className="w-4 h-4 mr-1" />
                        Edit
                      </Button>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        )}
      </Card>

      <Dialog
        open={modalOpen}
        onOpenChange={setModalOpen}
        title={editing ? `Edit ${editing.full_name}` : 'Add Staff Member'}
      >
        <form onSubmit={handleSave} className="space-y-3">
          <Input
            label="Full Name *"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
          />
          {!editing && (
            <Input
              label="NIC (13 digits) *"
              required
              value={nic}
              onChange={(e) => setNic(e.target.value)}
              placeholder="4210112345671"
            />
          )}
          <div className="grid grid-cols-2 gap-3">
            <Select
              label="Role *"
              value={role}
              onChange={(e) => setRole(e.target.value as EmployeeRole)}
            >
              {ALL_ROLES.map((r) => (
                <option key={r} value={r}>
                  {ROLE_MAP[r].title}
                </option>
              ))}
            </Select>
            <Select
              label="Level *"
              value={staffLevel}
              onChange={(e) => setStaffLevel(e.target.value as StaffLevel)}
            >
              <option value="Junior">Junior</option>
              <option value="Senior">Senior</option>
            </Select>
          </div>
          <Select
            label="Assigned Branch"
            value={branchId}
            onChange={(e) => setBranchId(e.target.value)}
          >
            <option value="">Head Office (Owner / Multi-branch)</option>
            {branches.map((b) => (
              <option key={b.branch_id} value={b.branch_id}>
                {b.branch_code} — {b.branch_name}
              </option>
            ))}
          </Select>
          {!editing && (
            <Input
              label="Username *"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
            />
          )}
          <Input
            label={
              editing ? 'New Password (leave blank to keep)' : 'Initial Password (min 8 chars) *'
            }
            type="password"
            required={!editing}
            minLength={8}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="secondary" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={saving}>
              Save Employee
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
