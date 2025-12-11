import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const MyNotificationsPage = lazy(() => import('./pages/MyNotificationsPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const notificationsRoutes = [
  {
    path: 'notifications',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <MyNotificationsPage />
      </Suspense>
    ),
  },
];

export const employeeNotificationsRoutes = [
  {
    path: 'notifications',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <MyNotificationsPage />
      </Suspense>
    ),
  },
];

