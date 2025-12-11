import { useState, useEffect, useMemo } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../shared/components/Sidebar';
import { Topbar } from '../shared/components/Topbar';
import { useAuth } from '../shared/hooks/useAuth';
import { clsx } from 'clsx';

const SIDEBAR_STORAGE_KEY = 'hrms-sidebar-collapsed';

export function AdminLayout() {
  const { currentUser, logout } = useAuth();
  const isSuperAdmin = currentUser?.roles?.some((r: any) => r.name === 'SUPER_ADMIN');
  const adminNavItems = useMemo(
    () =>
      [
        { path: '/admin/dashboard', label: 'Dashboard', icon: '📊' },
        { path: '/admin/employees', label: 'Employees', icon: '👥' },
        { path: '/admin/attendance', label: 'Attendance', icon: '⏰' },
        { path: '/admin/leave', label: 'Leave', icon: '🏖️' },
        { path: '/admin/payroll', label: 'Payroll', icon: '💰' },
        { path: '/admin/recruitment/jobs', label: 'Recruitment', icon: '📝' },
        { path: '/admin/onboarding', label: 'Onboarding', icon: '🚀' },
        { path: '/admin/offboarding', label: 'Offboarding', icon: '👋' },
        { path: '/admin/projects', label: 'Projects', icon: '📁' },
        { path: '/admin/performance', label: 'Performance', icon: '📈' },
        { path: '/admin/assets', label: 'Assets', icon: '💼' },
        { path: '/admin/helpdesk', label: 'Helpdesk', icon: '🎫' },
        { path: '/admin/reports', label: 'Reports', icon: '📊' },
        isSuperAdmin ? { path: '/admin/settings/company', label: 'Settings', icon: '⚙️' } : null,
      ].filter(Boolean) as Array<{ path: string; label: string; icon: string }>,
    [isSuperAdmin]
  );
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === 'true';
  });
  const [activeDateFilter, setActiveDateFilter] = useState('today');

  useEffect(() => {
    localStorage.setItem(SIDEBAR_STORAGE_KEY, collapsed.toString());
  }, [collapsed]);

  const handleToggleCollapse = () => {
    setCollapsed((prev) => !prev);
  };

  const handleSearch = (query: string) => {
    // TODO: Implement search functionality
    console.log('Search:', query);
  };

  const dateFilterOptions = [
    { label: 'Today', value: 'today' },
    { label: 'This Week', value: 'week' },
    { label: 'This Month', value: 'month' },
    { label: 'Custom', value: 'custom' },
  ];

              const primaryRole = currentUser?.roles[0]?.name || 'User';
              const userName = currentUser?.email?.split('@')[0] || 'User';

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar items={adminNavItems} collapsed={collapsed} onToggleCollapse={handleToggleCollapse} />
      <div
        className="flex-1 flex flex-col relative z-0 transition-all duration-300 min-w-0"
        style={{ marginLeft: collapsed ? '4rem' : '16rem' }}
      >
        <Topbar
          searchPlaceholder="Search employees, requests..."
          userInfo={{
            name: userName,
            email: currentUser?.email || '',
            role: primaryRole,
            avatar: (currentUser as any)?.profilePhotoUrl,
          }}
          onSearch={handleSearch}
          onLogout={logout}
        />
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
