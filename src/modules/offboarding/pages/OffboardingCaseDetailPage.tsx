import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import type { OffboardingCase, OffboardingTask, TaskStatus } from '../../../shared/types/offboarding';
import { format } from 'date-fns';

export default function OffboardingCaseDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const [selectedTask, setSelectedTask] = useState<OffboardingTask | null>(null);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [newComment, setNewComment] = useState('');

  const { data: caseData, isLoading, isError, error } = useQuery<OffboardingCase>({
    queryKey: ['offboarding', 'case', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${id}`);
      return response.data.data;
    },
    enabled: !!id,
  });

  const { data: tasksData } = useQuery<{ data: OffboardingTask[] }>({
    queryKey: ['offboarding', 'tasks', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<OffboardingTask[]>>(`/api/v1/offboarding/tasks/my?caseId=${id}`);
      return { data: response.data.data || [] };
    },
    enabled: !!id,
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, status, comments }: { taskId: string; status: TaskStatus; comments?: string[] }) => {
      const response = await apiClient.patch<ApiResponse<OffboardingTask>>(`/api/v1/offboarding/tasks/${taskId}`, {
        status,
        comments,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'tasks', id] });
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'case', id] });
    },
  });

  const updateCaseStatusMutation = useMutation({
    mutationFn: async ({ caseId, status }: { caseId: string; status: string }) => {
      const response = await apiClient.patch<ApiResponse<OffboardingCase>>(`/api/v1/offboarding/cases/${caseId}`, {
        status,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'case', id] });
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'cases'] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({ taskId, comment }: { taskId: string; comment: string }) => {
      const response = await apiClient.post<ApiResponse<OffboardingTask>>(`/api/v1/offboarding/tasks/${taskId}/comments`, {
        comment,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'tasks', id] });
      setCommentModalOpen(false);
      setNewComment('');
      setSelectedTask(null);
    },
  });

  const tasks = tasksData?.data || [];
  const tasksByOwner = tasks.reduce((acc, task) => {
    if (!acc[task.ownerType]) {
      acc[task.ownerType] = [];
    }
    acc[task.ownerType].push(task);
    return acc;
  }, {} as Record<string, OffboardingTask[]>);

  const completedTasks = tasks.filter((t) => t.status === 'completed' || t.status === 'skipped').length;
  const pendingTasks = tasks.filter((t) => t.status === 'pending').length;
  const overdueTasks = tasks.filter((t) => t.status !== 'completed' && t.status !== 'skipped' && new Date(t.dueDate) < new Date()).length;

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'completed':
        return 'active';
      case 'in-progress':
        return 'info';
      case 'pending':
        return 'warning';
      case 'skipped':
      case 'cancelled':
        return 'error';
      default:
        return 'info';
    }
  };

  if (isLoading) {
    return (
      <PageShell title="Offboarding Case" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError || !caseData) {
    return (
      <PageShell title="Offboarding Case" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load offboarding case'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  const employee = typeof caseData.employeeId === 'object' ? caseData.employeeId : null;
  const allTasksComplete = tasks.length > 0 && completedTasks === tasks.length;

  return (
    <PageShell
      title={`Offboarding: ${employee ? `${employee.firstName} ${employee.lastName}` : 'Case'}`}
      headerActions={
        <>
          {allTasksComplete && caseData.status !== 'completed' && (
            <button
              onClick={() => {
                if (window.confirm('Mark this case as completed?')) {
                  updateCaseStatusMutation.mutate({ caseId: caseData._id, status: 'completed' });
                }
              }}
              className="px-4 py-2 bg-green-600 text-white rounded-md hover:bg-green-700"
            >
              Mark Completed
            </button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {/* Header Summary */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Employee</h3>
              <p className="text-lg font-semibold text-gray-900">
                {employee ? `${employee.firstName} ${employee.lastName}` : 'N/A'}
              </p>
              {employee && (
                <div className="mt-2 text-sm text-gray-600">
                  <p>Code: {employee.employeeCode}</p>
                  <p>Reason: {caseData.reason}</p>
                  <p>Last Working Day: {format(new Date(caseData.lastWorkingDay), 'MMM dd, yyyy')}</p>
                </div>
              )}
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Case Details</h3>
              <div className="mt-2">
                <StatusBadge status={caseData.status} variant={getStatusVariant(caseData.status)} />
              </div>
            </div>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          <InfoCard title="Total Tasks" className="bg-white">
            <p className="text-2xl font-semibold text-gray-900">{tasks.length}</p>
          </InfoCard>
          <InfoCard title="Completed" className="bg-white">
            <p className="text-2xl font-semibold text-green-600">{completedTasks}</p>
          </InfoCard>
          <InfoCard title="Pending" className="bg-white">
            <p className="text-2xl font-semibold text-yellow-600">{pendingTasks}</p>
          </InfoCard>
          <InfoCard title="Overdue" className="bg-white">
            <p className="text-2xl font-semibold text-red-600">{overdueTasks}</p>
          </InfoCard>
        </div>

        {/* Tasks by Owner */}
        <div className="space-y-6">
          {Object.entries(tasksByOwner).map(([ownerType, ownerTasks]) => (
            <InfoCard key={ownerType} title={ownerType} className="bg-white">
              <div className="space-y-4">
                {ownerTasks.map((task) => (
                  <div key={task._id} className="border-b border-gray-200 pb-4 last:border-0">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-3 mb-2">
                          <h4 className="font-medium text-gray-900">{task.title}</h4>
                          <StatusBadge status={task.status} variant={getStatusVariant(task.status)} />
                        </div>
                        <div className="text-sm text-gray-600 space-y-1">
                          <p>Due: {format(new Date(task.dueDate), 'MMM dd, yyyy')}</p>
                          {task.assigneeUserId && (
                            <p>
                              Assignee:{' '}
                              {typeof task.assigneeUserId === 'object' ? task.assigneeUserId.email : 'N/A'}
                            </p>
                          )}
                          {task.comments && task.comments.length > 0 && (
                            <p>Comments: {task.comments.length}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex gap-2">
                        {task.status !== 'completed' && task.status !== 'skipped' && (
                          <>
                            <button
                              onClick={() => {
                                updateTaskStatusMutation.mutate({
                                  taskId: task._id,
                                  status: task.status === 'pending' ? 'in-progress' : 'completed',
                                });
                              }}
                              className="px-3 py-1 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
                            >
                              {task.status === 'pending' ? 'Start' : 'Complete'}
                            </button>
                            <button
                              onClick={() => {
                                setSelectedTask(task);
                                setCommentModalOpen(true);
                              }}
                              className="px-3 py-1 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                            >
                              Comment
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </InfoCard>
          ))}
        </div>

        {/* Notes */}
        {caseData.notes && (
          <InfoCard title="Notes" className="bg-white">
            <p className="text-gray-700 whitespace-pre-wrap">{caseData.notes}</p>
          </InfoCard>
        )}
      </div>

      {/* Comment Modal */}
      <Modal
        isOpen={commentModalOpen}
        onClose={() => {
          setCommentModalOpen(false);
          setNewComment('');
          setSelectedTask(null);
        }}
        title="Add Comment"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Comment</label>
            <textarea
              value={newComment}
              onChange={(e) => setNewComment(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Enter your comment..."
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setCommentModalOpen(false);
                setNewComment('');
                setSelectedTask(null);
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (selectedTask && newComment.trim()) {
                  addCommentMutation.mutate({ taskId: selectedTask._id, comment: newComment });
                }
              }}
              disabled={!newComment.trim() || addCommentMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Add Comment
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

