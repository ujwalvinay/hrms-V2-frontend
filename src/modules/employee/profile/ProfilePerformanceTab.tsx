import { useQuery } from '@tanstack/react-query';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import type { Goal, Review } from '../../../shared/types/pms';
import { apiClient, type ApiResponse } from '../../../shared/api/client';

type Props = {
  employeeId: string;
};

export function ProfilePerformanceTab({ employeeId }: Props) {
  const {
    data: goals = [],
    isLoading: goalsLoading,
    isError: goalsError,
    error: goalsErr,
    refetch: refetchGoals,
  } = useQuery<Goal[]>({
    queryKey: ['pms', 'profile', 'goals', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      try {
        const res = await apiClient.get<ApiResponse<Goal[]>>('/api/v1/pms/my/goals');
        if (Array.isArray(res.data.data)) return res.data.data;
      } catch {
        // ignore
      }
      const res = await apiClient.get<ApiResponse<Goal[]>>(`/api/v1/pms/goals?employeeId=${employeeId}`);
      return Array.isArray(res.data.data) ? res.data.data : [];
    },
  });

  const {
    data: reviews = [],
    isLoading: reviewsLoading,
    isError: reviewsError,
    error: reviewsErr,
    refetch: refetchReviews,
  } = useQuery<Review[]>({
    queryKey: ['pms', 'profile', 'reviews', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      try {
        const res = await apiClient.get<ApiResponse<Review[]>>('/api/v1/pms/my/reviews');
        if (Array.isArray(res.data.data)) return res.data.data;
      } catch {
        // ignore
      }
      const res = await apiClient.get<ApiResponse<Review[]>>(`/api/v1/pms/reviews?employeeId=${employeeId}`);
      return Array.isArray(res.data.data) ? res.data.data : [];
    },
  });

  if (goalsLoading || reviewsLoading) {
    return (
      <div className="p-4 flex justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (goalsError || reviewsError) {
    return (
      <ErrorState
        message={(goalsErr as Error)?.message || (reviewsErr as Error)?.message || 'Failed to load performance data.'}
        onRetry={() => {
          refetchGoals();
          refetchReviews();
        }}
      />
    );
  }

  const activeGoals = goals.filter((g) => g.status !== 'completed' && g.status !== 'cancelled');
  const completedGoals = goals.filter((g) => g.status === 'completed');
  const latestReview = reviews[0];

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <InfoCard title="Active goals" className="p-4">
          <div className="text-lg font-semibold text-gray-900">{activeGoals.length}</div>
        </InfoCard>
        <InfoCard title="Completed goals" className="p-4">
          <div className="text-lg font-semibold text-green-700">{completedGoals.length}</div>
        </InfoCard>
        <InfoCard title="Latest review" className="p-4">
          <div className="text-sm text-gray-900">
            {latestReview ? `${latestReview.status} • ${formatDate(latestReview.createdAt)}` : 'No reviews'}
          </div>
        </InfoCard>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Goals</h3>
        </div>
        <div className="p-4">
          {goals.length === 0 ? (
            <div className="text-sm text-gray-500">No goals found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-gray-600">Title</th>
                    <th className="px-4 py-2 text-left text-gray-600">Cycle</th>
                    <th className="px-4 py-2 text-left text-gray-600">Progress</th>
                    <th className="px-4 py-2 text-left text-gray-600">Status</th>
                    <th className="px-4 py-2 text-left text-gray-600">Due</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {goals.map((goal) => (
                    <tr key={goal._id}>
                      <td className="px-4 py-2 text-gray-800">{goal.title}</td>
                      <td className="px-4 py-2 text-gray-800">{(goal as any).cycleName || '—'}</td>
                      <td className="px-4 py-2 text-gray-800">{goal.progress ?? 0}%</td>
                      <td className="px-4 py-2 text-gray-800">{goal.status}</td>
                      <td className="px-4 py-2 text-gray-800">{goal.endDate ? formatDate(goal.endDate) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Reviews</h3>
        </div>
        <div className="p-4">
          {reviews.length === 0 ? (
            <div className="text-sm text-gray-500">No reviews found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-gray-600">Cycle</th>
                    <th className="px-4 py-2 text-left text-gray-600">Status</th>
                    <th className="px-4 py-2 text-left text-gray-600">Rating</th>
                    <th className="px-4 py-2 text-left text-gray-600">Updated</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {reviews.map((rev) => (
                    <tr key={rev._id}>
                      <td className="px-4 py-2 text-gray-800">{(rev as any).cycleName || '—'}</td>
                      <td className="px-4 py-2 text-gray-800">{rev.status}</td>
                      <td className="px-4 py-2 text-gray-800">{rev.overallRating ?? '—'}</td>
                      <td className="px-4 py-2 text-gray-800">{formatDate(rev.updatedAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


