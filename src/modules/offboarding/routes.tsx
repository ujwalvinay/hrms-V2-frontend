import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const OffboardingListPage = lazy(() => import('./pages/OffboardingListPage'));
const OffboardingCaseDetailPage = lazy(() => import('./pages/OffboardingCaseDetailPage'));
const MyOffboardingTasksPage = lazy(() => import('./pages/MyOffboardingTasksPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const offboardingRoutes = [
  {
    path: 'offboarding',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OffboardingListPage />
      </Suspense>
    ),
  },
  {
    path: 'offboarding/cases/:id',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OffboardingCaseDetailPage />
      </Suspense>
    ),
  },
];

export const employeeOffboardingRoutes = [
  {
    path: 'offboarding/tasks',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <MyOffboardingTasksPage />
      </Suspense>
    ),
  },
];

