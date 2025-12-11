import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const OnboardingAdminListPage = lazy(() => import('./pages/OnboardingAdminListPage'));
const OnboardingInstanceDetailPage = lazy(() => import('./pages/OnboardingInstanceDetailPage'));
const OnboardingTemplatesPage = lazy(() => import('./pages/OnboardingTemplatesPage'));
const MyOnboardingTasksPage = lazy(() => import('./pages/MyOnboardingTasksPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const onboardingRoutes = [
  {
    path: 'onboarding',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OnboardingAdminListPage />
      </Suspense>
    ),
  },
  {
    path: 'onboarding/instances/:id',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OnboardingInstanceDetailPage />
      </Suspense>
    ),
  },
  {
    path: 'onboarding/templates',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <OnboardingTemplatesPage />
      </Suspense>
    ),
  },
];

export const employeeOnboardingRoutes = [
  {
    path: 'onboarding/tasks',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <MyOnboardingTasksPage />
      </Suspense>
    ),
  },
];

