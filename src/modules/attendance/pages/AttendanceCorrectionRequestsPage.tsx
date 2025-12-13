import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { InfoCard } from '../../../shared/components/InfoCard';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { fetchAttendanceRequests, approveAttendanceRequest, rejectAttendanceRequest } from '../api';
import type { AttendanceRequest, AttendanceRequestStatus } from '../../../shared/types/attendance';
import { clsx } from 'clsx';
import { formatDistanceToNow } from 'date-fns';

const STATUS_TABS: Array<{ id: AttendanceRequestStatus | 'all'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
];

export function AttendanceCorrectionRequestsPage() {
  const queryClient = useQueryClient();
  const { can } = usePermissions();
  const [searchParams, setSearchParams] = useSearchParams();
  const [statusFilter, setStatusFilter] = useState<AttendanceRequestStatus | 'all'>('all');
  const [page, setPage] = useState(1);
  const [selectedRequest, setSelectedRequest] = useState<AttendanceRequest | null>(null);
  const [isDetailsModalOpen, setIsDetailsModalOpen] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [rejectionReason, setRejectionReason] = useState('');

  const canApprove = can('attendance', 'approve');

  const {
    data: requestsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery({
    queryKey: ['attendance-requests', statusFilter, page],
    queryFn: () =>
      fetchAttendanceRequests({
        status: statusFilter,
        page,
        limit: 20,
      }),
    staleTime: 30 * 1000,
  });

  const requests = requestsData?.data || [];
  const pagination = requestsData?.pagination;

  // Handle requestId from URL query parameter (from notification click)
  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (requestId && requests.length > 0) {
      const request = requests.find((r) => r._id === requestId);
      if (request) {
        setSelectedRequest(request);
        setIsDetailsModalOpen(true);
        // Remove requestId from URL after opening modal
        searchParams.delete('requestId');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, setSearchParams, requests]);

  const approveMutation = useMutation({
    mutationFn: (requestId: string) => approveAttendanceRequest(requestId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-requests'] });
      setIsApproveModalOpen(false);
      setSelectedRequest(null);
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ requestId, reason }: { requestId: string; reason: string }) =>
      rejectAttendanceRequest(requestId, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['attendance-requests'] });
      setIsRejectModalOpen(false);
      setSelectedRequest(null);
      setRejectionReason('');
    },
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateTime = (dateString: string) => {
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getRequestTypeLabel = (type: AttendanceRequest['type']) => {
    const labels: Record<AttendanceRequest['type'], string> = {
      'missed-punch': 'Missed Punch',
      'work-from-home': 'Work From Home',
      'on-duty': 'On Duty',
      regularization: 'Regularization',
    };
    return labels[type] || type;
  };

  const handleApprove = (request: AttendanceRequest) => {
    setSelectedRequest(request);
    setIsApproveModalOpen(true);
  };

  const handleReject = (request: AttendanceRequest) => {
    setSelectedRequest(request);
    setRejectionReason('');
    setIsRejectModalOpen(true);
  };

  const handleViewDetails = (request: AttendanceRequest) => {
    setSelectedRequest(request);
    setIsDetailsModalOpen(true);
  };

  const columns = [
    {
      header: 'Employee',
      accessor: (request: AttendanceRequest) => {
        const employee = typeof request.employeeId === 'object' ? request.employeeId : null;
        return (
          <div>
            <div className="font-medium text-gray-900">
              {employee ? `${employee.firstName} ${employee.lastName}` : 'N/A'}
            </div>
            {employee && (
              <div className="text-xs text-gray-500">{employee.employeeCode}</div>
            )}
          </div>
        );
      },
    },
    {
      header: 'Type',
      accessor: (request: AttendanceRequest) => (
        <span className="text-sm text-gray-700">{getRequestTypeLabel(request.type)}</span>
      ),
    },
    {
      header: 'Date(s)',
      accessor: (request: AttendanceRequest) => {
        if (request.startDate && request.endDate) {
          return (
            <span className="text-sm text-gray-700">
              {formatDate(request.startDate)} - {formatDate(request.endDate)}
            </span>
          );
        }
        return <span className="text-sm text-gray-700">{formatDate(request.date)}</span>;
      },
    },
    {
      header: 'Requested Status',
      accessor: (request: AttendanceRequest) => (
        <span className="text-sm text-gray-700 capitalize">{request.requestedStatus}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (request: AttendanceRequest) => (
        <StatusBadge
          status={request.status.charAt(0).toUpperCase() + request.status.slice(1)}
          variant={
            request.status === 'approved'
              ? 'active'
              : request.status === 'rejected'
              ? 'error'
              : request.status === 'pending'
              ? 'warning'
              : 'info'
          }
        />
      ),
    },
    {
      header: 'Requested',
      accessor: (request: AttendanceRequest) => (
        <span className="text-sm text-gray-500">{formatDistanceToNow(new Date(request.createdAt), { addSuffix: true })}</span>
      ),
    },
    {
      header: 'Actions',
      accessor: (request: AttendanceRequest) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleViewDetails(request);
            }}
            className="text-primary-600 hover:text-primary-700 text-sm"
          >
            View
          </button>
          {canApprove && request.status === 'pending' && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleApprove(request);
                }}
                className="text-green-600 hover:text-green-700 text-sm"
              >
                Approve
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  handleReject(request);
                }}
                className="text-red-600 hover:text-red-700 text-sm"
              >
                Reject
              </button>
            </>
          )}
        </div>
      ),
    },
  ];

  if (isLoading) {
    return (
      <PageShell title="Attendance Correction Requests">
        <div className="p-6 flex justify-center">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Attendance Correction Requests">
        <div className="p-6">
          <ErrorState message={(error as Error)?.message || 'Failed to load attendance requests.'} onRetry={() => refetch()} />
        </div>
      </PageShell>
    );
  }

  const pendingCount = requests.filter((r) => r.status === 'pending').length;
  const approvedCount = requests.filter((r) => r.status === 'approved').length;
  const rejectedCount = requests.filter((r) => r.status === 'rejected').length;

  return (
    <PageShell title="Attendance Correction Requests">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Attendance Correction Requests</h1>
              <p className="text-sm text-gray-600">Review and approve/reject attendance correction requests from employees.</p>
            </div>
          </div>
        </div>

        {/* Status Tabs */}
        <div className="flex items-center gap-2 mb-6">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => {
                setStatusFilter(tab.id);
                setPage(1);
              }}
              className={clsx(
                'px-3 py-1.5 text-sm rounded-lg',
                statusFilter === tab.id
                  ? 'bg-primary-100 text-primary-700 border border-primary-200'
                  : 'text-gray-700 border border-gray-200 hover:bg-gray-50'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
          <InfoCard title="Pending Requests">
            <div className="text-2xl font-bold text-orange-600">{pendingCount}</div>
            <div className="text-sm text-gray-600 mt-1">Awaiting review</div>
          </InfoCard>
          <InfoCard title="Approved">
            <div className="text-2xl font-bold text-green-600">{approvedCount}</div>
            <div className="text-sm text-gray-600 mt-1">This period</div>
          </InfoCard>
          <InfoCard title="Rejected">
            <div className="text-2xl font-bold text-red-600">{rejectedCount}</div>
            <div className="text-sm text-gray-600 mt-1">This period</div>
          </InfoCard>
        </div>

        {/* Requests Table */}
        <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
          <DataTable
            columns={columns}
            data={requests}
            emptyMessage="No attendance correction requests found."
            onRowClick={handleViewDetails}
          />

          {pagination && pagination.totalPages > 1 && (
            <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-700">
                Showing {((pagination.page - 1) * pagination.limit) + 1}-
                {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={pagination.page === 1}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => p + 1)}
                  disabled={pagination.page >= pagination.totalPages}
                  className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Request Details Modal */}
        {isDetailsModalOpen && selectedRequest && (
          <Modal
            isOpen={isDetailsModalOpen}
            onClose={() => {
              setIsDetailsModalOpen(false);
              setSelectedRequest(null);
            }}
            title={`Request #${selectedRequest._id.slice(-6)}`}
            size="lg"
          >
            <div className="space-y-6">
              <div className="grid grid-cols-2 gap-4">
                <InfoCard title="Employee Information">
                  {(() => {
                    const employee = typeof selectedRequest.employeeId === 'object' ? selectedRequest.employeeId : null;
                    return (
                      <KeyValueList
                        items={[
                          {
                            label: 'Name',
                            value: employee ? `${employee.firstName} ${employee.lastName}` : 'N/A',
                          },
                          {
                            label: 'Employee Code',
                            value: employee?.employeeCode || 'N/A',
                          },
                          {
                            label: 'Department',
                            value:
                              employee?.department && typeof employee.department === 'object'
                                ? employee.department.name
                                : 'N/A',
                          },
                        ]}
                      />
                    );
                  })()}
                </InfoCard>

                <InfoCard title="Request Information">
                  <KeyValueList
                    items={[
                      { label: 'Type', value: getRequestTypeLabel(selectedRequest.type) },
                      {
                        label: 'Date(s)',
                        value:
                          selectedRequest.startDate && selectedRequest.endDate
                            ? `${formatDate(selectedRequest.startDate)} - ${formatDate(selectedRequest.endDate)}`
                            : formatDate(selectedRequest.date),
                      },
                      { label: 'Requested Status', value: selectedRequest.requestedStatus },
                      {
                        label: 'Status',
                        value: (
                          <StatusBadge
                            status={selectedRequest.status.charAt(0).toUpperCase() + selectedRequest.status.slice(1)}
                            variant={
                              selectedRequest.status === 'approved'
                                ? 'active'
                                : selectedRequest.status === 'rejected'
                                ? 'error'
                                : 'warning'
                            }
                          />
                        ),
                      },
                    ]}
                  />
                </InfoCard>
              </div>

              <InfoCard title="Reason">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{selectedRequest.reason}</p>
              </InfoCard>

              {selectedRequest.attachments && selectedRequest.attachments.length > 0 && (
                <InfoCard title="Attachments">
                  <div className="space-y-2">
                    {selectedRequest.attachments.map((attachment, index) => (
                      <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                        <span className="text-sm text-gray-700 truncate flex-1">
                          {attachment.split('/').pop() || `Attachment ${index + 1}`}
                        </span>
                        <a
                          href={attachment}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="ml-2 px-3 py-1 text-xs bg-primary-600 text-white rounded hover:bg-primary-700"
                        >
                          View
                        </a>
                      </div>
                    ))}
                  </div>
                </InfoCard>
              )}

              {selectedRequest.approvedBy && (
                <InfoCard title="Approval Information">
                  <KeyValueList
                    items={[
                      {
                        label: 'Approved By',
                        value:
                          typeof selectedRequest.approvedBy === 'object'
                            ? selectedRequest.approvedBy.email
                            : 'N/A',
                      },
                      {
                        label: 'Approved At',
                        value: selectedRequest.approvedAt ? formatDateTime(selectedRequest.approvedAt) : 'N/A',
                      },
                      ...(selectedRequest.rejectionReason
                        ? [{ label: 'Rejection Reason', value: selectedRequest.rejectionReason }]
                        : []),
                    ]}
                  />
                </InfoCard>
              )}

              <div className="flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-200">
                <span>Created: {formatDateTime(selectedRequest.createdAt)}</span>
                <span>Updated: {formatDateTime(selectedRequest.updatedAt)}</span>
              </div>

              {canApprove && selectedRequest.status === 'pending' && (
                <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
                  <button
                    onClick={() => {
                      setIsDetailsModalOpen(false);
                      handleReject(selectedRequest);
                    }}
                    className="px-4 py-2 text-sm border border-red-300 text-red-700 rounded-md hover:bg-red-50"
                  >
                    Reject
                  </button>
                  <button
                    onClick={() => {
                      setIsDetailsModalOpen(false);
                      handleApprove(selectedRequest);
                    }}
                    className="px-4 py-2 text-sm bg-green-600 text-white rounded-md hover:bg-green-700"
                  >
                    Approve
                  </button>
                </div>
              )}
            </div>
          </Modal>
        )}

        {/* Approve Confirmation Modal */}
        {isApproveModalOpen && selectedRequest && (
          <Modal
            isOpen={isApproveModalOpen}
            onClose={() => {
              setIsApproveModalOpen(false);
              setSelectedRequest(null);
            }}
            title="Approve Attendance Request"
            size="md"
          >
            <div className="space-y-4">
              <p className="text-sm text-gray-700">
                Are you sure you want to approve this attendance correction request?
              </p>
              <div className="bg-gray-50 p-3 rounded-md">
                <p className="text-sm font-medium text-gray-900">
                  {typeof selectedRequest.employeeId === 'object'
                    ? `${selectedRequest.employeeId.firstName} ${selectedRequest.employeeId.lastName}`
                    : 'Employee'}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {getRequestTypeLabel(selectedRequest.type)} - {formatDate(selectedRequest.date || selectedRequest.startDate)}
                </p>
              </div>
              {approveMutation.isError && (
                <div className="text-sm text-red-600">
                  {(approveMutation.error as Error)?.message || 'Failed to approve request.'}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsApproveModalOpen(false);
                    setSelectedRequest(null);
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => approveMutation.mutate(selectedRequest._id)}
                  disabled={approveMutation.isPending}
                  className="px-4 py-2 text-sm bg-green-600 text-white rounded-md hover:bg-green-700 disabled:opacity-50"
                >
                  {approveMutation.isPending ? 'Approving...' : 'Approve Request'}
                </button>
              </div>
            </div>
          </Modal>
        )}

        {/* Reject Confirmation Modal */}
        {isRejectModalOpen && selectedRequest && (
          <Modal
            isOpen={isRejectModalOpen}
            onClose={() => {
              setIsRejectModalOpen(false);
              setSelectedRequest(null);
              setRejectionReason('');
            }}
            title="Reject Attendance Request"
            size="md"
          >
            <div className="space-y-4">
              <p className="text-sm text-gray-700">
                Are you sure you want to reject this attendance correction request?
              </p>
              <div className="bg-gray-50 p-3 rounded-md">
                <p className="text-sm font-medium text-gray-900">
                  {typeof selectedRequest.employeeId === 'object'
                    ? `${selectedRequest.employeeId.firstName} ${selectedRequest.employeeId.lastName}`
                    : 'Employee'}
                </p>
                <p className="text-xs text-gray-600 mt-1">
                  {getRequestTypeLabel(selectedRequest.type)} - {formatDate(selectedRequest.date || selectedRequest.startDate)}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Rejection Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  placeholder="Please provide a reason for rejection..."
                />
              </div>
              {rejectMutation.isError && (
                <div className="text-sm text-red-600">
                  {(rejectMutation.error as Error)?.message || 'Failed to reject request.'}
                </div>
              )}
              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsRejectModalOpen(false);
                    setSelectedRequest(null);
                    setRejectionReason('');
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!rejectionReason.trim()) {
                      alert('Please provide a rejection reason.');
                      return;
                    }
                    rejectMutation.mutate({ requestId: selectedRequest._id, reason: rejectionReason });
                  }}
                  disabled={rejectMutation.isPending || !rejectionReason.trim()}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  {rejectMutation.isPending ? 'Rejecting...' : 'Reject Request'}
                </button>
              </div>
            </div>
          </Modal>
        )}
      </div>
    </PageShell>
  );
}

