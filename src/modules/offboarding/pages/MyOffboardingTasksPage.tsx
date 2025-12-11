import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import type { OffboardingTask, TaskStatus } from '../../../shared/types/offboarding';
import { format } from 'date-fns';

export default function MyOffboardingTasksPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'in-progress' | 'completed'>('all');
  const [ownerTypeFilter, setOwnerTypeFilter] = useState<string>('all');
  const [selectedTask, setSelectedTask] = useState<OffboardingTask | null>(null);
  const [commentModalOpen, setCommentModalOpen] = useState(false);
  const [newComment, setNewComment] = useState('');

  const queryParams: any = {};
  if (statusFilter !== 'all') {
    queryParams.status = statusFilter;
  }

  const { data, isLoading, isError, error } = useQuery<{ data: OffboardingTask[] }>({
    queryKey: ['offboarding', 'tasks', 'my', queryParams],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (queryParams.status) params.append('status', queryParams.status);

      const response = await apiClient.get<ApiResponse<OffboardingTask[]>>(
        `/api/v1/offboarding/tasks/my?${params.toString()}`
      );
      return { data: response.data.data || [] };
    },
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
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'tasks', 'my'] });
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
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'tasks', 'my'] });
      setCommentModalOpen(false);
      setNewComment('');
      setSelectedTask(null);
    },
  });

  const tasks = (data?.data || []).filter((task) => ownerTypeFilter === 'all' || task.ownerType === ownerTypeFilter);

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

  const getEmployeeName = (task: OffboardingTask) => {
    const caseData = typeof task.caseId === 'object' ? task.caseId : null;
    const employee = caseData && typeof caseData.employeeId === 'object' ? caseData.employeeId : null;
    return employee ? `${employee.firstName} ${employee.lastName}` : 'N/A';
  };

  const columns = [
    {
      header: 'Title',
      accessor: (row: OffboardingTask) => row.title,
    },
    {
      header: 'Employee',
      accessor: (row: OffboardingTask) => getEmployeeName(row),
    },
    {
      header: 'Due Date',
      accessor: (row: OffboardingTask) => format(new Date(row.dueDate), 'MMM dd, yyyy'),
    },
    {
      header: 'Owner Type',
      accessor: (row: OffboardingTask) => row.ownerType,
    },
    {
      header: 'Status',
      accessor: (row: OffboardingTask) => <StatusBadge status={row.status} variant={getStatusVariant(row.status)} />,
    },
    {
      header: 'Actions',
      accessor: (row: OffboardingTask) => (
        <div className="flex gap-2">
          {row.status !== 'completed' && row.status !== 'skipped' && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  updateTaskStatusMutation.mutate({
                    taskId: row._id,
                    status: row.status === 'pending' ? 'in-progress' : 'completed',
                  });
                }}
                className="text-primary-600 hover:text-primary-700 text-sm"
              >
                {row.status === 'pending' ? 'Start' : 'Complete'}
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setSelectedTask(row);
                  setCommentModalOpen(true);
                }}
                className="text-gray-600 hover:text-gray-700 text-sm"
              >
                Comment
              </button>
            </>
          )}
          <button
            onClick={(e) => {
              e.stopPropagation();
              const caseData = typeof row.caseId === 'object' ? row.caseId : null;
              if (caseData) {
                navigate(`/admin/offboarding/cases/${caseData._id}`);
              }
            }}
            className="text-primary-600 hover:text-primary-700 text-sm"
          >
            View Case
          </button>
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <PageShell title="My Offboarding Tasks" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="My Offboarding Tasks" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load tasks'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell title="My Offboarding Tasks" headerActions={<></>}>
      <div className="space-y-6">
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">All</option>
                <option value="pending">Pending</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Owner Type</label>
              <select
                value={ownerTypeFilter}
                onChange={(e) => setOwnerTypeFilter(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">All</option>
                <option value="HR">HR</option>
                <option value="MANAGER">Manager</option>
                <option value="IT">IT</option>
                <option value="FINANCE">Finance</option>
                <option value="EMPLOYEE">Employee</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <DataTable columns={columns} data={tasks} emptyMessage="No tasks found" />
        </div>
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

