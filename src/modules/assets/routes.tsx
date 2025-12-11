import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const AssetsInventoryPage = lazy(() => import('./pages/AssetsInventoryPage'));
const AssetRequestsPage = lazy(() => import('./pages/AssetRequestsPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const assetsRoutes = [
  {
    index: true,
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AssetsInventoryPage />
      </Suspense>
    ),
  },
  {
    path: 'requests',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <AssetRequestsPage />
      </Suspense>
    ),
  },
];

