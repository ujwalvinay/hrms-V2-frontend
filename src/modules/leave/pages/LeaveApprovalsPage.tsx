import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useAuth } from '../../../shared/hooks/useAuth';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import type { LeaveRequest, PaginatedResponse } from '../../../shared/types/leave';
import type { PaginationInfo } from '../../../shared/types/employee';

export function LeaveApprovalsPage() {
  const queryClient = useQueryClient();
  const { currentUser } = useAuth();
  const [filters, setFilters] = useState({
    page: 1,
    limit: 20,
  });
  const [rejectModalOpen, setRejectModalOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');

  // Fetch requests that need approval (to-approve endpoint)
  const {
    data: requestsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<LeaveRequest>>({
    queryKey: ['leave-requests-to-approve', filters],
    queryFn: async (): Promise<PaginatedResponse<LeaveRequest>> => {
      const params = new URLSearchParams();
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());

      const response = await apiClient.get<ApiResponse<LeaveRequest[]> & { pagination: PaginationInfo }>(
        `/api/v1/leave/requests/to-approve?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: LeaveRequest[];
        pagination: PaginationInfo;
      };

      // Filter to only pending requests
      const pendingRequests = (responseData?.data || []).filter((r) => r.status === 'pending');

      return {
        data: pendingRequests,
        pagination: responseData?.pagination || {
          page: filters.page || 1,
          limit: filters.limit || 20,
          total: pendingRequests.length,
          totalPages: Math.ceil(pendingRequests.length / (filters.limit || 20)),
        },
      };
    },
    enabled: !!currentUser,
    staleTime: 30000,
  });

  // Approve mutation
  const approveMutation = useMutation({
    mutationFn: async (requestId: string) => {
      const response = await apiClient.post<ApiResponse<LeaveRequest>>(`/api/v1/leave/requests/${requestId}/approve`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-requests-to-approve'] });
      refetch();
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
      queryClient.invalidateQueries({ queryKey: ['leave-requests-to-approve'] });
      refetch();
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

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load leave requests'} onRetry={() => refetch()} />
      </div>
    );
  }

  const requests = requestsData?.data || [];
  const pagination = requestsData?.pagination;

  const columns = [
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
      accessor: (request: LeaveRequest) => (
        <StatusBadge status={request.status.charAt(0).toUpperCase() + request.status.slice(1)} variant="warning" />
      ),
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
        </div>
      ),
    },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Leave Approvals</h1>
        <p className="text-sm text-gray-600">Review and approve pending leave requests assigned to you.</p>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <DataTable columns={columns} data={requests} emptyMessage="No pending leave requests to approve" />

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
    </div>
  );
}

