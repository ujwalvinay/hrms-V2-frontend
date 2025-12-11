import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const PerformanceOverviewPage = lazy(() => import('./pages/PerformanceOverviewPage'));
const ReviewDetailPage = lazy(() => import('./pages/ReviewDetailPage'));
const MyPerformancePage = lazy(() => import('../employee/pages/MyPerformancePage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const pmsRoutes = [
  {
    index: true,
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <PerformanceOverviewPage />
      </Suspense>
    ),
  },
  {
    path: 'reviews/:reviewId',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <ReviewDetailPage />
      </Suspense>
    ),
  },
];

export const employeePmsRoutes = [
  {
    index: true,
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <MyPerformancePage />
      </Suspense>
    ),
  },
];

