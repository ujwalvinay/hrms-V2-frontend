import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Tabs } from '../../../shared/components/Tabs';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import type { OnboardingInstance, OnboardingTask, TaskStatus } from '../../../shared/types/onboarding';
import { format } from 'date-fns';
import { clsx } from 'clsx';

export default function OnboardingInstanceDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'tasks' | 'info'>('tasks');
  const [selectedTask, setSelectedTask] = useState<OnboardingTask | null>(null);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [newComment, setNewComment] = useState('');

  const { data: instance, isLoading, isError, error } = useQuery<OnboardingInstance>({
    queryKey: ['onboarding', 'instance', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<OnboardingInstance>>(`/api/v1/onboarding/instances/${id}`);
      return response.data.data;
    },
    enabled: !!id,
  });

  const { data: tasksData } = useQuery<{ data: OnboardingTask[] }>({
    queryKey: ['onboarding', 'tasks', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<OnboardingTask[]>>(`/api/v1/onboarding/tasks/my?instanceId=${id}`);
      return { data: response.data.data || [] };
    },
    enabled: !!id,
  });

  const updateTaskStatusMutation = useMutation({
    mutationFn: async ({ taskId, status, comments }: { taskId: string; status: TaskStatus; comments?: string[] }) => {
      const response = await apiClient.patch<ApiResponse<OnboardingTask>>(`/api/v1/onboarding/tasks/${taskId}`, {
        status,
        comments,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'tasks', id] });
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'instance', id] });
    },
  });

  const addCommentMutation = useMutation({
    mutationFn: async ({ taskId, comment }: { taskId: string; comment: string }) => {
      const response = await apiClient.post<ApiResponse<OnboardingTask>>(`/api/v1/onboarding/tasks/${taskId}/comments`, {
        comment,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'tasks', id] });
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
  }, {} as Record<string, OnboardingTask[]>);

  const getStatusVariant = (status: string) => {
    switch (status) {
      case 'completed':
        return 'active';
      case 'in-progress':
        return 'info';
      case 'pending':
        return 'warning';
      case 'skipped':
        return 'error';
      default:
        return 'info';
    }
  };

  const getProgress = () => {
    if (tasks.length === 0) return 0;
    const completed = tasks.filter((t) => t.status === 'completed' || t.status === 'skipped').length;
    return Math.round((completed / tasks.length) * 100);
  };

  if (isLoading) {
    return (
      <PageShell title="Onboarding Instance" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError || !instance) {
    return (
      <PageShell title="Onboarding Instance" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load onboarding instance'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  const employee = typeof instance.employeeId === 'object' ? instance.employeeId : null;
  const template = typeof instance.templateId === 'object' ? instance.templateId : null;

  return (
    <PageShell
      title={`Onboarding: ${employee ? `${employee.firstName} ${employee.lastName}` : 'Instance'}`}
      headerActions={<></>}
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
                  {employee.department && (
                    <p>Department: {typeof employee.department === 'object' ? employee.department.name : 'N/A'}</p>
                  )}
                </div>
              )}
            </div>
            <div>
              <h3 className="text-sm font-medium text-gray-500 mb-2">Details</h3>
              <p className="text-sm text-gray-900">
                <span className="font-medium">Template:</span> {template?.name || 'Custom'}
              </p>
              <p className="text-sm text-gray-900">
                <span className="font-medium">Start Date:</span> {format(new Date(instance.startDate), 'MMM dd, yyyy')}
              </p>
              <div className="mt-2">
                <StatusBadge status={instance.status} variant={getStatusVariant(instance.status)} />
              </div>
            </div>
          </div>
          <div className="mt-6">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm font-medium text-gray-700">Progress</span>
              <span className="text-sm text-gray-600">{getProgress()}%</span>
            </div>
            <div className="w-full bg-gray-200 rounded-full h-2">
              <div className="bg-primary-600 h-2 rounded-full transition-all" style={{ width: `${getProgress()}%` }}></div>
            </div>
          </div>
        </div>

        <Tabs
          tabs={[
            { id: 'tasks', label: 'Tasks' },
            { id: 'info', label: 'Info / Notes' },
          ]}
          activeTab={activeTab}
          onTabChange={(id) => setActiveTab(id as any)}
        />

        {activeTab === 'tasks' && (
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
        )}

        {activeTab === 'info' && (
          <InfoCard title="Notes" className="bg-white">
            <p className="text-gray-700 whitespace-pre-wrap">{instance.notes || 'No notes available.'}</p>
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

