import { useState, useEffect } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from '../shared/components/Sidebar';
import { Topbar } from '../shared/components/Topbar';
import { useAuth } from '../shared/hooks/useAuth';

const employeeNavItems = [
  { path: '/employee/profile', label: 'My Profile', icon: '👤' },
  { path: '/employee/attendance', label: 'My Attendance', icon: '⏰' },
  { path: '/employee/leave', label: 'My Leave', icon: '🏖️' },
  { path: '/employee/payslips', label: 'My Payslips', icon: '💰' },
  { path: '/employee/allowances', label: 'My Allowances', icon: '🎁' },
  { path: '/employee/performance', label: 'My Performance', icon: '📈' },
  { path: '/employee/notifications', label: 'Notifications', icon: '🔔' },
  { path: '/employee/tickets', label: 'My Tickets', icon: '🎫' },
];

const SIDEBAR_STORAGE_KEY = 'hrms-sidebar-collapsed';

export function EmployeeLayout() {
  const { currentUser, logout } = useAuth();
  const [collapsed, setCollapsed] = useState(() => {
    const saved = localStorage.getItem(SIDEBAR_STORAGE_KEY);
    return saved === 'true';
  });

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

  const primaryRole = currentUser?.roles[0]?.name || 'Employee';

  return (
    <div className="flex h-screen bg-gray-50 overflow-hidden">
      <Sidebar items={employeeNavItems} collapsed={collapsed} onToggleCollapse={handleToggleCollapse} />
      <div
        className="flex-1 flex flex-col relative z-0 transition-all duration-300 min-w-0"
        style={{ marginLeft: collapsed ? '4rem' : '16rem' }}
      >
        <Topbar
          searchPlaceholder="Search..."
          userInfo={{
            email: currentUser?.email || '',
            role: primaryRole,
            name: currentUser?.email?.split('@')[0] || 'Employee',
            avatar: (currentUser as any)?.profilePhotoUrl || undefined,
          }}
          onLogout={logout}
        />
        <main className="flex-1 overflow-y-auto overflow-x-hidden min-w-0">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
