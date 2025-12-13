import { createBrowserRouter, Navigate } from 'react-router-dom';
import { AuthLayout } from '../layouts/AuthLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { EmployeeLayout } from '../layouts/EmployeeLayout';
import { LoginPage } from '../modules/auth/LoginPage';
import { ProtectedRoute } from './ProtectedRoute';
import { EmployeesListPage } from '../modules/employees/pages/EmployeesListPage';
import { EmployeeProfilePage } from '../modules/employees/pages/EmployeeProfilePage';
import AdminProfilePage from '../modules/employee/pages/AdminProfilePage';
import MyProfilePage from '../modules/employee/pages/MyProfilePage';
import MyAttendancePage from '../modules/employee/pages/MyAttendancePage';
import MyLeavePage from '../modules/employee/pages/MyLeavePage';
import MyPayslipsPage from '../modules/employee/pages/MyPayslipsPage';
import MyPayslipDetailPage from '../modules/employee/pages/MyPayslipDetailPage';
import MyAllowanceRequestsPage from '../modules/employee/pages/MyAllowanceRequestsPage';
import { AttendanceLogsPage } from '../modules/attendance/pages/AttendanceLogsPage';
import { EmployeeAttendancePage } from '../modules/attendance/pages/EmployeeAttendancePage';
import { AttendanceCorrectionRequestsPage } from '../modules/attendance/pages/AttendanceCorrectionRequestsPage';
import { LeaveBalancesPage } from '../modules/leave/pages/LeaveBalancesPage';
import { LeaveRequestsPage } from '../modules/leave/pages/LeaveRequestsPage';
import { LeaveApprovalsPage } from '../modules/leave/pages/LeaveApprovalsPage';
import { LeaveManagementPage } from '../modules/leave/pages/LeaveManagementPage';
import { payrollRoutes } from '../modules/payroll/routes';
import { HelpdeskAdminPage } from '../modules/helpdesk/pages/HelpdeskAdminPage';
import { HelpdeskMyTicketsPage } from '../modules/helpdesk/pages/HelpdeskMyTicketsPage';
import { recruitmentRoutes } from '../modules/recruitment/routes';
import { pmsRoutes } from '../modules/pms/routes';
import { employeePmsRoutes } from '../modules/pms/routes';
import { assetsRoutes } from '../modules/assets/routes';
import { settingsRoutes } from '../modules/settings/routes';
import { onboardingRoutes } from '../modules/onboarding/routes';
import { employeeOnboardingRoutes } from '../modules/onboarding/routes';
import { offboardingRoutes } from '../modules/offboarding/routes';
import { projectsRoutes } from '../modules/projects/routes';
import { lazy, Suspense } from 'react';
import { Spinner } from '../shared/components/Spinner';

const ProjectDetailPage = lazy(() => import('../modules/projects/pages/ProjectDetailPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);
import { notificationsRoutes } from '../modules/notifications/routes';
import { employeeNotificationsRoutes } from '../modules/notifications/routes';
import DashboardPage from '../modules/dashboard/DashboardPage';
import ReportsOverviewPage from '../modules/reports/pages/ReportsOverviewPage';

// Placeholder components for future routes
function AdminDashboard() {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Admin Dashboard</h1>
      <p className="text-gray-600">Dashboard content coming soon...</p>
    </div>
  );
}

// Export a function to create the router instead of creating it at module level
// This ensures providers are available when components are rendered
export function createRouter() {
  return createBrowserRouter([
  {
    path: '/login',
    element: <AuthLayout />,
    children: [
      {
        index: true,
        element: <LoginPage />,
      },
    ],
  },
  {
    path: '/admin',
    element: <ProtectedRoute requiredRole="admin" />,
    children: [
      {
        element: <AdminLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/admin/dashboard" replace />,
          },
          {
            path: 'dashboard',
            element: <DashboardPage />,
          },
          {
            path: 'employees',
            element: <EmployeesListPage />,
          },
          {
            path: 'employees/:id',
            element: <EmployeeProfilePage />,
          },
          {
            path: 'attendance',
            element: <Navigate to="/admin/attendance/logs" replace />,
          },
          {
            path: 'attendance/logs',
            element: <AttendanceLogsPage />,
          },
          {
            path: 'attendance/employee/:employeeId',
            element: <EmployeeAttendancePage />,
          },
          {
            path: 'attendance/requests',
            element: <AttendanceCorrectionRequestsPage />,
          },
          {
            path: 'leave',
            element: <Navigate to="/admin/leave/management" replace />,
          },
          {
            path: 'leave/management',
            element: <LeaveManagementPage />,
          },
          {
            path: 'leave/balances',
            element: <LeaveBalancesPage />,
          },
          {
            path: 'leave/requests',
            element: <LeaveRequestsPage />,
          },
          {
            path: 'leave/approvals',
            element: <LeaveApprovalsPage />,
          },
          {
            path: 'payroll',
            children: payrollRoutes,
          },
          {
            path: 'recruitment',
            children: recruitmentRoutes,
          },
          ...onboardingRoutes,
          ...offboardingRoutes,
          ...projectsRoutes,
          {
            path: 'performance',
            children: pmsRoutes,
          },
          {
            path: 'assets',
            children: assetsRoutes,
          },
          {
            path: 'helpdesk',
            element: <HelpdeskAdminPage />,
          },
          {
            path: 'profile',
            element: <AdminProfilePage />,
          },
          {
            path: 'reports',
            element: <ReportsOverviewPage />,
          },
          ...settingsRoutes,
          ...notificationsRoutes,
        ],
      },
    ],
  },
  {
    path: '/employee',
    element: <ProtectedRoute requiredRole="employee" />,
    children: [
      {
        element: <EmployeeLayout />,
        children: [
          {
            index: true,
            element: <Navigate to="/employee/profile" replace />,
          },
          {
            path: 'profile',
            element: <MyProfilePage />,
          },
          {
            path: 'attendance',
            element: <MyAttendancePage />,
          },
          {
            path: 'leave',
            element: <MyLeavePage />,
          },
          {
            path: 'payslips',
            element: <MyPayslipsPage />,
          },
          {
            path: 'allowances',
            element: <MyAllowanceRequestsPage />,
          },
          {
            path: 'payroll/payslips/:payslipId',
            element: <MyPayslipDetailPage />,
          },
          {
            path: 'helpdesk',
            children: [
              {
                path: 'my-tickets',
                element: <HelpdeskMyTicketsPage />,
              },
            ],
          },
          {
            path: 'tickets',
            element: <Navigate to="/employee/helpdesk/my-tickets" replace />,
          },
          {
            path: 'performance',
            children: employeePmsRoutes,
          },
          {
            path: 'projects/:id',
            element: (
              <Suspense fallback={<LoadingFallback />}>
                <ProjectDetailPage />
              </Suspense>
            ),
          },
          ...employeeOnboardingRoutes,
          ...employeeNotificationsRoutes,
        ],
      },
    ],
  },
  {
    path: '/',
    element: <Navigate to="/login" replace />,
  },
  {
    path: '*',
    element: (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center">
          <h1 className="text-2xl font-bold mb-2">404 - Page Not Found</h1>
          <p className="text-gray-600">The page you're looking for doesn't exist.</p>
        </div>
      </div>
    ),
  },
  ]);
}

// For backward compatibility, export a default router instance
// But prefer using createRouter() in App.tsx
export const router = createRouter();
