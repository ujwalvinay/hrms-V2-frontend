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
import type { OffboardingCase, OffboardingCaseStatus, OffboardingReason } from '../../../shared/types/offboarding';
import { format } from 'date-fns';

export default function OffboardingListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<OffboardingCaseStatus | 'all'>('all');
  const [reasonFilter, setReasonFilter] = useState<OffboardingReason | 'all'>('all');
  const [formData, setFormData] = useState({
    employeeId: '',
    reason: 'resignation' as OffboardingReason,
    lastWorkingDay: '',
    notes: '',
  });

  const queryParams: any = {};
  if (statusFilter !== 'all') {
    queryParams.status = statusFilter;
  }
  if (reasonFilter !== 'all') {
    queryParams.reason = reasonFilter;
  }

  const { data, isLoading, isError, error } = useQuery<{ data: OffboardingCase[] }>({
    queryKey: ['offboarding', 'cases', queryParams],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (queryParams.status) params.append('status', queryParams.status);
      if (queryParams.reason) params.append('reason', queryParams.reason);

      const response = await apiClient.get<ApiResponse<OffboardingCase[]>>(
        `/api/v1/offboarding/cases?${params.toString()}`
      );
      return { data: response.data.data || [] };
    },
  });

  const { data: employeesData } = useQuery<Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>>({
    queryKey: ['employees', 'list'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<{ _id: string; firstName: string; lastName: string; employeeCode: string }>>>(
        '/api/v1/employees?limit=1000'
      );
      return response.data.data || [];
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post<ApiResponse<OffboardingCase>>('/api/v1/offboarding/cases', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['offboarding', 'cases'] });
      setIsModalOpen(false);
      setFormData({
        employeeId: '',
        reason: 'resignation',
        lastWorkingDay: '',
        notes: '',
      });
    },
  });

  const getStatusVariant = (status: OffboardingCaseStatus) => {
    switch (status) {
      case 'completed':
        return 'active';
      case 'in-progress':
        return 'info';
      case 'initiated':
        return 'warning';
      case 'cancelled':
        return 'error';
      default:
        return 'info';
    }
  };

  const columns = [
    {
      header: 'Employee',
      accessor: (row: OffboardingCase) => {
        const emp = typeof row.employeeId === 'object' ? row.employeeId : null;
        return emp ? `${emp.firstName} ${emp.lastName} (${emp.employeeCode})` : 'N/A';
      },
    },
    {
      header: 'Reason',
      accessor: (row: OffboardingCase) => row.reason,
    },
    {
      header: 'Last Working Day',
      accessor: (row: OffboardingCase) => format(new Date(row.lastWorkingDay), 'MMM dd, yyyy'),
    },
    {
      header: 'Status',
      accessor: (row: OffboardingCase) => <StatusBadge status={row.status} variant={getStatusVariant(row.status)} />,
    },
    {
      header: 'Initiated By',
      accessor: (row: OffboardingCase) => {
        const initiator = typeof row.initiatedByUserId === 'object' ? row.initiatedByUserId?.email : 'N/A';
        return initiator;
      },
    },
    {
      header: 'Created',
      accessor: (row: OffboardingCase) => format(new Date(row.createdAt), 'MMM dd, yyyy'),
    },
    {
      header: 'Actions',
      accessor: (row: OffboardingCase) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/offboarding/cases/${row._id}`);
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
      <PageShell title="Offboarding Cases" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Offboarding Cases" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load offboarding cases'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Offboarding Cases"
      headerActions={
        <button
          onClick={() => setIsModalOpen(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
        >
          New Offboarding Case
        </button>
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
                <option value="initiated">Initiated</option>
                <option value="in-progress">In Progress</option>
                <option value="completed">Completed</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
              <select
                value={reasonFilter}
                onChange={(e) => setReasonFilter(e.target.value as any)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="all">All</option>
                <option value="resignation">Resignation</option>
                <option value="termination">Termination</option>
                <option value="retirement">Retirement</option>
                <option value="contract-end">Contract End</option>
                <option value="other">Other</option>
              </select>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-lg shadow">
          <DataTable
            columns={columns}
            data={data?.data || []}
            onRowClick={(row) => navigate(`/admin/offboarding/cases/${row._id}`)}
            emptyMessage="No offboarding cases found"
          />
        </div>
      </div>

      {/* Create Case Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title="Create Offboarding Case">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
            <select
              value={formData.employeeId}
              onChange={(e) => setFormData({ ...formData, employeeId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="">Select Employee</option>
              {(employeesData || []).map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason *</label>
            <select
              value={formData.reason}
              onChange={(e) => setFormData({ ...formData, reason: e.target.value as OffboardingReason })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="resignation">Resignation</option>
              <option value="termination">Termination</option>
              <option value="retirement">Retirement</option>
              <option value="contract-end">Contract End</option>
              <option value="other">Other</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Last Working Day *</label>
            <input
              type="date"
              value={formData.lastWorkingDay}
              onChange={(e) => setFormData({ ...formData, lastWorkingDay: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={formData.notes}
              onChange={(e) => setFormData({ ...formData, notes: e.target.value })}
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
                if (formData.employeeId && formData.lastWorkingDay) {
                  createMutation.mutate({
                    employeeId: formData.employeeId,
                    reason: formData.reason,
                    lastWorkingDay: new Date(formData.lastWorkingDay).toISOString(),
                    notes: formData.notes || undefined,
                  });
                }
              }}
              disabled={!formData.employeeId || !formData.lastWorkingDay || createMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Create Case
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

