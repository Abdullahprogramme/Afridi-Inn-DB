'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Utensils, Eye, EyeOff } from 'lucide-react';
import { Card, CardHeader, CardDescription, CardContent } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import {
  apiClient,
  MOCK_DEMO_ACCOUNTS,
  MOCK_DEMO_MANAGER_USERNAME,
  MOCK_DEMO_PASSWORD,
  USE_MOCKS,
} from '@/lib/api-client';
import { toast } from 'sonner';

export default function StaffLoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState(USE_MOCKS ? MOCK_DEMO_MANAGER_USERNAME : '');
  const [password, setPassword] = useState(USE_MOCKS ? MOCK_DEMO_PASSWORD : '');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (!username.trim() || !password) {
        throw new Error('Please enter both username and password.');
      }

      const { employee } = await apiClient.login(username.trim(), password);
      if (typeof window !== 'undefined') {
        localStorage.setItem('afridi_staff_profile', JSON.stringify(employee));
        if (USE_MOCKS) {
          document.cookie = 'afridi_session=mock; Path=/; SameSite=Lax';
        }
      }
      toast.success(`Welcome back, ${employee.full_name}`);
      router.push('/staff');
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : 'Invalid credentials.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF7F2] p-4">
      <nav
        aria-label="Public pages"
        className="mx-auto flex w-full max-w-md items-center justify-between py-2"
      >
        <Link
          href="/"
          className="inline-flex items-center gap-1 text-sm font-semibold text-[#57534E] hover:text-[#C2410C]"
        >
          <ArrowLeft className="h-4 w-4" />
          Home
        </Link>
        <Link href="/menu" className="text-sm font-semibold text-[#57534E] hover:text-[#C2410C]">
          Browse Menu
        </Link>
      </nav>
      <div className="mx-auto flex min-h-[calc(100vh-5rem)] w-full max-w-md items-center justify-center">
        <Card className="w-full max-w-md border-[#E7E0D6] shadow-md">
          <CardHeader className="text-center items-center pb-2">
            <div className="w-12 h-12 rounded-lg bg-[#C2410C] text-white flex items-center justify-center mb-2">
              <Utensils className="w-6 h-6" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#1C1917]">Staff Portal</h1>
            <CardDescription className="text-stone-500">
              Sign in with your employee credentials to manage orders and kitchen operations.
            </CardDescription>
          </CardHeader>

          <CardContent>
            {error && (
              <div className="mb-4 p-3 rounded-md bg-[#FEE2E2] border border-[#FECACA] text-sm text-[#B91C1C]">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="space-y-4">
              <Input
                label="Username"
                id="username"
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="e.g. tariq_mgr"
              />

              <div className="relative">
                <Input
                  label="Password"
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                />
                <button
                  type="button"
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-9 text-stone-400 hover:text-stone-600"
                >
                  {showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                </button>
              </div>

              <Button type="submit" className="w-full mt-2" isLoading={isLoading}>
                Sign In to Staff Portal
              </Button>
            </form>

            <StaffAccountCard className="mt-6 lg:hidden" />
          </CardContent>
        </Card>
      </div>
      <StaffAccountCard className="fixed bottom-6 right-6 z-10 hidden w-80 shadow-xl lg:block" />
    </div>
  );
}

function StaffAccountCard({ className }: { className?: string }) {
  return (
    <section
      aria-label="Staff sign-in information"
      className={`rounded-xl border border-[#E7E0D6] bg-white/95 p-4 text-sm text-[#57534E] shadow-sm backdrop-blur ${className ?? ''}`}
    >
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="font-bold text-[#1C1917]">{USE_MOCKS ? 'Demo access' : 'Staff access'}</h2>
        <span className="rounded-full bg-[#FFEDD5] px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-[#9A3412]">
          {USE_MOCKS ? 'Mock mode' : 'Live sign-in'}
        </span>
      </div>
      {USE_MOCKS ? (
        <div className="space-y-2 rounded-lg bg-[#FAF7F2] px-3 py-2 text-xs leading-relaxed">
          <p>Mock-only demo accounts:</p>
          <dl className="space-y-1">
            {MOCK_DEMO_ACCOUNTS.map((account) => (
              <div key={account.role} className="flex items-center justify-between gap-2">
                <dt className="font-semibold">{account.role}</dt>
                <dd className="font-mono">{account.username}</dd>
              </div>
            ))}
            <div className="flex items-center justify-between gap-2 border-t border-[#E7E0D6] pt-1">
              <dt className="font-semibold">Shared demo password</dt>
              <dd className="font-mono">{MOCK_DEMO_PASSWORD}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <p className="rounded-lg bg-[#FAF7F2] px-3 py-2 text-xs leading-relaxed">
          Use credentials issued by your restaurant administrator.
        </p>
      )}
    </section>
  );
}
