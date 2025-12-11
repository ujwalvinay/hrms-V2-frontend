import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import { PageShell } from '../../../shared/components/PageShell';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import type { PayrollRun, PaginatedResponse, PayrollRunFilters } from '../../../shared/types/payroll';
import type { PaginationInfo } from '../../../shared/types/employee';

export function PayrollRunsListPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [filters, setFilters] = useState<PayrollRunFilters>({
    page: 1,
    limit: 20,
  });
  const [isRunModalOpen, setIsRunModalOpen] = useState(false);
  const [selectedMonth, setSelectedMonth] = useState(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [runSummary, setRunSummary] = useState<{ period: string; employeeCount: number } | null>(null);

  const canManagePayroll = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'ACCOUNTANT']) || can('payroll', 'manage');

  const {
    data: runsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<PayrollRun>>({
    queryKey: ['payroll', 'runs', filters],
    queryFn: async (): Promise<PaginatedResponse<PayrollRun>> => {
      const params = new URLSearchParams();
      if (filters.payMonth) params.append('payMonth', filters.payMonth);
      if (filters.status) params.append('status', filters.status);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());
      if (filters.sort) params.append('sort', filters.sort);

      const response = await apiClient.get<ApiResponse<PayrollRun[]> & { pagination: PaginationInfo }>(
        `/api/v1/payroll/runs?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: PayrollRun[];
        pagination: PaginationInfo;
      };

      return {
        data: Array.isArray(responseData?.data) ? responseData.data : [],
        pagination: responseData?.pagination || {
          page: filters.page || 1,
          limit: filters.limit || 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    staleTime: 30000,
  });

  // Process run mutation
  const processMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/process`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetch();
    },
  });

  // Lock run mutation
  const lockMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/lock`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetch();
    },
  });

  const unlockMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/unlock`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetch();
    },
  });

  const approveRunMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/approve`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetch();
    },
  });

  // Create and process payroll run
  const createAndProcessMutation = useMutation({
    mutationFn: async (payMonth: string) => {
      // Check if run exists for this month
      const existingRuns = runsData?.data || [];
      const existingRun = existingRuns.find((r) => r.payMonth === payMonth);

      if (existingRun) {
        if (existingRun.status === 'locked' || existingRun.status === 'paid' || existingRun.status === 'approved') {
          throw new Error(`This payroll run is already ${existingRun.status} and cannot be processed`);
        }
        // draft or processed -> reprocess
        const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${existingRun._id}/process`);
        return response.data.data;
      }

      // Create new run
      const [year, month] = payMonth.split('-').map(Number);
      const periodStart = new Date(year, month - 1, 1).toISOString();
      const periodEnd = new Date(year, month, 0).toISOString();

      const createResponse = await apiClient.post<ApiResponse<PayrollRun>>('/api/v1/payroll/runs', {
        payMonth,
        periodStart,
        periodEnd,
        runType: 'regular',
      });

      const newRun = createResponse.data.data;

      // Process the newly created run
      const processResponse = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${newRun._id}/process`);
      return processResponse.data.data;
    },
    onSuccess: (run) => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetch();
      setIsRunModalOpen(false);
      window.alert(`Payroll processed successfully for ${formatMonth(run.payMonth)}`);
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to process payroll');
    },
  });

  // Fetch employee count for selected month
  const { data: employeeCountData } = useQuery<{ count: number }>({
    queryKey: ['employees', 'count'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/employees?limit=1');
      // Get total from pagination if available
      const total = (response.data as any)?.pagination?.total || 0;
      return { count: total };
    },
    enabled: isRunModalOpen,
  });

  const formatCurrency = (amount: number, currency = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const handleProcessRun = (runId: string) => {
    if (confirm('Are you sure you want to process this payroll run?')) {
      processMutation.mutate(runId);
    }
  };

  const handleLockRun = (runId: string) => {
    if (confirm('Are you sure you want to lock this payroll run?')) {
      lockMutation.mutate(runId);
    }
  };

  const handleUnlockRun = (runId: string) => {
    if (confirm('Unlock this payroll run to make changes?')) {
      unlockMutation.mutate(runId);
    }
  };

  const handleApproveRun = (runId: string) => {
    if (confirm('Approve this payroll run and notify employees?')) {
      approveRunMutation.mutate(runId);
    }
  };

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load payroll runs'} onRetry={() => refetch()} />
      </div>
    );
  }

  const runs = runsData?.data || [];
  const pagination = runsData?.pagination;

  const columns = [
    {
      header: 'Period',
      accessor: (run: PayrollRun) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{formatMonth(run.payMonth)}</div>
          <div className="text-xs text-gray-500">
            {formatDate(run.periodStart)} - {formatDate(run.periodEnd)}
          </div>
        </div>
      ),
    },
    {
      header: 'Status',
      accessor: (run: PayrollRun) => {
        const variantMap: Record<PayrollRun['status'], 'active' | 'warning' | 'info' | 'error'> = {
          paid: 'active',
          locked: 'active',
          approved: 'info',
          processed: 'info',
          draft: 'warning',
        };
        return (
          <StatusBadge
            status={run.status.charAt(0).toUpperCase() + run.status.slice(1)}
            variant={variantMap[run.status] || 'info'}
          />
        );
      },
    },
    {
      header: 'Employees',
      accessor: (run: PayrollRun) => <span className="text-sm text-gray-900">{run.totalEmployees}</span>,
    },
    {
      header: 'Total Gross',
      accessor: (run: PayrollRun) => (
        <span className="text-sm font-medium text-gray-900">{formatCurrency(run.totalGrossPay, run.currency)}</span>
      ),
    },
    {
      header: 'Net Pay',
      accessor: (run: PayrollRun) => (
        <span className="text-sm font-semibold text-gray-900">{formatCurrency(run.totalNetPay, run.currency)}</span>
      ),
    },
    {
      header: 'Created',
      accessor: (run: PayrollRun) => <span className="text-sm text-gray-600">{formatDate(run.createdAt)}</span>,
    },
    {
      header: 'Processed',
      accessor: (run: PayrollRun) => <span className="text-sm text-gray-600">{formatDate(run.processedAt)}</span>,
    },
    {
      header: 'Actions',
      accessor: (run: PayrollRun) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              navigate(`/admin/payroll?runId=${run._id}`);
            }}
            className="text-sm text-primary-600 hover:text-primary-800 font-medium"
          >
            View
          </button>
          {(run.status === 'draft' || run.status === 'processed') && (
            <>
              <span className="text-gray-300">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleLockRun(run._id);
                }}
                disabled={lockMutation.isPending}
                className="text-sm text-gray-600 hover:text-gray-800 font-medium disabled:opacity-50"
              >
                Lock
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleProcessRun(run._id);
                }}
                disabled={processMutation.isPending}
                className="text-sm text-green-600 hover:text-green-800 font-medium disabled:opacity-50"
              >
                {run.status === 'processed' ? 'Reprocess' : 'Process'}
              </button>
            </>
          )}
          {run.status === 'locked' && (
            <>
              <span className="text-gray-300">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleUnlockRun(run._id);
                }}
                disabled={unlockMutation.isPending}
                className="text-sm text-gray-600 hover:text-gray-800 font-medium disabled:opacity-50"
              >
                Unlock
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleApproveRun(run._id);
                }}
                disabled={approveRunMutation.isPending}
                className="text-sm text-green-600 hover:text-green-800 font-medium disabled:opacity-50"
              >
                Approve
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  const handleRunPayroll = () => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const periodStart = new Date(year, month - 1, 1);
    const periodEnd = new Date(year, month, 0);
    setRunSummary({
      period: `${formatMonth(selectedMonth)} (${formatDate(periodStart.toISOString())} - ${formatDate(periodEnd.toISOString())})`,
      employeeCount: employeeCountData?.count || 0,
    });
    setIsRunModalOpen(true);
  };

  // Update summary when month changes in modal
  const handleMonthChangeInModal = (newMonth: string) => {
    setSelectedMonth(newMonth);
    const [year, month] = newMonth.split('-').map(Number);
    const periodStart = new Date(year, month - 1, 1);
    const periodEnd = new Date(year, month, 0);
    setRunSummary({
      period: `${formatMonth(newMonth)} (${formatDate(periodStart.toISOString())} - ${formatDate(periodEnd.toISOString())})`,
      employeeCount: employeeCountData?.count || 0,
    });
  };

  return (
    <PageShell
      title="Payroll Runs"
      headerActions={
        canManagePayroll ? (
            <button
              onClick={handleRunPayroll}
              disabled={createAndProcessMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createAndProcessMutation.isPending ? 'Processing...' : 'Run Payroll'}
            </button>
        ) : (
          <></>
        )
      }
    >
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <p className="text-sm text-gray-600">View and manage all payroll runs.</p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="month"
            placeholder="Pay Month (YYYY-MM)"
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
            value={filters.payMonth || ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, payMonth: e.target.value || undefined, page: 1 }))}
          />
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.status || ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: (e.target.value || undefined) as PayrollRun['status'] | undefined,
                page: 1,
              }))
            }
          >
            <option value="">All Status</option>
            <option value="draft">Draft</option>
            <option value="processed">Processed</option>
            <option value="approved">Approved</option>
            <option value="paid">Paid</option>
            <option value="locked">Locked</option>
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <DataTable columns={columns} data={runs} emptyMessage="No payroll runs found" />

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }))}
                    disabled={pagination.page === 1}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))}
                    disabled={pagination.page >= pagination.totalPages}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      </div>

      {/* Run Payroll Confirmation Modal */}
      <Modal
        isOpen={isRunModalOpen}
        onClose={() => setIsRunModalOpen(false)}
        title="Run Payroll"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Pay Month</label>
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => handleMonthChangeInModal(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          {runSummary && (
            <div className="bg-gray-50 p-4 rounded-md">
              <h3 className="text-sm font-medium text-gray-900 mb-2">Summary</h3>
              <div className="space-y-1 text-sm text-gray-600">
                <div>Period: {runSummary.period}</div>
                <div>Employees: {runSummary.employeeCount}</div>
              </div>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsRunModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                createAndProcessMutation.mutate(selectedMonth);
              }}
              disabled={createAndProcessMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createAndProcessMutation.isPending ? 'Processing...' : 'Process Payroll'}
            </button>
      </div>
    </div>
      </Modal>
    </PageShell>
  );
}

