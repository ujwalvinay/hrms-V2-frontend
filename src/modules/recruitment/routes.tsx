import { lazy, Suspense } from 'react';
import { Navigate } from 'react-router-dom';
import { Spinner } from '../../shared/components/Spinner';

const JobListingsPage = lazy(() => import('./pages/JobListingsPage'));
const JobDetailPage = lazy(() => import('./pages/JobDetailPage'));
const CandidateProfilePage = lazy(() => import('./pages/CandidateProfilePage'));

const LoadingFallback = () => (
  <div className="flex justify-center items-center h-full">
    <Spinner size="lg" />
  </div>
);

export const recruitmentRoutes = [
  {
    path: 'jobs',
    children: [
      {
        index: true,
        element: (
          <Suspense fallback={<LoadingFallback />}>
            <JobListingsPage />
          </Suspense>
        ),
      },
      {
        path: ':jobId',
        element: (
          <Suspense fallback={<LoadingFallback />}>
            <JobDetailPage />
          </Suspense>
        ),
      },
    ],
  },
  {
    path: 'candidates/:candidateId',
    element: (
      <Suspense fallback={<LoadingFallback />}>
        <CandidateProfilePage />
      </Suspense>
    ),
  },
];

