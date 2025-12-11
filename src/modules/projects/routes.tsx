import { lazy, Suspense } from 'react';
import { Spinner } from '../../shared/components/Spinner';

const ProjectsListPage = lazy(() => import('./pages/ProjectsListPage'));
const ProjectDetailPage = lazy(() => import('./pages/ProjectDetailPage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const projectsRoutes = [
  {
    path: 'projects',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <ProjectsListPage />
      </Suspense>
    ),
  },
  {
    path: 'projects/:id',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <ProjectDetailPage />
      </Suspense>
    ),
  },
];

