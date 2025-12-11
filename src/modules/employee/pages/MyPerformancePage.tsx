import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Tabs } from '../../../shared/components/Tabs';
import { useAuth } from '../../../shared/hooks/useAuth';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { ProfilePerformanceTab } from '../profile/ProfilePerformanceTab';
import { fetchMyGoals, fetchMyReviews, fetchMyTasks, updateGoalProgress, submitPmsTask, type PmsTask } from '../../pms/api';
import type { Goal, Review } from '../../../shared/types/pms';
import { fetchFirstEmployeeByEmail } from '../../employees/api';

export default function MyPerformancePage() {
  const { currentUser } = useAuth();
  const employeeId = currentUser?.employeeId || null;
  const userEmail = currentUser?.email || '';
  const [activeTab, setActiveTab] = useState<'overview' | 'goals' | 'reviews' | 'tasks'>('overview');
  const [progressGoalId, setProgressGoalId] = useState<string | null>(null);
  const [progressValue, setProgressValue] = useState<number>(0);
  const [taskModal, setTaskModal] = useState<{ id: string | null; comment: string; rating?: number }>({
    id: null,
    comment: '',
    rating: undefined,
  });

  const queryClient = useQueryClient();

  // Fallback lookup if employeeId missing
  const {
    data: employeeByEmail,
    isLoading: searchingByEmail,
    isError: searchError,
    error: searchErr,
  } = useQuery({
    queryKey: ['employee', 'self', 'performance', 'by-email', userEmail],
    queryFn: () => fetchFirstEmployeeByEmail(userEmail),
    enabled: !employeeId && !!userEmail,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedEmployeeId = employeeId || employeeByEmail?._id || null;

  const {
    data: goals = [],
    isLoading: goalsLoading,
    isError: goalsError,
    error: goalsErr,
    refetch: refetchGoals,
  } = useQuery<Goal[]>({
    queryKey: ['pms', 'my', 'goals', resolvedEmployeeId],
    enabled: !!resolvedEmployeeId && (activeTab === 'overview' || activeTab === 'goals'),
    queryFn: () => fetchMyGoals({ employeeId: resolvedEmployeeId || undefined, status: 'all', page: 1, limit: 50 }),
  });

  const {
    data: reviews = [],
    isLoading: reviewsLoading,
    isError: reviewsError,
    error: reviewsErr,
    refetch: refetchReviews,
  } = useQuery<Review[]>({
    queryKey: ['pms', 'my', 'reviews', resolvedEmployeeId],
    enabled: !!resolvedEmployeeId && (activeTab === 'overview' || activeTab === 'reviews'),
    queryFn: () => fetchMyReviews({ employeeId: resolvedEmployeeId || undefined, status: 'all' }),
  });

  const {
    data: tasks = [],
    isLoading: tasksLoading,
    isError: tasksError,
    error: tasksErr,
    refetch: refetchTasks,
  } = useQuery<PmsTask[]>({
    queryKey: ['pms', 'my', 'tasks'],
    enabled: activeTab === 'overview' || activeTab === 'tasks',
    queryFn: () => fetchMyTasks(),
  });

  const progressMutation = useMutation({
    mutationFn: ({ goalId, progress }: { goalId: string; progress: number }) => updateGoalProgress(goalId, progress),
    onSuccess: () => {
      setProgressGoalId(null);
      queryClient.invalidateQueries({ queryKey: ['pms', 'my', 'goals'] });
    },
  });

  const taskSubmitMutation = useMutation({
    mutationFn: ({ taskId, comment, rating }: { taskId: string; comment?: string; rating?: number }) =>
      submitPmsTask(taskId, { comment, rating }),
    onSuccess: () => {
      setTaskModal({ id: null, comment: '', rating: undefined });
      queryClient.invalidateQueries({ queryKey: ['pms', 'my', 'tasks'] });
      queryClient.invalidateQueries({ queryKey: ['pms', 'my', 'reviews'] });
    },
  });

  if (!resolvedEmployeeId) {
    return (
      <div className="p-6">
        {searchingByEmail ? (
          <div className="flex items-center gap-2 text-gray-700">
            <Spinner size="sm" />
            <span>Looking up your employee record...</span>
          </div>
        ) : searchError ? (
          <ErrorState message={(searchErr as Error)?.message || 'Failed to find your employee record.'} />
        ) : (
          <ErrorState message="Your account is not linked to an employee record." />
        )}
      </div>
    );
  }

  const overviewLoading = goalsLoading || reviewsLoading || tasksLoading || searchingByEmail;
  const overviewError = goalsError || reviewsError || tasksError;

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'goals', label: 'Goals' },
    { id: 'reviews', label: 'Reviews' },
    { id: 'tasks', label: 'Feedback tasks' },
  ];

  const goalsOnTrack = goals.filter((g) => g.status === 'in-progress' || g.status === 'on-track').length;
  const latestRating = reviews.find((r) => r.overallRating)?.overallRating;
  const pendingTasks = tasks.filter((t) => t.status === 'pending').length;

  const formatDate = (date?: string) =>
    date ? new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

  const renderGoalsTable = () => (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-gray-900">Goals</h3>
      </div>
      <div className="p-4">
        {goals.length === 0 ? (
          <div className="text-sm text-gray-500">No goals assigned.</div>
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
                  <th className="px-4 py-2 text-left text-gray-600">Actions</th>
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
                    <td className="px-4 py-2 text-gray-800">
                      {progressGoalId === goal._id ? (
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={progressValue}
                            onChange={(e) => setProgressValue(Number(e.target.value))}
                            className="w-20 px-2 py-1 border border-gray-300 rounded"
                          />
                          <button
                            onClick={() => progressMutation.mutate({ goalId: goal._id, progress: progressValue })}
                            className="text-sm text-primary-600 hover:text-primary-700"
                            disabled={progressMutation.isPending}
                          >
                            Save
                          </button>
                          <button
                            onClick={() => setProgressGoalId(null)}
                            className="text-sm text-gray-500 hover:text-gray-700"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          onClick={() => {
                            setProgressGoalId(goal._id);
                            setProgressValue(goal.progress ?? 0);
                          }}
                          className="text-sm text-primary-600 hover:text-primary-700"
                        >
                          Update progress
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  const renderReviewsTable = () => (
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
  );

  const renderTasksTable = () => (
    <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
      <div className="px-4 py-3 border-b border-gray-200">
        <h3 className="text-sm font-semibold text-gray-900">Feedback / Assessments</h3>
      </div>
      <div className="p-4">
        {tasks.length === 0 ? (
          <div className="text-sm text-gray-500">No tasks assigned.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Type</th>
                  <th className="px-4 py-2 text-left text-gray-600">Subject</th>
                  <th className="px-4 py-2 text-left text-gray-600">Cycle</th>
                  <th className="px-4 py-2 text-left text-gray-600">Due</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                  <th className="px-4 py-2 text-left text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {tasks.map((task) => (
                  <tr key={task._id}>
                    <td className="px-4 py-2 text-gray-800">{task.type}</td>
                    <td className="px-4 py-2 text-gray-800">{task.subject || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{task.cycleName || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{formatDate(task.dueDate)}</td>
                    <td className="px-4 py-2 text-gray-800">{task.status}</td>
                    <td className="px-4 py-2 text-gray-800">
                      {task.status === 'pending' ? (
                        <button
                          onClick={() => setTaskModal({ id: task._id, comment: '', rating: undefined })}
                          className="text-sm text-primary-600 hover:text-primary-700"
                        >
                          Start
                        </button>
                      ) : (
                        <span className="text-xs text-gray-500">View</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Performance</h1>
          <p className="text-sm text-gray-600">View your goals, reviews and complete your assessments.</p>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={(t) => setActiveTab(t as any)} />
      </div>

      {activeTab === 'overview' && (
        overviewLoading ? (
          <div className="p-6 flex justify-center"><Spinner size="md" /></div>
        ) : overviewError ? (
          <ErrorState
            message={(goalsErr as Error)?.message || (reviewsErr as Error)?.message || (tasksErr as Error)?.message || 'Failed to load performance data.'}
            onRetry={() => {
              refetchGoals();
              refetchReviews();
              refetchTasks();
            }}
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
            <InfoCard title="Active goals" className="p-4">
              <div className="text-lg font-semibold text-gray-900">{goalsOnTrack}/{goals.length}</div>
            </InfoCard>
            <InfoCard title="Latest rating" className="p-4">
              <div className="text-lg font-semibold text-gray-900">{latestRating ?? '—'}</div>
            </InfoCard>
            <InfoCard title="Pending tasks" className="p-4">
              <div className="text-lg font-semibold text-gray-900">{pendingTasks}</div>
            </InfoCard>
            <InfoCard title="Total reviews" className="p-4">
              <div className="text-lg font-semibold text-gray-900">{reviews.length}</div>
            </InfoCard>
          </div>
        )
      )}

      {activeTab === 'goals' && (goalsLoading ? <div className="p-4 flex justify-center"><Spinner size="md" /></div> : goalsError ? (
        <ErrorState message={(goalsErr as Error)?.message || 'Failed to load goals.'} onRetry={() => refetchGoals()} />
      ) : renderGoalsTable())}

      {activeTab === 'reviews' && (reviewsLoading ? <div className="p-4 flex justify-center"><Spinner size="md" /></div> : reviewsError ? (
        <ErrorState message={(reviewsErr as Error)?.message || 'Failed to load reviews.'} onRetry={() => refetchReviews()} />
      ) : renderReviewsTable())}

      {activeTab === 'tasks' && (tasksLoading ? <div className="p-4 flex justify-center"><Spinner size="md" /></div> : tasksError ? (
        <ErrorState message={(tasksErr as Error)?.message || 'Failed to load tasks.'} onRetry={() => refetchTasks()} />
      ) : renderTasksTable())}

      {/* Task modal (simple submit) */}
      {taskModal.id && (
        <div className="fixed inset-0 bg-black/30 flex items-center justify-center z-40">
          <div className="bg-white rounded-lg shadow-lg max-w-md w-full p-6 space-y-4">
            <h3 className="text-lg font-semibold text-gray-900">Submit feedback</h3>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
              <textarea
                value={taskModal.comment}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, comment: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Rating (optional)</label>
              <input
                type="number"
                min={1}
                max={10}
                value={taskModal.rating ?? ''}
                onChange={(e) => setTaskModal((prev) => ({ ...prev, rating: e.target.value ? Number(e.target.value) : undefined }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="1-10"
              />
            </div>
            {taskSubmitMutation.isError && (
              <div className="text-sm text-red-600">
                {(taskSubmitMutation.error as Error)?.message || 'Failed to submit task.'}
              </div>
            )}
            <div className="flex justify-end gap-2">
              <button
                onClick={() => setTaskModal({ id: null, comment: '', rating: undefined })}
                className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => taskSubmitMutation.mutate({ taskId: taskModal.id!, comment: taskModal.comment, rating: taskModal.rating })}
                disabled={taskSubmitMutation.isPending}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
              >
                {taskSubmitMutation.isPending ? 'Submitting...' : 'Submit'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

