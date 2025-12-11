import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Tabs } from '../../../shared/components/Tabs';
import { Modal } from '../../../shared/components/Modal';
import type { Goal, Review, PaginatedResponse } from '../../../shared/types/pms';
import type { PaginationInfo } from '../../../shared/types/employee';

export default function MyPerformancePage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'goals' | 'reviews'>('goals');
  const [isUpdateProgressModalOpen, setIsUpdateProgressModalOpen] = useState(false);
  const [selectedGoal, setSelectedGoal] = useState<Goal | null>(null);
  const [progressValue, setProgressValue] = useState(0);

  // Fetch my goals
  const { data: goalsData, isLoading: goalsLoading } = useQuery<PaginatedResponse<Goal>>({
    queryKey: ['pms', 'myGoals'],
    queryFn: async (): Promise<PaginatedResponse<Goal>> => {
      const response = await apiClient.get<ApiResponse<Goal[]> & { pagination: PaginationInfo }>(
        '/api/v1/pms/my/goals?limit=100'
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Goal[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || { page: 1, limit: 100, total: 0, totalPages: 0 },
      };
    },
  });

  // Fetch my reviews
  const { data: reviewsData, isLoading: reviewsLoading } = useQuery<PaginatedResponse<Review>>({
    queryKey: ['pms', 'myReviews'],
    queryFn: async (): Promise<PaginatedResponse<Review>> => {
      const response = await apiClient.get<ApiResponse<Review[]> & { pagination: PaginationInfo }>(
        '/api/v1/pms/my/reviews?limit=100'
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Review[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || { page: 1, limit: 100, total: 0, totalPages: 0 },
      };
    },
  });

  // Update goal progress mutation
  const updateProgressMutation = useMutation({
    mutationFn: async ({ goalId, progress }: { goalId: string; progress: number }) => {
      const response = await apiClient.patch<ApiResponse<Goal>>(`/api/v1/pms/my/goals/${goalId}/progress`, {
        progress,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pms', 'myGoals'] });
      setIsUpdateProgressModalOpen(false);
      setSelectedGoal(null);
    },
  });

  const handleUpdateProgress = (goal: Goal) => {
    setSelectedGoal(goal);
    setProgressValue(goal.progress);
    setIsUpdateProgressModalOpen(true);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getCycleName = (goal: Goal | Review) => {
    if (typeof goal.cycleId === 'object') {
      return goal.cycleId.name;
    }
    return 'N/A';
  };

  const getStatusBadgeVariant = (status: string) => {
    if (status === 'completed' || status === 'finalized') return 'active' as const;
    if (status === 'in-progress' || status === 'manager-submitted') return 'info' as const;
    if (status === 'self-submitted') return 'warning' as const;
    return 'error' as const;
  };

  const goals = goalsData?.data || [];
  const reviews = reviewsData?.data || [];

  const goalsColumns = [
    {
      header: 'Title',
      accessor: (goal: Goal) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{goal.title}</div>
          {goal.description && (
            <div className="text-xs text-gray-500 truncate">{goal.description}</div>
          )}
        </div>
      ),
    },
    {
      header: 'Cycle',
      accessor: (goal: Goal) => <span className="text-sm text-gray-900">{getCycleName(goal)}</span>,
    },
    {
      header: 'Progress',
      accessor: (goal: Goal) => (
        <div>
          <div className="flex items-center gap-2">
            <div className="flex-1 bg-gray-200 rounded-full h-2">
              <div
                className="bg-primary-600 h-2 rounded-full transition-all"
                style={{ width: `${goal.progress}%` }}
              />
            </div>
            <span className="text-sm font-medium text-gray-900">{goal.progress}%</span>
          </div>
        </div>
      ),
    },
    {
      header: 'Due',
      accessor: (goal: Goal) => <span className="text-sm text-gray-600">{formatDate(goal.endDate)}</span>,
    },
    {
      header: 'Status',
      accessor: (goal: Goal) => (
        <StatusBadge
          status={goal.status.replace('-', ' ').charAt(0).toUpperCase() + goal.status.replace('-', ' ').slice(1)}
          variant={getStatusBadgeVariant(goal.status)}
        />
      ),
    },
    {
      header: 'Actions',
      accessor: (goal: Goal) => (
        <button
          onClick={() => handleUpdateProgress(goal)}
          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          Update progress
        </button>
      ),
    },
  ];

  const reviewsColumns = [
    {
      header: 'Cycle',
      accessor: (review: Review) => <span className="text-sm font-medium text-gray-900">{getCycleName(review)}</span>,
    },
    {
      header: 'Status',
      accessor: (review: Review) => (
        <StatusBadge
          status={review.status.replace('-', ' ').charAt(0).toUpperCase() + review.status.replace('-', ' ').slice(1)}
          variant={getStatusBadgeVariant(review.status)}
        />
      ),
    },
    {
      header: 'Overall Rating',
      accessor: (review: Review) => (
        <span className="text-sm font-medium text-gray-900">
          {review.overallRating ? `${review.overallRating}/10` : 'Not rated'}
        </span>
      ),
    },
    {
      header: 'Last Updated',
      accessor: (review: Review) => (
        <span className="text-sm text-gray-600">{formatDate(review.updatedAt)}</span>
      ),
    },
    {
      header: 'Actions',
      accessor: (review: Review) => (
        <button
          onClick={() => {
            // Navigate to self-review form or review detail
            if (review.status === 'not-started') {
              // TODO: Navigate to self-review form
              alert('Self-review form coming soon');
            } else {
              navigate(`/employee/performance/reviews/${review._id}`);
            }
          }}
          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          {review.status === 'not-started' ? 'Start review' : 'View review'}
        </button>
      ),
    },
  ];

  return (
    <PageShell title="My Performance">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">My Performance</h1>
          <p className="text-sm text-gray-600">View and manage your goals and reviews</p>
        </div>

        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <Tabs
              tabs={[
                { id: 'goals', label: 'My Goals' },
                { id: 'reviews', label: 'My Reviews' },
              ]}
              activeTab={activeTab}
              onTabChange={(tab) => setActiveTab(tab as any)}
            />
          </div>

          {activeTab === 'goals' ? (
            goalsLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <DataTable
                columns={goalsColumns}
                data={goals}
                emptyMessage="No goals found"
              />
            )
          ) : reviewsLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner size="lg" />
            </div>
          ) : (
            <DataTable
              columns={reviewsColumns}
              data={reviews}
              emptyMessage="No reviews found"
            />
          )}
        </div>
      </div>

      {/* Update Progress Modal */}
      <Modal
        isOpen={isUpdateProgressModalOpen}
        onClose={() => {
          setIsUpdateProgressModalOpen(false);
          setSelectedGoal(null);
        }}
        title="Update Goal Progress"
      >
        {selectedGoal && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Goal</label>
              <p className="text-sm text-gray-900">{selectedGoal.title}</p>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Progress (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={progressValue}
                onChange={(e) => setProgressValue(parseInt(e.target.value, 10) || 0)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md"
              />
              <div className="mt-2">
                <div className="flex items-center gap-2">
                  <div className="flex-1 bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-primary-600 h-2 rounded-full transition-all"
                      style={{ width: `${progressValue}%` }}
                    />
                  </div>
                  <span className="text-sm font-medium text-gray-900">{progressValue}%</span>
                </div>
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6">
              <button
                onClick={() => {
                  setIsUpdateProgressModalOpen(false);
                  setSelectedGoal(null);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => {
                  updateProgressMutation.mutate({ goalId: selectedGoal._id, progress: progressValue });
                }}
                disabled={updateProgressMutation.isPending}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
              >
                {updateProgressMutation.isPending ? 'Updating...' : 'Update Progress'}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}

