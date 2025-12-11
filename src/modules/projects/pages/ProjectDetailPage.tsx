import { useEffect, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Tabs } from '../../../shared/components/Tabs';
import { DataTable } from '../../../shared/components/DataTable';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import type { Project, ProjectAssignment, ProjectStatus } from '../../../shared/types/projects';
import { format } from 'date-fns';
import { usePermissions } from '../../../shared/hooks/usePermissions';

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [activeTab, setActiveTab] = useState<'details' | 'assignments'>('details');
  const [isAssignmentModalOpen, setIsAssignmentModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<ProjectAssignment | null>(null);
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [formData, setFormData] = useState({
    employeeId: '',
    role: '',
    allocationPercent: 0,
    startDate: '',
    endDate: '',
    isPrimary: false,
  });
  const [updateFormData, setUpdateFormData] = useState({
    name: '',
    code: '',
    clientName: '',
    departmentId: '',
    startDate: '',
    endDate: '',
    status: 'planned' as ProjectStatus,
    description: '',
  });
  const canManageProjects =
    hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('project', 'manage');

  const { data: project, isLoading, isError, error } = useQuery<Project>({
    queryKey: ['projects', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Project>>(`/api/v1/projects/${id}`);
      return response.data.data;
    },
    enabled: !!id,
  });

  // Sync form when project data changes
  useEffect(() => {
    if (!project) return;
      setUpdateFormData({
      name: project.name,
      code: project.code,
      clientName: project.clientName || '',
      departmentId: typeof project.departmentId === 'object' ? project.departmentId?._id || '' : project.departmentId || '',
      startDate: project.startDate ? format(new Date(project.startDate), 'yyyy-MM-dd') : '',
      endDate: project.endDate ? format(new Date(project.endDate), 'yyyy-MM-dd') : '',
      status: project.status,
      description: project.description || '',
      });
  }, [project]);

  const { data: assignmentsData } = useQuery<{ data: ProjectAssignment[] }>({
    queryKey: ['projects', id, 'assignments'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<ProjectAssignment[]>>(
        `/api/v1/projects/${id}/assignments`
      );
      return { data: response.data.data || [] };
    },
    enabled: !!id,
  });

  const { data: employeesData = [], isLoading: loadingEmployees } = useQuery<
    Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>
  >({
    queryKey: ['employees', 'search', employeeSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (employeeSearch) params.append('search', employeeSearch);
      params.append('limit', '20');
      const response = await apiClient.get<
        ApiResponse<Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>>
      >(`/api/v1/employees?${params.toString()}`);
      return response.data.data || [];
    },
    enabled: isAssignmentModalOpen,
  });

  const { data: departmentsData } = useQuery<Array<{ _id: string; name: string; code?: string }>>({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<{ _id: string; name: string; code?: string }>>>(
        '/api/v1/core/departments'
      );
      return response.data.data || [];
    },
  });

  const updateProjectMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.patch<ApiResponse<Project>>(`/api/v1/projects/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id] });
      queryClient.invalidateQueries({ queryKey: ['projects'] });
      window.alert('Project updated successfully');
    },
  });

  const assignEmployeesMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post<ApiResponse<ProjectAssignment[]>>(
        `/api/v1/projects/${id}/assignments`,
        data
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id, 'assignments'] });
      setIsAssignmentModalOpen(false);
      setEditingAssignment(null);
      window.alert('Employee assigned to project');
      setFormData({
        employeeId: '',
        role: '',
        allocationPercent: 0,
        startDate: '',
        endDate: '',
        isPrimary: false,
      });
    },
  });

  const updateAssignmentMutation = useMutation({
    mutationFn: async ({ assignmentId, data }: { assignmentId: string; data: any }) => {
      const response = await apiClient.patch<ApiResponse<ProjectAssignment>>(
        `/api/v1/projects/assignments/${assignmentId}`,
        data
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['projects', id, 'assignments'] });
      setIsAssignmentModalOpen(false);
      setEditingAssignment(null);
      window.alert('Assignment updated');
      setFormData({
        employeeId: '',
        role: '',
        allocationPercent: 0,
        startDate: '',
        endDate: '',
        isPrimary: false,
      });
    },
  });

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

  const assignmentColumns = [
    {
      header: 'Employee',
      accessor: (row: ProjectAssignment) => {
        const emp = typeof row.employeeId === 'object' ? row.employeeId : null;
        return emp ? `${emp.firstName} ${emp.lastName} (${emp.employeeCode})` : 'N/A';
      },
    },
    {
      header: 'Role',
      accessor: (row: ProjectAssignment) => row.role || 'N/A',
    },
    {
      header: 'Allocation %',
      accessor: (row: ProjectAssignment) => `${row.allocationPercent || 0}%`,
    },
    {
      header: 'Start Date',
      accessor: (row: ProjectAssignment) => (row.startDate ? format(new Date(row.startDate), 'MMM dd, yyyy') : 'N/A'),
    },
    {
      header: 'End Date',
      accessor: (row: ProjectAssignment) => (row.endDate ? format(new Date(row.endDate), 'MMM dd, yyyy') : 'N/A'),
    },
    {
      header: 'Primary',
      accessor: (row: ProjectAssignment) => (row.isPrimary ? 'Yes' : 'No'),
    },
    ...(canManageProjects
      ? [
          {
            header: 'Actions',
            accessor: (row: ProjectAssignment) => (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  const emp = typeof row.employeeId === 'object' ? row.employeeId : null;
                  setEditingAssignment(row);
                  setFormData({
                    employeeId: emp?._id || '',
                    role: row.role || '',
                    allocationPercent: row.allocationPercent || 0,
                    startDate: row.startDate ? format(new Date(row.startDate), 'yyyy-MM-dd') : '',
                    endDate: row.endDate ? format(new Date(row.endDate), 'yyyy-MM-dd') : '',
                    isPrimary: row.isPrimary,
                  });
                  setIsAssignmentModalOpen(true);
                }}
                className="text-primary-600 hover:text-primary-700 text-sm font-medium"
              >
                Edit
              </button>
            ),
          },
        ]
      : []),
  ];

  if (isLoading) {
    return (
      <PageShell title="Project Details" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError || !project) {
    return (
      <PageShell title="Project Details" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load project'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title={`Project: ${project.name}`}
      headerActions={<></>}
    >
      <div className="space-y-6">
        {/* Header */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{project.name}</h2>
              <p className="text-sm text-gray-600">Code: {project.code}</p>
              {project.clientName && <p className="text-sm text-gray-600">Client: {project.clientName}</p>}
            </div>
            <StatusBadge status={project.status} variant={getStatusVariant(project.status)} />
          </div>
          <div className="grid grid-cols-2 gap-4 text-sm">
            {project.startDate && (
              <div>
                <span className="text-gray-500">Start Date:</span>{' '}
                <span className="text-gray-900">{format(new Date(project.startDate), 'MMM dd, yyyy')}</span>
              </div>
            )}
            {project.endDate && (
              <div>
                <span className="text-gray-500">End Date:</span>{' '}
                <span className="text-gray-900">{format(new Date(project.endDate), 'MMM dd, yyyy')}</span>
              </div>
            )}
          </div>
        </div>

        <Tabs
          tabs={[
            { id: 'details', label: 'Details' },
            { id: 'assignments', label: 'Assignments', count: assignmentsData?.data.length },
          ]}
          activeTab={activeTab}
          onTabChange={(id) => setActiveTab(id as any)}
        />

        {activeTab === 'details' && (
          <InfoCard title="Project Details" className="bg-white">
            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Name</label>
                <input
                  type="text"
                  value={updateFormData.name}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, name: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Code</label>
                <input
                  type="text"
                  value={updateFormData.code}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, code: e.target.value.toUpperCase() })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Client Name</label>
                <input
                  type="text"
                  value={updateFormData.clientName}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, clientName: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
                <select
                  value={updateFormData.departmentId}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, departmentId: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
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
                    value={updateFormData.startDate}
                    onChange={(e) => setUpdateFormData({ ...updateFormData, startDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                  <input
                    type="date"
                    value={updateFormData.endDate}
                    onChange={(e) => setUpdateFormData({ ...updateFormData, endDate: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <select
                  value={updateFormData.status}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, status: e.target.value as ProjectStatus })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                >
                  <option value="planned">Planned</option>
                  <option value="active">Active</option>
                  <option value="on-hold">On Hold</option>
                  <option value="completed">Completed</option>
                  <option value="cancelled">Cancelled</option>
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Guidelines / Description</label>
                <textarea
                  value={updateFormData.description}
                  onChange={(e) => setUpdateFormData({ ...updateFormData, description: e.target.value })}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  disabled={!canManageProjects}
                />
              </div>

              {canManageProjects && (
              <div className="flex justify-end">
                <button
                  onClick={() => {
                    updateProjectMutation.mutate({
                      name: updateFormData.name,
                      code: updateFormData.code,
                      clientName: updateFormData.clientName || undefined,
                      departmentId: updateFormData.departmentId || undefined,
                      startDate: updateFormData.startDate ? new Date(updateFormData.startDate).toISOString() : undefined,
                      endDate: updateFormData.endDate ? new Date(updateFormData.endDate).toISOString() : undefined,
                      status: updateFormData.status,
                      description: updateFormData.description || undefined,
                    });
                  }}
                  disabled={updateProjectMutation.isPending}
                  className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
                >
                    Save changes
                </button>
              </div>
              )}
            </div>
          </InfoCard>
        )}

        {activeTab === 'assignments' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              {canManageProjects ? (
              <button
                  onClick={() => {
                    setEditingAssignment(null);
                    setFormData({
                      employeeId: '',
                      role: '',
                      allocationPercent: 0,
                      startDate: '',
                      endDate: '',
                      isPrimary: false,
                    });
                    setIsAssignmentModalOpen(true);
                  }}
                className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                Assign Employees
              </button>
              ) : (
                <></>
              )}
            </div>

            <div className="bg-white rounded-lg shadow">
              <DataTable
                columns={assignmentColumns}
                data={assignmentsData?.data || []}
                emptyMessage="No assignments found"
              />
            </div>
          </div>
        )}
      </div>

      {/* Assign Employees Modal */}
      <Modal
        isOpen={isAssignmentModalOpen}
        onClose={() => {
          setIsAssignmentModalOpen(false);
          setEditingAssignment(null);
          setEmployeeSearch('');
        }}
        title={editingAssignment ? 'Edit Assignment' : 'Assign Employees to Project'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Search Employee</label>
            <input
              type="text"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Type a name or code"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
            <select
              value={formData.employeeId}
              onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="">Select Employee</option>
              {loadingEmployees ? (
                <option value="" disabled>
                  Loading...
                </option>
              ) : (
                employeesData.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName} ({emp.employeeCode})
                </option>
                ))
              )}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Role</label>
            <input
              type="text"
              value={formData.role}
              onChange={(e) => setFormData({ ...formData, role: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Developer, QA, Project Lead"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Allocation % (0-100)</label>
            <input
              type="number"
              value={formData.allocationPercent}
              onChange={(e) => setFormData({ ...formData, allocationPercent: parseInt(e.target.value) || 0 })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              min="0"
              max="100"
            />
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

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isPrimary"
              checked={formData.isPrimary}
              onChange={(e) => setFormData({ ...formData, isPrimary: e.target.checked })}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="isPrimary" className="text-sm font-medium text-gray-700">
              Primary Project
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsAssignmentModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (!formData.employeeId) return;
                const payload = {
                        employeeId: formData.employeeId,
                        role: formData.role || undefined,
                        allocationPercent: formData.allocationPercent || undefined,
                        startDate: formData.startDate ? new Date(formData.startDate).toISOString() : undefined,
                        endDate: formData.endDate ? new Date(formData.endDate).toISOString() : undefined,
                        isPrimary: formData.isPrimary,
                };
                if (editingAssignment?._id) {
                  updateAssignmentMutation.mutate({
                    assignmentId: editingAssignment._id,
                    data: payload,
                  });
                } else {
                  assignEmployeesMutation.mutate({
                    assignments: [payload],
                  });
                }
              }}
              disabled={
                !formData.employeeId ||
                assignEmployeesMutation.isPending ||
                updateAssignmentMutation.isPending
              }
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {editingAssignment ? 'Save changes' : 'Assign Employee'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

