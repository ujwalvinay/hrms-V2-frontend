import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { clsx } from 'clsx';
import type { PayrollRun, Payslip, PaginatedResponse } from '../../../shared/types/payroll';
import type { PaginationInfo } from '../../../shared/types/employee';

export function PayrollRunPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [searchParams] = useSearchParams();
  const runIdFromUrl = searchParams.get('runId');
  const [isRunPayrollModalOpen, setIsRunPayrollModalOpen] = useState(false);

  const canManagePayroll = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'ACCOUNTANT']) || can('payroll', 'manage') || can('payroll', 'run');

  // Get current month in YYYY-MM format
  const getCurrentMonth = () => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  };

  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonth());
  const [selectedRunId, setSelectedRunId] = useState<string | null>(runIdFromUrl);

  // Calculate period dates for the selected month
  const periodDates = useMemo(() => {
    const [year, month] = selectedMonth.split('-').map(Number);
    const periodStart = new Date(year, month - 1, 1);
    const periodEnd = new Date(year, month, 0); // Last day of the month
    return { periodStart, periodEnd };
  }, [selectedMonth]);

  // Fetch or find payroll run for the selected month
  const {
    data: payrollRun,
    isLoading: isLoadingRun,
    isError: isErrorRun,
    error: runError,
    refetch: refetchRun,
  } = useQuery<PayrollRun>({
    queryKey: ['payroll', 'run', selectedMonth, selectedRunId],
    queryFn: async () => {
      // First try to get by ID if we have one
      if (selectedRunId) {
        try {
          const response = await apiClient.get<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${selectedRunId}`);
          return response.data.data;
        } catch (error) {
          // If not found, fall through to search by month
          console.warn('Run not found by ID, searching by month');
        }
      }

      // Search for run by month
      const response = await apiClient.get<ApiResponse<PayrollRun[]> & { pagination: any }>(
        `/api/v1/payroll/runs?payMonth=${selectedMonth}&limit=1`
      );
      const runs = Array.isArray(response.data.data) ? response.data.data : [];
      
      if (runs.length > 0) {
        setSelectedRunId(runs[0]._id);
        return runs[0];
      }

      // If no run exists, return null (will show create option)
      return null as any;
    },
    enabled: !!selectedMonth,
    staleTime: 30000,
  });

  // Fetch payslips for the run
  const {
    data: payslipsData,
    isLoading: isLoadingPayslips,
    isError: isErrorPayslips,
    error: payslipsError,
  } = useQuery<PaginatedResponse<Payslip>>({
    queryKey: ['payroll', 'payslips', selectedRunId],
    queryFn: async (): Promise<PaginatedResponse<Payslip>> => {
      if (!selectedRunId) {
        return { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };
      }

      const response = await apiClient.get<ApiResponse<Payslip[]> & { pagination: PaginationInfo }>(
        `/api/v1/payroll/runs/${selectedRunId}/payslips?limit=100`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Payslip[];
        pagination: PaginationInfo;
      };

      return {
        data: Array.isArray(responseData?.data) ? responseData.data : [],
        pagination: responseData?.pagination || {
          page: 1,
          limit: 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    enabled: !!selectedRunId && !!payrollRun,
    staleTime: 30000,
  });

  // Process run mutation
  const processMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/process`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'payslips', selectedRunId] });
      refetchRun();
    },
  });

  // Lock run mutation
  const lockMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/lock`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetchRun();
    },
  });

  const unlockMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/unlock`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetchRun();
    },
  });

  const approveRunMutation = useMutation({
    mutationFn: async (runId: string) => {
      const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${runId}/approve`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      refetchRun();
      alert('Payroll run approved. Employees will be notified.');
    },
  });

  // Run payroll mutation (create + process or just process)
  const runPayrollMutation = useMutation({
    mutationFn: async () => {
      // Check if run exists for this month
      const existingRunsResponse = await apiClient.get<ApiResponse<PayrollRun[]> & { pagination: any }>(
        `/api/v1/payroll/runs?payMonth=${selectedMonth}&limit=1`
      );
      const existingRuns = Array.isArray(existingRunsResponse.data.data) ? existingRunsResponse.data.data : [];
      const existingRun = existingRuns[0];

      if (existingRun) {
        if (existingRun.status === 'locked' || existingRun.status === 'paid') {
          throw new Error(`This payroll run is already ${existingRun.status} and cannot be processed`);
        }
        if (existingRun.status === 'draft' || existingRun.status === 'processed') {
          // Process existing draft or re-process if needed
          const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${existingRun._id}/process`);
          return response.data.data;
        }
        // For 'approved' status, allow reprocessing
        if (existingRun.status === 'approved') {
          const response = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${existingRun._id}/process`);
          return response.data.data;
        }
        throw new Error(`A payroll run already exists for ${formatMonth(selectedMonth)} with status: ${existingRun.status}`);
      }

      // Create new run
      const [year, month] = selectedMonth.split('-').map(Number);
      const periodStart = new Date(year, month - 1, 1).toISOString();
      const periodEnd = new Date(year, month, 0).toISOString();

      const createResponse = await apiClient.post<ApiResponse<PayrollRun>>('/api/v1/payroll/runs', {
        payMonth: selectedMonth,
        periodStart,
        periodEnd,
        runType: 'regular',
      });

      const newRun = createResponse.data.data;

      // Process the newly created run
      const processResponse = await apiClient.post<ApiResponse<PayrollRun>>(`/api/v1/payroll/runs/${newRun._id}/process`);
      return processResponse.data.data;
    },
    onSuccess: (processedRun) => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'run', selectedMonth] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'runs'] });
      queryClient.invalidateQueries({ queryKey: ['payroll', 'payslips'] });
      setSelectedRunId(processedRun._id);
      refetchRun();
      setIsRunPayrollModalOpen(false);
      window.alert(`Payroll processed successfully for ${formatMonth(selectedMonth)}`);
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to process payroll');
    },
  });


  const handleProcessRun = () => {
    if (!selectedRunId) return;
    const message = payrollRun?.status === 'processed'
      ? 'Re-process this payroll run? Existing payslips will be recalculated.'
      : 'Process this payroll run? This will calculate payslips for all employees.';
    if (confirm(message)) {
      processMutation.mutate(selectedRunId);
    }
  };

  const handleLockRun = () => {
    if (!selectedRunId || !payrollRun) return;
    if (confirm('Are you sure you want to lock this payroll run? Locked runs cannot be modified.')) {
      lockMutation.mutate(selectedRunId);
    }
  };

  const handleUnlockRun = () => {
    if (!selectedRunId || !payrollRun) return;
    if (confirm('Unlocking will move this run back to processed so you can make changes. Continue?')) {
      unlockMutation.mutate(selectedRunId);
    }
  };

  const handleApproveRun = () => {
    if (!selectedRunId || !payrollRun) return;
    if (confirm('Approve all payslips in this run and notify employees?')) {
      approveRunMutation.mutate(selectedRunId);
    }
  };

  const handleMonthChange = (direction: 'prev' | 'next' | 'current') => {
    const now = new Date();
    const [year, month] = selectedMonth.split('-').map(Number);
    
    let newYear = year;
    let newMonth = month;

    if (direction === 'prev') {
      newMonth = month === 1 ? 12 : month - 1;
      newYear = month === 1 ? year - 1 : year;
    } else if (direction === 'next') {
      newMonth = month === 12 ? 1 : month + 1;
      newYear = month === 12 ? year + 1 : year;
    } else {
      newYear = now.getFullYear();
      newMonth = now.getMonth() + 1;
    }

    const newMonthStr = `${newYear}-${String(newMonth).padStart(2, '0')}`;
    setSelectedMonth(newMonthStr);
    setSelectedRunId(null); // Reset run ID to trigger new search
  };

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

  const getEmployee = (payslip: Payslip) => {
    if (typeof payslip.employeeId === 'object' && payslip.employeeId !== null) {
      return payslip.employeeId;
    }
    return null;
  };

  const getEmployeeName = (payslip: Payslip) => {
    const employee = getEmployee(payslip);
    if (employee && 'firstName' in employee) {
      return `${employee.firstName} ${employee.lastName}`;
    }
    return 'N/A';
  };

  const getEmployeeCode = (payslip: Payslip) => {
    const employee = getEmployee(payslip);
    if (employee && 'employeeCode' in employee) {
      return employee.employeeCode;
    }
    return 'N/A';
  };

  const getDepartmentName = (payslip: Payslip) => {
    const employee = getEmployee(payslip);
    if (employee && 'department' in employee && employee.department) {
      if (typeof employee.department === 'object') {
        return employee.department.name;
      }
    }
    return 'N/A';
  };

  if (isLoadingRun) {
    return (
      <div className="p-6 flex justify-center items-center h-full">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isErrorRun) {
    return (
      <div className="p-6">
        <ErrorState message={runError?.message || 'Failed to load payroll run'} onRetry={() => refetchRun()} />
      </div>
    );
  }

  const payslips = payslipsData?.data || [];
  const pagination = payslipsData?.pagination;
  const run = payrollRun;

  // Determine if Run Payroll button should be disabled
  const isRunPayrollDisabled =
    runPayrollMutation.isPending || run?.status === 'locked' || run?.status === 'paid' || run?.status === 'approved';

  const columns = [
    {
      header: 'Employee',
      accessor: (payslip: Payslip) => (
        <div className="flex items-center">
          <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold mr-3 flex-shrink-0">
            {getEmployeeName(payslip)
              .split(' ')
              .map((n) => n[0])
              .join('')
              .toUpperCase()
              .slice(0, 2)}
          </div>
          <div>
            <div className="text-sm font-medium text-gray-900">{getEmployeeName(payslip)}</div>
            <div className="text-xs text-gray-500">{getEmployeeCode(payslip)}</div>
          </div>
        </div>
      ),
    },
    {
      header: 'Team',
      accessor: (payslip: Payslip) => <span className="text-sm text-gray-900">{getDepartmentName(payslip)}</span>,
    },
    {
      header: 'Gross Pay',
      accessor: (payslip: Payslip) => (
        <span className="text-sm font-medium text-gray-900">{formatCurrency(payslip.grossEarnings, payslip.currency)}</span>
      ),
    },
    {
      header: 'Deductions',
      accessor: (payslip: Payslip) => (
        <span className="text-sm text-gray-600">{formatCurrency(payslip.totalDeductions, payslip.currency)}</span>
      ),
    },
    {
      header: 'Net Pay',
      accessor: (payslip: Payslip) => (
        <span className="text-sm font-semibold text-gray-900">{formatCurrency(payslip.netPay, payslip.currency)}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (payslip: Payslip) => {
        const variantMap: Record<Payslip['status'], 'active' | 'warning' | 'info'> = {
          approved: 'active',
          paid: 'active',
          draft: 'warning',
        };
        return (
          <StatusBadge
            status={payslip.status.charAt(0).toUpperCase() + payslip.status.slice(1)}
            variant={variantMap[payslip.status] || 'info'}
          />
        );
      },
    },
    {
      header: 'Payslip',
      accessor: (payslip: Payslip) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            navigate(`/admin/payroll/runs/${selectedRunId}/payslips/${payslip._id}`);
          }}
          className="text-sm text-primary-600 hover:text-primary-800 font-medium"
        >
          View
        </button>
      ),
    },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Payroll</h1>
            <p className="text-sm text-gray-600">Run monthly payroll, manage adjustments, and access payslips for all employees.</p>
          </div>
          <div className="flex items-center gap-3">
            {canManagePayroll ? (
              <>
                <button
                  onClick={() => navigate('/admin/payroll/settings')}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
              Payroll settings
            </button>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setIsRunPayrollModalOpen(true)}
                    disabled={isRunPayrollDisabled}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed text-sm font-medium"
                    title={run ? `Current run status: ${run.status}` : 'No run exists for this month'}
                  >
                    {runPayrollMutation.isPending ? 'Processing...' : 'Run payroll'}
            </button>
                  {run?.status === 'locked' && (
                    <span className="text-xs text-red-600 font-medium">Run is locked</span>
                  )}
                  {run?.status === 'paid' && (
                    <span className="text-xs text-green-600 font-medium">Run is paid</span>
                  )}
                  {!run && (
                    <span className="text-xs text-gray-500">No run exists - will create new</span>
                  )}
                  {run && run.status !== 'locked' && run.status !== 'paid' && (
                    <span className="text-xs text-gray-500">Current status: {run.status}</span>
                  )}
                </div>
              </>
            ) : (
              <span className="text-xs text-gray-500">You don't have permission to manage payroll</span>
            )}
          </div>
        </div>
      </div>

      {/* Month Selector */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <button
              onClick={() => handleMonthChange('prev')}
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <h2 className="text-lg font-semibold text-gray-900 min-w-[200px] text-center">
              {formatMonth(selectedMonth)}
            </h2>
            <button
              onClick={() => handleMonthChange('next')}
              className="p-2 rounded-lg hover:bg-gray-100 text-gray-600"
            >
              <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button
              onClick={() => handleMonthChange('current')}
              className="ml-4 px-3 py-1 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              This Month
            </button>
          </div>
        </div>
      </div>

      {!run ? (
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
          <p className="text-gray-600 mb-4">No payroll run found for {formatMonth(selectedMonth)}</p>
          <button className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700">
            Create Payroll Run
          </button>
        </div>
      ) : (
        <>
          {/* Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
            <InfoCard title="Total Gross Pay">
              <div className="text-2xl font-bold text-gray-900">
                {formatCurrency(run.totalGrossPay, run.currency)}
              </div>
              <div className="text-sm text-gray-600 mt-1">for {run.totalEmployees} employees</div>
            </InfoCard>
            <InfoCard title="Total Deductions">
              <div className="text-2xl font-bold text-gray-900">
                {formatCurrency(run.totalDeductions, run.currency)}
              </div>
              <div className="text-sm text-gray-600 mt-1">tax, PF, LOP</div>
            </InfoCard>
            <InfoCard title="Net Payable">
              <div className="text-2xl font-bold text-green-600">
                {formatCurrency(run.totalNetPay, run.currency)}
              </div>
              <div className="text-sm text-gray-600 mt-1">ready for payout</div>
            </InfoCard>
            <InfoCard title="Employees">
              <div className="text-2xl font-bold text-gray-900">{run.totalEmployees}</div>
              <div className="text-sm text-gray-600 mt-1">in this run</div>
            </InfoCard>
          </div>

          {/* Action Buttons */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-sm font-medium text-gray-700">Run Status:</span>
                <StatusBadge
                  status={run.status.charAt(0).toUpperCase() + run.status.slice(1)}
                  variant={run.status === 'locked' || run.status === 'paid' ? 'active' : run.status === 'processed' ? 'info' : 'warning'}
                />
              </div>
              <div className="flex items-center gap-3">
                {run.status !== 'locked' && run.status !== 'paid' && run.status !== 'approved' && (
                  <button
                    onClick={handleProcessRun}
                    disabled={processMutation.isPending}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium"
                  >
                    {processMutation.isPending ? 'Processing...' : run.status === 'processed' ? 'Reprocess' : 'Process Run'}
                  </button>
                )}
                {run.status === 'processed' && run.status !== 'locked' && (
                  <button
                    onClick={handleLockRun}
                    disabled={lockMutation.isPending}
                    className="px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 disabled:opacity-50 text-sm font-medium"
                  >
                    {lockMutation.isPending ? 'Locking...' : 'Lock Run'}
                  </button>
                )}
                {run.status === 'locked' && (
                  <>
                    <button
                      onClick={handleUnlockRun}
                      disabled={unlockMutation.isPending}
                      className="px-4 py-2 bg-gray-100 text-gray-900 rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-50 text-sm font-medium"
                    >
                      {unlockMutation.isPending ? 'Unlocking...' : 'Unlock'}
                    </button>
                    <button
                      onClick={handleApproveRun}
                      disabled={approveRunMutation.isPending}
                      className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-medium"
                    >
                      {approveRunMutation.isPending ? 'Approving...' : 'Approve Run'}
                    </button>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Payslips Table */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <h2 className="text-lg font-semibold text-gray-900">Monthly Payroll History</h2>
              <p className="text-sm text-gray-600 mt-1">
                Current cycle • {formatMonth(selectedMonth)} • {payslips.length} employees
              </p>
            </div>

            {isLoadingPayslips ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : isErrorPayslips ? (
              <div className="p-12">
                <ErrorState
                  message={payslipsError?.message || 'Failed to load payslips'}
                  onRetry={() => queryClient.invalidateQueries({ queryKey: ['payroll', 'payslips', selectedRunId] })}
                />
              </div>
            ) : (
              <>
                <DataTable columns={columns} data={payslips} emptyMessage="No payslips found" />

                {/* Pagination */}
                {pagination && pagination.totalPages > 1 && (
                  <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                    <div className="text-sm text-gray-700">
                      Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                    </div>
                    <div className="flex gap-2">
                      <button
                        disabled={pagination.page === 1}
                        className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Previous
                      </button>
                      <button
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
        </>
      )}

      {/* Run Payroll Confirmation Modal */}
      <Modal
        isOpen={isRunPayrollModalOpen}
        onClose={() => setIsRunPayrollModalOpen(false)}
        title="Run Payroll"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-700">
              Run payroll for <span className="font-medium">{formatMonth(selectedMonth)}</span>?
            </p>
            {run && (
              <div className="mt-2 p-3 bg-yellow-50 border border-yellow-200 rounded-md">
                <p className="text-sm text-yellow-800">
                  A {run.status} run already exists for this month. It will be processed.
                </p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsRunPayrollModalOpen(false)}
              disabled={runPayrollMutation.isPending}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={() => runPayrollMutation.mutate()}
              disabled={runPayrollMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {runPayrollMutation.isPending ? 'Processing...' : 'Confirm & Process'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

