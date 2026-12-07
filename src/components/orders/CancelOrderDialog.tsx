'use client';

import React, { useState } from 'react';
import { AlertTriangle, ShieldCheck } from 'lucide-react';
import { Dialog } from '@/components/ui/Dialog';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';

interface CancelOrderDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  billNumber: string;
  onConfirmCancel: (payload: {
    reason: string;
    approver_username: string;
    approver_password: string;
  }) => Promise<void>;
}

export function CancelOrderDialog({
  open,
  onOpenChange,
  billNumber,
  onConfirmCancel,
}: CancelOrderDialogProps) {
  const [reason, setReason] = useState('');
  const [approverUsername, setApproverUsername] = useState('');
  const [approverPassword, setApproverPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (reason.trim().length < 5) {
      setError('Cancellation reason must be at least 5 characters.');
      return;
    }
    if (!approverUsername.trim() || !approverPassword) {
      setError('Manager or GRO username and password are required.');
      return;
    }

    setIsSubmitting(true);
    try {
      await onConfirmCancel({
        reason: reason.trim(),
        approver_username: approverUsername.trim(),
        approver_password: approverPassword,
      });
      setReason('');
      setApproverUsername('');
      setApproverPassword('');
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Cancellation failed.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Dialog
      open={open}
      onOpenChange={onOpenChange}
      title={`Cancel Order ${billNumber}`}
      description="Authorized cancellation requires an active Manager or GRO approval signature."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="p-3 rounded-md bg-[#FEF9C3] border border-[#FEF08A] flex items-start gap-2.5 text-xs text-[#A16207]">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-bold">Irreversible Action</p>
            <p className="mt-0.5">
              Cancelling this order will mark all active kitchen/butcher lines as CANCELLED and free
              any occupied dine-in table. Both the app and database trigger verify that the approver
              is a MANAGER or GRO.
            </p>
          </div>
        </div>

        {error && (
          <div
            role="alert"
            className="p-3 rounded-md bg-[#FEE2E2] border border-[#FECACA] text-xs font-medium text-[#B91C1C]"
          >
            {error}
          </div>
        )}

        <div>
          <label
            htmlFor="cancellation-reason"
            className="block text-sm font-semibold text-[#1C1917] mb-1"
          >
            Cancellation Reason *
          </label>
          <textarea
            id="cancellation-reason"
            required
            rows={2}
            minLength={5}
            maxLength={255}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Guest left early before cooking started"
            className="w-full rounded-md border border-[#D6CEC2] p-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-[#C2410C]"
          />
        </div>

        <div className="pt-2 border-t border-[#E7E0D6] space-y-3">
          <p className="text-xs font-bold text-[#1C1917] flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4 text-[#C2410C]" />
            Approver Signature (MANAGER or GRO)
          </p>
          <Input
            label="Approver Username"
            required
            value={approverUsername}
            onChange={(e) => setApproverUsername(e.target.value)}
            placeholder="e.g. tariq_mgr or zeeshan_gro"
          />
          <Input
            label="Approver Password"
            type="password"
            required
            value={approverPassword}
            onChange={(e) => setApproverPassword(e.target.value)}
            placeholder="••••••••"
          />
        </div>

        <div className="flex justify-end gap-2 pt-2">
          <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
            Keep Order
          </Button>
          <Button type="submit" variant="destructive" isLoading={isSubmitting}>
            Confirm Cancellation
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
