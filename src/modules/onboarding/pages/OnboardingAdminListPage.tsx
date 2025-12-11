import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Tabs } from '../../../shared/components/Tabs';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import type { OnboardingInstance, OnboardingInstanceStatus, PaginatedResponse } from '../../../shared/types/onboarding';
import { format } from 'date-fns';
import { Modal } from '../../../shared/components/Modal';
import { usePermissions } from '../../../shared/hooks/usePermissions';

export default function OnboardingAdminListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [activeTab, setActiveTab] = useState<'all' | 'pending' | 'in-progress' | 'completed' | 'cancelled'>('all');
  const [filters, setFilters] = useState({
    employee: '',
    department: '',
    template: '',
    startDateFrom: '',
    startDateTo: '',
    page: 1,
    limit: 20,
  });
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [startForm, setStartForm] = useState({
    employeeId: '',
    templateId: '',
    startDate: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [employeeSearch, setEmployeeSearch] = useState('');

  const queryFilters: any = { ...filters };
  if (activeTab !== 'all') {
    queryFilters.status = activeTab;
  }

  const { data, isLoading, isError, error } = useQuery<PaginatedResponse<OnboardingInstance>>({
    queryKey: ['onboarding', 'instances', queryFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (queryFilters.status) params.append('status', queryFilters.status);
      if (queryFilters.employee) params.append('employeeId', queryFilters.employee);
      if (queryFilters.template) params.append('templateId', queryFilters.template);
      if (queryFilters.page) params.append('page', queryFilters.page.toString());
      if (queryFilters.limit) params.append('limit', queryFilters.limit.toString());

      const response = await apiClient.get<ApiResponse<OnboardingInstance[]> & { pagination: any }>(
        `/api/v1/onboarding/instances?${params.toString()}`
      );

      return {
        data: response.data.data || [],
        pagination: response.data.pagination || { page: 1, limit: 20, total: 0, pages: 0 },
      };
    },
  });

  const { data: templates = [] } = useQuery({
    queryKey: ['onboarding', 'templates', 'active'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/onboarding/templates?isActive=true');
      return response.data.data || [];
    },
    enabled: isStartModalOpen,
  });

  const { data: employeeOptions = [], isLoading: loadingEmployeeOptions } = useQuery<
    Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>
  >({
    queryKey: ['employees', 'search', 'onboarding', employeeSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (employeeSearch) params.append('search', employeeSearch);
      params.append('limit', '20');
      const response = await apiClient.get<
        ApiResponse<Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>>
      >(`/api/v1/employees?${params.toString()}`);
      return response.data.data || [];
    },
    enabled: isStartModalOpen,
  });

  const getStatusVariant = (status: OnboardingInstanceStatus) => {
    switch (status) {
      case 'completed':
        return 'active';
      case 'in-progress':
        return 'info';
      case 'pending':
        return 'warning';
      case 'cancelled':
        return 'error';
      default:
        return 'info';
    }
  };

  const getProgress = (instance: OnboardingInstance) => {
    // This would need to be computed from tasks - placeholder for now
    return 0; // TODO: Calculate from tasks
  };

  const canManageOnboarding =
    hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('onboarding', 'manage');

  const startOnboardingMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        employeeId: startForm.employeeId,
        templateId: startForm.templateId,
        startDate: startForm.startDate ? new Date(startForm.startDate).toISOString() : new Date().toISOString(),
        notes: startForm.notes || undefined,
      };
      const response = await apiClient.post<ApiResponse<any>>('/api/v1/onboarding/instances', payload);
      return response.data.data;
    },
    onSuccess: () => {
      window.alert('Onboarding started');
      setIsStartModalOpen(false);
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'instances'] });
    },
  });

  const columns = [
    {
      header: 'Employee',
      accessor: (row: OnboardingInstance) => {
        const emp = typeof row.employeeId === 'object' ? row.employeeId : null;
        return emp ? `${emp.firstName} ${emp.lastName} (${emp.employeeCode})` : 'N/A';
      },
    },
    {
      header: 'Template',
      accessor: (row: OnboardingInstance) => {
        const template = typeof row.templateId === 'object' ? row.templateId?.name : 'Custom';
        return template || 'Custom';
      },
    },
    {
      header: 'Start Date',
      accessor: (row: OnboardingInstance) => format(new Date(row.startDate), 'MMM dd, yyyy'),
    },
    {
      header: 'Status',
      accessor: (row: OnboardingInstance) => (
        <StatusBadge status={row.status} variant={getStatusVariant(row.status)} />
      ),
    },
    {
      header: 'Progress',
      accessor: (row: OnboardingInstance) => `${getProgress(row)}%`,
    },
    {
      header: 'Created By',
      accessor: (row: OnboardingInstance) => {
        const creator = typeof row.createdBy === 'object' ? row.createdBy?.email : 'N/A';
        return creator;
      },
    },
    {
      header: 'Actions',
      accessor: (row: OnboardingInstance) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/onboarding/instances/${row._id}`);
          }}
          className="text-primary-600 hover:text-primary-700 text-sm font-medium"
        >
          View
        </button>
      ),
    },
  ];

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'pending', label: 'Pending' },
    { id: 'in-progress', label: 'In Progress' },
    { id: 'completed', label: 'Completed' },
    { id: 'cancelled', label: 'Cancelled' },
  ];

  if (isLoading) {
    return (
      <PageShell title="Onboarding Instances" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Onboarding Instances" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load onboarding instances'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Onboarding Instances"
      headerActions={
        canManageOnboarding ? (
          <button
            onClick={() => {
              setStartForm({
                employeeId: '',
                templateId: '',
                startDate: new Date().toISOString().split('T')[0],
                notes: '',
              });
              setEmployeeSearch('');
              setIsStartModalOpen(true);
            }}
            className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
          >
            Start onboarding
          </button>
        ) : (
          <></>
        )
      }
    >
      <div className="space-y-6">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={(id) => setActiveTab(id as any)} />

        <div className="bg-white rounded-lg shadow">
          <div className="p-4 border-b border-gray-200">
            <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
              <input
                type="text"
                placeholder="Search employee..."
                value={filters.employee}
                onChange={(e) => setFilters({ ...filters, employee: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
              <input
                type="text"
                placeholder="Template..."
                value={filters.template}
                onChange={(e) => setFilters({ ...filters, template: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
              <input
                type="date"
                placeholder="Start date from"
                value={filters.startDateFrom}
                onChange={(e) => setFilters({ ...filters, startDateFrom: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
              <input
                type="date"
                placeholder="Start date to"
                value={filters.startDateTo}
                onChange={(e) => setFilters({ ...filters, startDateTo: e.target.value })}
                className="px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          <DataTable
            columns={columns}
            data={data?.data || []}
            onRowClick={(row) => navigate(`/admin/onboarding/instances/${row._id}`)}
            emptyMessage="No onboarding instances found"
          />

          {data?.pagination && data.pagination.pages > 1 && (
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing {((data.pagination.page - 1) * data.pagination.limit) + 1} to{' '}
                {Math.min(data.pagination.page * data.pagination.limit, data.pagination.total)} of {data.pagination.total} results
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setFilters({ ...filters, page: filters.page - 1 })}
                  disabled={data.pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Previous
                </button>
                <button
                  onClick={() => setFilters({ ...filters, page: filters.page + 1 })}
                  disabled={data.pagination.page >= data.pagination.pages}
                  className="px-3 py-1 border border-gray-300 rounded-md disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      <Modal isOpen={isStartModalOpen} onClose={() => setIsStartModalOpen(false)} title="Start onboarding">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee</label>
            <input
              type="text"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 mb-2"
              placeholder="Search employee"
            />
            <select
              value={startForm.employeeId}
              onChange={(e) => setStartForm({ ...startForm, employeeId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select employee</option>
              {loadingEmployeeOptions ? (
                <option value="" disabled>
                  Loading...
                </option>
              ) : (
                employeeOptions.map((emp) => (
                  <option key={emp._id} value={emp._id}>
                    {emp.firstName} {emp.lastName} ({emp.employeeCode})
                  </option>
                ))
              )}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Template</label>
            <select
              value={startForm.templateId}
              onChange={(e) => setStartForm({ ...startForm, templateId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select template</option>
              {templates.map((tpl: any) => (
                <option key={tpl._id} value={tpl._id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start date</label>
            <input
              type="date"
              value={startForm.startDate}
              onChange={(e) => setStartForm({ ...startForm, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={startForm.notes}
              onChange={(e) => setStartForm({ ...startForm, notes: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Optional"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsStartModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => startOnboardingMutation.mutate()}
              disabled={
                !startForm.employeeId ||
                !startForm.templateId ||
                startOnboardingMutation.isPending
              }
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Start onboarding
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

