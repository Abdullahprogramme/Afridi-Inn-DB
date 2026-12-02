'use client';

import React from 'react';
import {
  CheckCircle2,
  Clock,
  Utensils,
  Truck,
  Receipt,
  AlertTriangle,
} from 'lucide-react';
import { OrderStatus } from '@/types';

const STEPS: { key: string; label: string; icon: React.ElementType }[] = [
  { key: 'RECEIVED', label: 'Received', icon: Clock },
  { key: 'PREPARING', label: 'Preparing', icon: Utensils },
  { key: 'READY', label: 'Ready', icon: CheckCircle2 },
  { key: 'DISPATCHED', label: 'On the way / Served', icon: Truck },
  { key: 'BILLED', label: 'Billed', icon: Receipt },
  { key: 'COMPLETED', label: 'Completed', icon: CheckCircle2 },
];

function getStepIndex(status?: OrderStatus): number {
  switch (status) {
    case 'PLACED':
      return 0;
    case 'AT_BUTCHER':
    case 'AT_CHEF':
      return 1;
    case 'READY':
      return 2;
    case 'DISPATCHED':
      return 3;
    case 'BILLED':
      return 4;
    case 'COMPLETED':
      return 5;
    default:
      return 0;
  }
}

export function OrderStatusStepper({
  status,
  cancellationReason,
}: {
  status: OrderStatus;
  cancellationReason?: string | null;
}) {
  if (status === 'CANCELLED') {
    return (
      <div className="p-4 rounded-lg bg-[#FEE2E2] border border-[#FECACA] flex items-start gap-3">
        <AlertTriangle className="w-5 h-5 text-[#B91C1C] shrink-0 mt-0.5" />
        <div>
          <p className="font-bold text-sm text-[#B91C1C]">Order Cancelled</p>
          <p className="text-xs text-[#B91C1C] mt-0.5">
            Reason: {cancellationReason || 'Cancelled with Manager / GRO approval'}
          </p>
        </div>
      </div>
    );
  }

  const currentStep = getStepIndex(status);

  return (
    <div className="grid grid-cols-2 sm:grid-cols-6 gap-3 py-2">
      {STEPS.map((step, idx) => {
        const Icon = step.icon;
        const isPassed = currentStep > idx;
        const isCurrent = currentStep === idx;

        return (
          <div key={step.key} className="flex flex-col items-center text-center">
            <div
              className={`w-9 h-9 rounded-full flex items-center justify-center mb-1.5 border transition-colors ${
                isPassed
                  ? 'bg-[#15803D] text-white border-[#15803D]'
                  : isCurrent
                    ? 'bg-[#C2410C] text-white border-[#C2410C] ring-4 ring-[#FFEDD5]'
                    : 'bg-white text-stone-400 border-[#D6CEC2]'
              }`}
            >
              <Icon className="w-4 h-4" />
            </div>
            <span
              className={`text-xs font-semibold ${
                isCurrent
                  ? 'text-[#C2410C]'
                  : isPassed
                    ? 'text-[#15803D]'
                    : 'text-[#78716C]'
              }`}
            >
              {step.label}
            </span>
          </div>
        );
      })}
    </div>
  );
}
