'use client';

import React, { useEffect, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { StaffSidebar } from '@/components/layout/StaffSidebar';
import { MobileTabBar } from '@/components/layout/MobileTabBar';
import { Employee } from '@/types';
import { apiClient } from '@/lib/api-client';
import { toast } from 'sonner';

export default function StaffLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const isLoginPage = pathname === '/staff/login';

  const [staff, setStaff] = useState<{
    role: Employee['role'];
    full_name: string;
    branch_code: string;
  }>({
    role: 'MANAGER',
    full_name: 'Tariq Mehmood',
    branch_code: 'KHI1',
  });
  const [authenticatedPath, setAuthenticatedPath] = useState<string | null>(null);

  useEffect(() => {
    if (isLoginPage) return;
    const raw = localStorage.getItem('afridi_staff_profile');
    if (!raw) {
      setAuthenticatedPath(null);
      router.replace('/staff/login');
      return;
    }

    try {
      const parsed = JSON.parse(raw) as Employee;
      if (!parsed || typeof parsed !== 'object') {
        throw new Error('Invalid staff profile.');
      }
      setStaff({
        role: parsed.role || 'MANAGER',
        full_name: parsed.full_name || 'Staff Member',
        branch_code: parsed.branch_id === null ? 'HQ' : parsed.branch_id === 2 ? 'KHI2' : 'KHI1',
      });
      setAuthenticatedPath(pathname);
    } catch {
      localStorage.removeItem('afridi_staff_profile');
      setAuthenticatedPath(null);
      router.replace('/staff/login');
    }
  }, [isLoginPage, pathname, router]);

  useEffect(() => {
    const handlePageShow = (event: PageTransitionEvent) => {
      if (
        event.persisted &&
        window.location.pathname !== '/staff/login' &&
        !localStorage.getItem('afridi_staff_profile')
      ) {
        window.location.replace('/staff/login');
      }
    };

    window.addEventListener('pageshow', handlePageShow);
    return () => window.removeEventListener('pageshow', handlePageShow);
  }, []);

  const handleSignOut = async () => {
    try {
      await apiClient.logout();
    } catch (error) {
      toast.error(
        error instanceof Error ? `Sign out failed: ${error.message}` : 'Sign out failed.'
      );
      return;
    }

    localStorage.removeItem('afridi_staff_profile');
    document.cookie = 'afridi_session=; Path=/; Max-Age=0; SameSite=Lax';
    setAuthenticatedPath(null);
    router.replace('/staff/login');
  };

  if (isLoginPage) {
    return <div className="min-h-screen bg-[#FAF7F2]">{children}</div>;
  }

  if (authenticatedPath !== pathname) {
    return <div className="min-h-screen bg-[#FAF7F2]" aria-busy="true" />;
  }

  return (
    <div className="flex min-h-screen bg-[#FAF7F2]">
      {/* Desktop Sidebar */}
      <div className="hidden md:flex no-print">
        <StaffSidebar
          currentRole={staff.role}
          userName={staff.full_name}
          branchCode={staff.branch_code}
          onSignOut={handleSignOut}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 pb-16 md:pb-0">
        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <MobileTabBar />
    </div>
  );
}
