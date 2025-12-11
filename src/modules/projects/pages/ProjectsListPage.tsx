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
import type { Project, ProjectStatus } from '../../../shared/types/projects';
import { format } from 'date-fns';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { useDepartments } from '../../../shared/hooks/useDepartments';

export default function ProjectsListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const { data: departmentsData = [] } = useDepartments();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | 'all'>('all');
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    clientName: '',
    departmentId: '',
    startDate: '',
    endDate: '',
    status: 'planned' as ProjectStatus,
    description: '',
  });

  const queryParams: any = {};
  if (statusFilter !== 'all') {
    queryParams.status = statusFilter;
  }

  const { data, isLoading, isError, error } = useQuery<{ data: Project[] }>({
    queryKey: ['projects', queryParams],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (queryParams.status) params.append('status', queryParams.status);

      const response = await apiClient.get<ApiResponse<Project[]>>(`/api/v1/projects?${params.toString()}`);
      return { data: response.data.data || [] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post<ApiResponse<Project>>('/api/v1/projects', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      setIsModalOpen(false);
      window.alert('Project created successfully');
      setFormData({
        name: '',
        code: '',
        clientName: '',
        departmentId: '',
        startDate: '',
        endDate: '',
        status: 'planned',
        description: '',
      });
    },
  });

  const canManageProjects =
    hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('project', 'manage');

  const getStatusVariant = (status: ProjectStatus) => {
    switch (status) {
      case 'active':
        return 'active';
      case 'completed':
        return 'active';
      case 'planned':
        return 'info';
      case 'on-hold':
        return 'warning';
      case 'cancelled':
        return 'error';
      default:
        return 'info';
    }
  };

  const columns = [
    {
      header: 'Code',
      accessor: (row: Project) => row.code,
    },
    {
      header: 'Name',
      accessor: (row: Project) => row.name,
    },
    {
      header: 'Client',
      accessor: (row: Project) => row.clientName || 'N/A',
    },
    {
      header: 'Department',
      accessor: (row: Project) => {
        const dept = typeof row.departmentId === 'object' ? row.departmentId?.name : 'N/A';
        return dept || 'N/A';
      },
    },
    {
      header: 'Start Date',
      accessor: (row: Project) => (row.startDate ? format(new Date(row.startDate), 'MMM dd, yyyy') : 'N/A'),
    },
    {
      header: 'End Date',
      accessor: (row: Project) => (row.endDate ? format(new Date(row.endDate), 'MMM dd, yyyy') : 'N/A'),
    },
    {
      header: 'Status',
      accessor: (row: Project) => <StatusBadge status={row.status} variant={getStatusVariant(row.status)} />,
    },
    {
      header: 'Actions',
      accessor: (row: Project) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/projects/${row._id}`);
          }}
          className="text-primary-600 hover:text-primary-700 text-sm font-medium"
        >
          View
        </button>
      ),
    },
  ];

  if (isLoading) {
    return (
      <PageShell title="Projects" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Projects" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load projects'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Projects"
      headerActions={
        canManageProjects ? (
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
        >
          New Project
        </button>
        ) : (
          <></>
        )
      }
    >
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
                <option value="planned">Planned</option>
                <option value="active">Active</option>
                <option value="on-hold">On Hold</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <DataTable
            columns={columns}
            data={data?.data || []}
            onRowClick={(row) => navigate(`/admin/projects/${row._id}`)}
            emptyMessage="No projects found"
          />
        </div>
      </div>

      {/* Create Project Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Project">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
            <input
              type="text"
              value={formData.code}
              onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Client Name</label>
            <input
              type="text"
              value={formData.clientName}
              onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
            <select
              value={formData.departmentId}
              onChange={(e) => setFormData({ ...formData, departmentId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select Department</option>
              {(departmentsData || []).map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
              <input
                type="date"
                value={formData.startDate}
                onChange={(e) => setFormData({ ...formData, startDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
              <input
                type="date"
                value={formData.endDate}
                onChange={(e) => setFormData({ ...formData, endDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={formData.status}
              onChange={(e) => setFormData({ ...formData, status: e.target.value as ProjectStatus })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="planned">Planned</option>
              <option value="active">Active</option>
              <option value="on-hold">On Hold</option>
              <option value="completed">Completed</option>
              <option value="cancelled">Cancelled</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (formData.name && formData.code) {
                  createMutation.mutate({
                    name: formData.name,
                    code: formData.code,
                    clientName: formData.clientName || undefined,
                    departmentId: formData.departmentId || undefined,
                    startDate: formData.startDate ? new Date(formData.startDate).toISOString() : undefined,
                    endDate: formData.endDate ? new Date(formData.endDate).toISOString() : undefined,
                    status: formData.status,
                    description: formData.description || undefined,
                  });
                }
              }}
              disabled={!formData.name || !formData.code || createMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Create Project
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

