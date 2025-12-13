import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Tabs } from '../../../shared/components/Tabs';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import { InfoCard } from '../../../shared/components/InfoCard';
import { clsx } from 'clsx';
import type { LeaveRequest, LeaveRequestFilters, PaginatedResponse, LeaveBalance, LeaveType } from '../../../shared/types/leave';
import type { PaginationInfo } from '../../../shared/types/employee';
import { useDepartments } from '../../../shared/hooks/useDepartments';

export function LeaveManagementPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'balances' | 'requests'>('balances');
  const [filters, setFilters] = useState<LeaveRequestFilters>({
    page: 1,
    limit: 20,
  });
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [balanceFilters, setBalanceFilters] = useState({
    employeeId: '',
    department: '',
    leaveTypeId: '',
  });

  // Map tab to status filter for requests
  const statusFilter = (filters.status as any) === 'all' ? undefined : filters.status;

  // Fetch leave types
  const { data: leaveTypes = [] } = useQuery<LeaveType[]>({
    queryKey: ['leave-types'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<LeaveType[]>>('/api/v1/leave/types?status=active&limit=100');
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    staleTime: 5 * 60 * 1000,
  });

  const { data: departmentsData } = useDepartments();

  // Fetch leave requests
  const {
    data: requestsData,
    isLoading: isLoadingRequests,
    isError: isErrorRequests,
    error: requestsError,
    refetch: refetchRequests,
  } = useQuery<PaginatedResponse<LeaveRequest>>({
    queryKey: ['leave-requests', { ...filters, status: statusFilter }],
    queryFn: async (): Promise<PaginatedResponse<LeaveRequest>> => {
      const params = new URLSearchParams();
      if (filters.employeeId) params.append('employeeId', filters.employeeId);
      if (filters.leaveTypeId) params.append('leaveTypeId', filters.leaveTypeId);
      if (statusFilter) params.append('status', statusFilter);
      if (filters.startDate) params.append('startDate', filters.startDate);
      if (filters.endDate) params.append('endDate', filters.endDate);
      if (filters.approverId) params.append('approverId', filters.approverId);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());
      if (filters.sort) params.append('sort', filters.sort);

      const response = await apiClient.get<ApiResponse<LeaveRequest[]> & { pagination: PaginationInfo }>(
        `/api/v1/leave/requests?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: LeaveRequest[];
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
    enabled: activeTab === 'requests',
    staleTime: 15000,
    refetchInterval: 15000,
  });

  // Fetch employees for balances
  const { data: employeesData } = useQuery({
    queryKey: ['employees-for-balances', balanceFilters],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', '1');
      params.append('limit', '50');
      if (balanceFilters.department) params.append('department', balanceFilters.department);
      if (balanceFilters.employeeId) params.append('search', balanceFilters.employeeId);

      const response = await apiClient.get<ApiResponse<any[]> & { pagination: any }>(
        `/api/v1/employees?${params.toString()}`
      );
      const responseData = response.data as unknown as {
        success: boolean;
        data: any[];
        pagination: any;
      };
      return Array.isArray(responseData?.data) ? responseData.data : [];
    },
    enabled: activeTab === 'balances',
    staleTime: 60000,
  });

  // Fetch balances for each employee
  const { data: allBalances } = useQuery({
    queryKey: ['all-leave-balances', employeesData?.map((e: any) => e._id)],
    queryFn: async () => {
      if (!employeesData || employeesData.length === 0) return [];
      const currentYear = new Date().getFullYear().toString();
      const balancePromises = employeesData.map(async (employee: any) => {
        try {
          const response = await apiClient.get<ApiResponse<LeaveBalance[]>>(
            `/api/v1/leave/balances/${employee._id}?period=${currentYear}`
          );
          return {
            employeeId: employee._id,
            balances: Array.isArray(response.data.data) ? response.data.data : [],
          };
        } catch {
          return { employeeId: employee._id, balances: [] };
        }
      });
      return Promise.all(balancePromises);
    },
    enabled: activeTab === 'balances' && !!employeesData && employeesData.length > 0,
  });

  // Calculate aggregated balances
  const aggregatedBalances = allBalances?.reduce((acc, item) => {
    item.balances.forEach((balance: LeaveBalance) => {
      const leaveTypeId = typeof balance.leaveTypeId === 'object' ? balance.leaveTypeId._id : balance.leaveTypeId;
      if (!acc[leaveTypeId]) {
        acc[leaveTypeId] = {
          leaveTypeName: typeof balance.leaveTypeId === 'object' ? balance.leaveTypeId.name : 'Unknown',
          totalEntitled: 0,
          totalUsed: 0,
          totalRemaining: 0,
          totalCarriedForward: 0,
        };
      }
      const entitled = balance.openingBalance + balance.accrued + balance.carriedForward;
      acc[leaveTypeId].totalEntitled += entitled;
      acc[leaveTypeId].totalUsed += balance.used;
      acc[leaveTypeId].totalRemaining += balance.currentBalance;
      acc[leaveTypeId].totalCarriedForward += balance.carriedForward;
    });
    return acc;
  }, {} as Record<string, { leaveTypeName: string; totalEntitled: number; totalUsed: number; totalRemaining: number; totalCarriedForward: number }>) || {};

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const response = await apiClient.post<ApiResponse<LeaveRequest>>(`/api/v1/leave/requests/${requestId}/approve`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      queryClient.invalidateQueries({ queryKey: ['all-leave-balances'] });
      queryClient.invalidateQueries({ queryKey: ['employee-leave'] });
      refetchRequests();
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async ({ requestId, reason }: { requestId: string; reason: string }) => {
      const response = await apiClient.post<ApiResponse<LeaveRequest>>(
        `/api/v1/leave/requests/${requestId}/reject`,
        { rejectionReason: reason }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-requests'] });
      refetchRequests();
      setRejectModalOpen(false);
      setSelectedRequestId(null);
      setRejectionReason('');
    },
  });

  const handleApprove = (requestId: string) => {
    if (confirm('Are you sure you want to approve this leave request?')) {
      approveMutation.mutate(requestId);
    }
  };

  const handleReject = (requestId: string) => {
    setSelectedRequestId(requestId);
    setRejectModalOpen(true);
  };

  const handleRejectConfirm = () => {
    if (!selectedRequestId || !rejectionReason.trim()) {
      alert('Please provide a rejection reason');
      return;
    }
    rejectMutation.mutate({ requestId: selectedRequestId, reason: rejectionReason });
  };

  const handleViewDetails = async (request: LeaveRequest) => {
    try {
      const response = await apiClient.get<ApiResponse<LeaveRequest>>(`/api/v1/leave/requests/${request._id}`);
      setSelectedRequest(response.data.data);
      setDetailsModalOpen(true);
    } catch (error) {
      console.error('Failed to fetch request details:', error);
    }
  };

  const handleViewEmployeeBalances = (employeeId: string) => {
    navigate(`/admin/employees/${employeeId}?tab=leave`);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getEmployee = (request: LeaveRequest) => {
    if (typeof request.employeeId === 'object' && request.employeeId !== null) {
      return request.employeeId;
    }
    return null;
  };

  const getLeaveType = (request: LeaveRequest) => {
    if (typeof request.leaveTypeId === 'object' && request.leaveTypeId !== null) {
      return request.leaveTypeId;
    }
    return null;
  };

  const getApprover = (request: LeaveRequest) => {
    if (request.approverId && typeof request.approverId === 'object') {
      if ('firstName' in request.approverId && request.approverId.firstName) {
        return `${request.approverId.firstName} ${request.approverId.lastName || ''}`.trim();
      }
      return request.approverId.email || 'N/A';
    }
    return 'N/A';
  };

  const getEmployeeName = (request: LeaveRequest) => {
    const employee = getEmployee(request);
    if (employee && 'firstName' in employee) {
      return `${employee.firstName} ${employee.lastName}`;
    }
    return 'N/A';
  };

  const getEmployeeCode = (request: LeaveRequest) => {
    const employee = getEmployee(request);
    if (employee && 'employeeCode' in employee) {
      return employee.employeeCode;
    }
    return 'N/A';
  };

  const rawRequests = requestsData?.data || [];
  const requests =
    statusFilter === 'cancelled'
      ? rawRequests
      : rawRequests.filter((req) => req.status !== 'cancelled');
  const pagination = requestsData?.pagination;

  const tabs = [
    { id: 'balances', label: 'Leave Balances' },
    { id: 'requests', label: 'Leave Requests' },
  ];

  // Request columns
  const requestColumns = [
    {
      header: 'Date Range',
      accessor: (request: LeaveRequest) => (
        <div className="text-sm">
          {formatDate(request.startDate)} - {formatDate(request.endDate)}
        </div>
      ),
    },
    {
      header: 'Employee',
      accessor: (request: LeaveRequest) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{getEmployeeName(request)}</div>
          <div className="text-xs text-gray-500">{getEmployeeCode(request)}</div>
        </div>
      ),
    },
    {
      header: 'Leave Type',
      accessor: (request: LeaveRequest) => {
        const leaveType = getLeaveType(request);
        return <span className="text-sm">{leaveType && 'name' in leaveType ? leaveType.name : 'N/A'}</span>;
      },
    },
    {
      header: 'Days',
      accessor: (request: LeaveRequest) => (
        <span className="text-sm font-medium">{request.totalDays}</span>
      ),
    },
    {
      header: 'Reason',
      accessor: (request: LeaveRequest) => (
        <span className="text-sm text-gray-600 truncate max-w-xs inline-block" title={request.reason}>
          {request.reason}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: (request: LeaveRequest) => {
        const variantMap: Record<LeaveRequest['status'], 'active' | 'error' | 'warning' | 'info'> = {
          approved: 'active',
          rejected: 'error',
          pending: 'warning',
          cancelled: 'info',
        };
        return (
          <StatusBadge
            status={request.status.charAt(0).toUpperCase() + request.status.slice(1)}
            variant={variantMap[request.status]}
          />
        );
      },
    },
    {
      header: 'Approver',
      accessor: (request: LeaveRequest) => <span className="text-sm">{getApprover(request)}</span>,
    },
    {
      header: 'Requested On',
      accessor: (request: LeaveRequest) => <span className="text-sm">{formatDate(request.createdAt)}</span>,
    },
    {
      header: 'Actions',
      accessor: (request: LeaveRequest) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleViewDetails(request);
            }}
            className="text-sm text-primary-600 hover:text-primary-800 font-medium"
          >
            View
          </button>
          {request.status === 'pending' && (
            <>
              <span className="text-gray-300">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove(request._id);
                }}
                className="text-sm text-green-600 hover:text-green-800 font-medium"
              >
                Approve
              </button>
              <span className="text-gray-300">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleReject(request._id);
                }}
                className="text-sm text-red-600 hover:text-red-800 font-medium"
              >
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  // Balance columns
  const balanceColumns = [
    {
      header: 'Employee',
      accessor: (employee: any) => (
        <div>
          <div className="text-sm font-medium text-gray-900">
            {employee.firstName} {employee.lastName}
          </div>
          <div className="text-xs text-gray-500">
            {employee.employeeCode} · {typeof employee.department === 'object' ? employee.department?.name : 'N/A'}
          </div>
        </div>
      ),
    },
    ...leaveTypes.map((type) => ({
      header: type.name,
      accessor: (employee: any) => {
        const employeeBalances = allBalances?.find((b) => b.employeeId === employee._id)?.balances || [];
        const balance = employeeBalances.find(
          (b: LeaveBalance) => (typeof b.leaveTypeId === 'object' ? b.leaveTypeId._id : b.leaveTypeId) === type._id
        );
        if (!balance) return <span className="text-sm text-gray-400">-</span>;
        const entitled = balance.openingBalance + balance.accrued + balance.carriedForward;
        return (
          <div className="text-sm">
            <div className="font-medium text-gray-900">{balance.currentBalance.toFixed(1)}</div>
            <div className="text-xs text-gray-500">
              {balance.used.toFixed(1)} / {entitled.toFixed(1)}
            </div>
          </div>
        );
      },
    })),
    {
      header: 'Actions',
      accessor: (employee: any) => (
        <button
          onClick={() => handleViewEmployeeBalances(employee._id)}
          className="text-sm text-primary-600 hover:text-primary-800 font-medium"
        >
          View balances in employee profile →
        </button>
      ),
    },
  ];

  return (
    <PageShell title="Leave Management">
      <div className="p-6 w-full max-w-full">
        {/* Tabs */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
          <Tabs tabs={tabs} activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab as any)} />
        </div>

        {activeTab === 'balances' && (
          <>
            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  placeholder="Search employee..."
                  value={balanceFilters.employeeId}
                  onChange={(e) => setBalanceFilters((prev) => ({ ...prev, employeeId: e.target.value }))}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
                />
                <select
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                  value={balanceFilters.department}
                  onChange={(e) => setBalanceFilters((prev) => ({ ...prev, department: e.target.value }))}
                >
                  <option value="">All departments</option>
                  {departmentsData?.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
                <select
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                  value={balanceFilters.leaveTypeId}
                  onChange={(e) => setBalanceFilters((prev) => ({ ...prev, leaveTypeId: e.target.value }))}
                >
                  <option value="">All leave types</option>
                  {leaveTypes?.map((type) => (
                    <option key={type._id} value={type._id}>
                      {type.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
              {/* Main Table */}
              <div className="lg:col-span-3">
                <div className="bg-white rounded-lg shadow-sm border border-gray-200">
                  {employeesData && employeesData.length > 0 ? (
                    <DataTable columns={balanceColumns} data={employeesData} emptyMessage="No employees found" />
                  ) : (
                    <div className="p-12 text-center text-gray-500">No employees found</div>
                  )}
                </div>
              </div>

              {/* Right Sidebar - Balances as of today */}
              <div className="space-y-6">
                <InfoCard title="Balances as of today">
                  {Object.keys(aggregatedBalances).length > 0 ? (
                    <div className="space-y-4">
                      {Object.entries(aggregatedBalances).map(([leaveTypeId, summary]) => (
                        <div key={leaveTypeId} className="border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                          <div className="text-sm font-semibold text-gray-900 mb-2">{summary.leaveTypeName}</div>
                          <div className="space-y-1 text-xs">
                            <div className="flex justify-between">
                              <span className="text-gray-600">Remaining:</span>
                              <span className="font-medium text-gray-900">{summary.totalRemaining.toFixed(1)} days</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Used:</span>
                              <span className="font-medium text-gray-900">{summary.totalUsed.toFixed(1)} days</span>
                            </div>
                            <div className="flex justify-between">
                              <span className="text-gray-600">Entitled:</span>
                              <span className="font-medium text-gray-900">{summary.totalEntitled.toFixed(1)} days</span>
                            </div>
                            {summary.totalCarriedForward > 0 && (
                              <div className="flex justify-between">
                                <span className="text-gray-600">Carried Forward:</span>
                                <span className="font-medium text-gray-900">{summary.totalCarriedForward.toFixed(1)} days</span>
                              </div>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-sm text-gray-500">No balance data available</div>
                  )}
                </InfoCard>
              </div>
            </div>
          </>
        )}

        {activeTab === 'requests' && (
          <>
            {/* Filters */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
              <div className="flex items-center gap-2 flex-wrap mb-3">
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, status: undefined, page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    !filters.status || (filters.status as any) === 'all'
                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                      : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                  )}
                >
                  All
                </button>
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, status: 'pending', page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    filters.status === 'pending'
                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                      : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                  )}
                >
                  Pending
                </button>
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, status: 'approved', page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    filters.status === 'approved'
                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                      : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                  )}
                >
                  Approved
                </button>
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, status: 'rejected', page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    filters.status === 'rejected'
                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                      : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                  )}
                >
                  Rejected
                </button>
                <button
                  onClick={() => setFilters((prev) => ({ ...prev, status: 'cancelled', page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    filters.status === 'cancelled'
                      ? 'bg-primary-100 text-primary-700 border border-primary-300'
                      : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                  )}
                >
                  Cancelled
                </button>
              </div>
              <div className="flex items-center gap-2 flex-wrap">
                <input
                  type="text"
                  placeholder="Search employee..."
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
                  onChange={(e) => setFilters((prev) => ({ ...prev, employeeId: e.target.value || undefined, page: 1 }))}
                />
                <input
                  type="date"
                  placeholder="Start date"
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
                  onChange={(e) => setFilters((prev) => ({ ...prev, startDate: e.target.value || undefined, page: 1 }))}
                />
                <input
                  type="date"
                  placeholder="End date"
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
                  onChange={(e) => setFilters((prev) => ({ ...prev, endDate: e.target.value || undefined, page: 1 }))}
                />
              </div>
            </div>

            {/* Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              {isLoadingRequests ? (
                <div className="p-12 flex justify-center">
                  <Spinner size="lg" />
                </div>
              ) : isErrorRequests ? (
                <div className="p-6">
                  <ErrorState message={requestsError?.message || 'Failed to load leave requests'} onRetry={() => refetchRequests()} />
                </div>
              ) : (
                <>
                  <DataTable columns={requestColumns} data={requests} emptyMessage="No leave requests found" />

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
          </>
        )}
      </div>

      {/* Reject Modal */}
      <Modal
        isOpen={rejectModalOpen}
        onClose={() => {
          setRejectModalOpen(false);
          setSelectedRequestId(null);
          setRejectionReason('');
        }}
        title="Reject Leave Request"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Rejection Reason <span className="text-red-500">*</span>
            </label>
            <textarea
              value={rejectionReason}
              onChange={(e) => setRejectionReason(e.target.value)}
              placeholder="Please provide a reason for rejection..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              rows={4}
            />
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => {
                setRejectModalOpen(false);
                setSelectedRequestId(null);
                setRejectionReason('');
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleRejectConfirm}
              disabled={!rejectionReason.trim() || rejectMutation.isPending}
              className="px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {rejectMutation.isPending ? 'Rejecting...' : 'Reject Request'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Details Modal */}
      <Modal
        isOpen={detailsModalOpen}
        onClose={() => {
          setDetailsModalOpen(false);
          setSelectedRequest(null);
        }}
        title="Leave Request Details"
        size="lg"
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="text-sm font-medium text-gray-700">Employee</label>
                <p className="text-sm text-gray-900 mt-1">{getEmployeeName(selectedRequest)} ({getEmployeeCode(selectedRequest)})</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Leave Type</label>
                <p className="text-sm text-gray-900 mt-1">
                  {getLeaveType(selectedRequest) && 'name' in getLeaveType(selectedRequest)!
                    ? getLeaveType(selectedRequest)!.name
                    : 'N/A'}
                </p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Start Date</label>
                <p className="text-sm text-gray-900 mt-1">{formatDate(selectedRequest.startDate)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">End Date</label>
                <p className="text-sm text-gray-900 mt-1">{formatDate(selectedRequest.endDate)}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Total Days</label>
                <p className="text-sm text-gray-900 mt-1">{selectedRequest.totalDays}</p>
              </div>
              <div>
                <label className="text-sm font-medium text-gray-700">Status</label>
                <div className="mt-1">
                  <StatusBadge
                    status={selectedRequest.status.charAt(0).toUpperCase() + selectedRequest.status.slice(1)}
                    variant={
                      selectedRequest.status === 'approved'
                        ? 'active'
                        : selectedRequest.status === 'rejected'
                        ? 'error'
                        : selectedRequest.status === 'pending'
                        ? 'warning'
                        : 'info'
                    }
                  />
                </div>
              </div>
              <div className="col-span-2">
                <label className="text-sm font-medium text-gray-700">Reason</label>
                <p className="text-sm text-gray-900 mt-1">{selectedRequest.reason}</p>
              </div>
              {selectedRequest.rejectionReason && (
                <div className="col-span-2">
                  <label className="text-sm font-medium text-gray-700">Rejection Reason</label>
                  <p className="text-sm text-red-600 mt-1">{selectedRequest.rejectionReason}</p>
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>
    </PageShell>
  );
}

