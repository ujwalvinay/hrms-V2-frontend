import { lazy, Suspense } from 'react';
import { Outlet, Navigate } from 'react-router-dom';
import { Tabs } from '../../shared/components/Tabs';
import { useLocation, useNavigate } from 'react-router-dom';
import { Spinner } from '../../shared/components/Spinner';
import { usePermissions } from '../../shared/hooks/usePermissions';

const CompanySettingsPage = lazy(() => import('./pages/CompanySettingsPage'));
const OrgSettingsPage = lazy(() => import('./pages/OrgSettingsPage'));
const AccessSettingsPage = lazy(() => import('./pages/AccessSettingsPage'));
const BiometricSettingsPage = lazy(() => import('./pages/BiometricSettingsPage'));
const HolidaysPage = lazy(() => import('./pages/HolidaysPage'));
const LeaveSettingsPage = lazy(() => import('./pages/LeaveSettingsPage'));

function SettingsLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { hasRole, can } = usePermissions();

  // Determine active tab from path
  const getActiveTab = () => {
    if (location.pathname.includes('/company')) return 'company';
    if (location.pathname.includes('/org')) return 'org';
    if (location.pathname.includes('/access')) return 'access';
    if (location.pathname.includes('/biometric')) return 'biometric';
    if (location.pathname.includes('/holidays')) return 'holidays';
    if (location.pathname.includes('/leave')) return 'leave';
    return 'company';
  };

  const activeTab = getActiveTab();

  const canSeeHolidays = hasRole('SUPER_ADMIN') || can('settings', 'manage');
  const canSeeLeave = hasRole('SUPER_ADMIN') || can('leave', 'manage') || can('settings', 'manage');

  const tabs = [
    { id: 'company', label: 'Company' },
    { id: 'org', label: 'Organization' },
    { id: 'access', label: 'Access Control' },
    { id: 'biometric', label: 'Biometric Devices' },
    ...(canSeeHolidays ? [{ id: 'holidays', label: 'Holidays' }] : []),
    ...(canSeeLeave ? [{ id: 'leave', label: 'Leave' }] : []),
  ];

  const handleTabChange = (tabId: string) => {
    navigate(`/admin/settings/${tabId}`);
  };

  return (
    <div className="w-full">
      <div className="border-b border-gray-200 mb-6">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={handleTabChange} />
      </div>
      <Outlet />
    </div>
  );
}

export const settingsRoutes = [
  {
    path: '/admin/settings',
    element: <SettingsLayout />,
    children: [
      {
        index: true,
        element: <Navigate to="/admin/settings/company" replace />,
      },
      {
        path: 'company',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <CompanySettingsPage />
          </Suspense>
        ),
      },
      {
        path: 'org',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <OrgSettingsPage />
          </Suspense>
        ),
      },
      {
        path: 'access',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <AccessSettingsPage />
          </Suspense>
        ),
      },
      {
        path: 'biometric',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <BiometricSettingsPage />
          </Suspense>
        ),
      },
      {
        path: 'holidays',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <HolidaysPage />
          </Suspense>
        ),
      },
      {
        path: 'leave',
        element: (
          <Suspense fallback={<Spinner size="lg" />}>
            <LeaveSettingsPage />
          </Suspense>
        ),
      },
    ],
  },
];

