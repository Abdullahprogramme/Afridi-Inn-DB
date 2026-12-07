'use client';

import React from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip } from 'recharts';

export interface DailyRevenuePoint {
  date: string;
  revenue: number;
  itemsSold: number;
}

export function RevenueChart({ data }: { data: DailyRevenuePoint[] }) {
  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-[#57534E]">
        No daily revenue data for the selected filters.
      </div>
    );
  }

  return (
    <div className="w-full h-80">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 20, left: 10, bottom: 5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#E7E0D6" />
          <XAxis dataKey="date" stroke="#57534E" fontSize={12} />
          <YAxis stroke="#57534E" fontSize={12} />
          <Tooltip
            formatter={(value: unknown) => [`PKR ${Number(value).toLocaleString()}`, 'Revenue']}
            contentStyle={{
              backgroundColor: '#FFFFFF',
              borderColor: '#E7E0D6',
              borderRadius: '8px',
            }}
          />
          <Bar
            dataKey="revenue"
            name="Simulated Revenue (PKR)"
            fill="#C2410C"
            radius={[4, 4, 0, 0]}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
