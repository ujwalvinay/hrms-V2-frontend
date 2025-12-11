// Payroll module routes
// Routes are registered in app/routes.tsx

import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const PayrollRunPage = lazy(() => import('./pages/PayrollRunPage').then(m => ({ default: m.PayrollRunPage })));
const PayrollRunsListPage = lazy(() => import('./pages/PayrollRunsListPage').then(m => ({ default: m.PayrollRunsListPage })));
const PayslipDetailPage = lazy(() => import('./pages/PayslipDetailPage').then(m => ({ default: m.PayslipDetailPage })));
const PayrollSettingsPage = lazy(() => import('./pages/PayrollSettingsPage'));
const AllowanceRequestsPage = lazy(() => import('./pages/AllowanceRequestsPage'));
const EmployeeDeductionsPage = lazy(() => import('./pages/EmployeeDeductionsPage'));
const AllowanceComponentsPage = lazy(() => import('./pages/AllowanceComponentsPage'));
const DeductionComponentsPage = lazy(() => import('./pages/DeductionComponentsPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const payrollRoutes = [
  {
    index: true,
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PayrollRunPage />
      </Suspense>
    ),
  },
  {
    path: 'runs',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PayrollRunsListPage />
      </Suspense>
    ),
  },
  {
    path: 'settings',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PayrollSettingsPage />
      </Suspense>
    ),
  },
  {
    path: 'allowances',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AllowanceRequestsPage />
      </Suspense>
    ),
  },
  {
    path: 'allowances/components',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AllowanceComponentsPage />
      </Suspense>
    ),
  },
  {
    path: 'allowance-types',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AllowanceComponentsPage />
      </Suspense>
    ),
  },
  {
    path: 'deductions',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <EmployeeDeductionsPage />
      </Suspense>
    ),
  },
  {
    path: 'deductions/components',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <DeductionComponentsPage />
      </Suspense>
    ),
  },
  {
    path: 'deduction-types',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <DeductionComponentsPage />
      </Suspense>
    ),
  },
  {
    path: 'runs/:runId/payslips/:payslipId',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PayslipDetailPage />
      </Suspense>
    ),
  },
];

export { PayrollRunPage } from './pages/PayrollRunPage';
export { PayrollRunsListPage } from './pages/PayrollRunsListPage';
export { PayslipDetailPage } from './pages/PayslipDetailPage';

