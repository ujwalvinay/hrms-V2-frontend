import { useMemo, useState, useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { useAuth } from '../../../shared/hooks/useAuth';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import type { LeaveBalance, LeaveRequest, LeaveType } from '../../../shared/types/leave';
import { fetchFirstEmployeeByEmail } from '../../employees/api';
import { fetchLeaveTypes, fetchMyLeaveRequests, createLeaveRequest, cancelLeaveRequest } from '../../leave/api';
import { useLeaveBalances } from '../../../shared/hooks/useLeaveBalances';
import { LeaveBalanceCard } from '../../../shared/components/LeaveBalanceCard';

const STATUS_TABS: Array<{ id: 'all' | 'pending' | 'approved' | 'rejected' | 'cancelled'; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'pending', label: 'Pending' },
  { id: 'approved', label: 'Approved' },
  { id: 'rejected', label: 'Rejected' },
  { id: 'cancelled', label: 'Cancelled' },
];

export default function MyLeavePage() {
  const { currentUser } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();
  const employeeId = currentUser?.employeeId || null;
  const userEmail = currentUser?.email || '';
  const queryClient = useQueryClient();

  const [activeStatus, setActiveStatus] = useState<(typeof STATUS_TABS)[number]['id']>('all');
  const [newLeaveOpen, setNewLeaveOpen] = useState(false);
  const [selectedRequestId, setSelectedRequestId] = useState<string | null>(null);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [leaveTypeId, setLeaveTypeId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [partDayOption, setPartDayOption] = useState<'full' | 'first-half' | 'second-half'>('full');
  const [reason, setReason] = useState('');
  const [formError, setFormError] = useState<string | null>(null);

  // Fallback lookup if employeeId missing
  const {
    data: employeeByEmail,
    isLoading: isSearchingByEmail,
    isError: isSearchError,
    error: searchError,
  } = useQuery({
    queryKey: ['employee', 'self', 'leave', 'by-email', userEmail],
    queryFn: () => fetchFirstEmployeeByEmail(userEmail),
    enabled: !employeeId && !!userEmail,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedEmployeeId = employeeId || employeeByEmail?._id || null;

  const { data: leaveTypes = [], isLoading: leaveTypesLoading } = useQuery<LeaveType[]>({
    queryKey: ['leave', 'types'],
    queryFn: fetchLeaveTypes,
    staleTime: 5 * 60 * 1000,
  });

  const {
    data: balances = [],
    isLoading: balancesLoading,
    isError: balancesError,
    error: balancesErr,
    refetch: refetchBalances,
  } = useLeaveBalances({ isSelf: true });

  const {
    data: requests = [],
    isLoading: requestsLoading,
    isError: requestsError,
    error: requestsErr,
    refetch: refetchRequests,
  } = useQuery<LeaveRequest[]>({
    queryKey: ['leave', 'my', 'requests', resolvedEmployeeId, activeStatus],
    enabled: !!resolvedEmployeeId,
    queryFn: () =>
      fetchMyLeaveRequests({
        employeeId: resolvedEmployeeId!,
        status: activeStatus === 'all' ? undefined : activeStatus,
      }),
  });

  // Handle requestId from URL query parameter (from notification click)
  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (requestId && requests.length > 0) {
      const request = requests.find((r) => r._id === requestId);
      if (request) {
        setSelectedRequestId(requestId);
        setDetailsModalOpen(true);
        // Switch to the appropriate status tab if needed
        if (request.status !== activeStatus && activeStatus !== 'all') {
          setActiveStatus('all'); // Show all to find the request
        }
        // Remove requestId from URL after opening modal
        searchParams.delete('requestId');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, requests, activeStatus, setSearchParams]);

  const createMutation = useMutation({
    mutationFn: async () => {
      if (!leaveTypeId || !startDate || !endDate) {
        throw new Error('Please fill required fields.');
      }
      const start = new Date(startDate);
      const end = new Date(endDate);
      if (isNaN(start.getTime()) || isNaN(end.getTime())) throw new Error('Invalid dates.');
      if (end < start) throw new Error('End date cannot be before start date.');
      const dayMs = 1000 * 60 * 60 * 24;
      const totalDaysRaw = Math.floor((end.getTime() - start.getTime()) / dayMs) + 1;
      const totalDays =
        partDayOption === 'first-half' || partDayOption === 'second-half' ? 0.5 : totalDaysRaw;

      return createLeaveRequest({
        leaveTypeId,
        startDate: start.toISOString(),
        endDate: end.toISOString(),
        totalDays,
        partDayOption: partDayOption === 'full' ? undefined : partDayOption,
        reason,
      });
    },
    onSuccess: () => {
      setNewLeaveOpen(false);
      setLeaveTypeId('');
      setStartDate('');
      setEndDate('');
      setPartDayOption('full');
      setReason('');
      setFormError(null);
      queryClient.invalidateQueries({ queryKey: ['leave', 'my', 'balances'] });
      queryClient.invalidateQueries({ queryKey: ['leave', 'my', 'requests'] });
    },
    onError: (err: any) => {
      const msg =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to submit leave request. Please check your inputs.';
      setFormError(msg);
    },
  });

  const cancelMutation = useMutation({
    mutationFn: (id: string) => cancelLeaveRequest(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave', 'my', 'balances'] });
      queryClient.invalidateQueries({ queryKey: ['leave', 'my', 'requests'] });
    },
    onError: (err: any) => {
      alert(
        err?.response?.data?.message ||
          err?.message ||
          'Failed to cancel leave request. Only pending requests can be cancelled.'
      );
    },
  });

  const handleCancel = (id: string) => {
    if (!confirm('Cancel this leave request?')) return;
    cancelMutation.mutate(id);
  };

  if (!resolvedEmployeeId) {
    return (
      <div className="p-6">
        {isSearchingByEmail ? (
          <div className="flex items-center gap-2 text-gray-700">
            <Spinner size="sm" />
            <span>Looking up your employee record...</span>
          </div>
        ) : isSearchError ? (
          <ErrorState message={(searchError as Error)?.message || 'Failed to find your employee record.'} />
        ) : (
          <ErrorState message="Your account is not linked to an employee record." />
        )}
      </div>
    );
  }

  if (balancesLoading || requestsLoading || leaveTypesLoading) {
    return (
      <div className="p-6 flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (balancesError || requestsError) {
    return (
      <div className="p-6">
        <ErrorState
          message={(balancesErr as Error)?.message || (requestsErr as Error)?.message || 'Failed to load leave data.'}
          onRetry={() => {
            refetchBalances();
            refetchRequests();
          }}
        />
      </div>
    );
  }

  const balancesAsOfText = 'Balances as of today';

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const statusBadgeVariant = (status: LeaveRequest['status']) => {
    switch (status) {
      case 'approved':
        return 'success';
      case 'rejected':
        return 'danger';
      case 'cancelled':
        return 'warning';
      default:
        return 'info';
    }
  };

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Leave</h1>
          <p className="text-sm text-gray-600">View balances and track your leave requests.</p>
        </div>
        <button
          onClick={() => setNewLeaveOpen(true)}
          className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
        >
          New leave request
        </button>
      </div>

      {/* Balances */}
      <div className="space-y-2">
        <p className="text-sm text-gray-500">{balancesAsOfText}</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {balances.length === 0 ? (
            <InfoCard title="Balances" className="p-4">
              <div className="text-sm text-gray-500">No balances available.</div>
            </InfoCard>
          ) : (
            balances.map((bal) => <LeaveBalanceCard key={bal._id} balance={bal} />)
          )}
        </div>
      </div>

      {/* Requests */}
      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="px-4 py-3 border-b border-gray-200 flex items-center justify-between">
          <div className="flex gap-2">
            {STATUS_TABS.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveStatus(tab.id)}
                className={clsx(
                  'px-3 py-1.5 text-sm rounded-lg',
                  activeStatus === tab.id
                    ? 'bg-primary-100 text-primary-700 border border-primary-200'
                    : 'text-gray-700 border border-gray-200 hover:bg-gray-50'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>
        <div className="p-4">
          {requests.length === 0 ? (
            <div className="text-sm text-gray-500">No leave requests for this filter.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-gray-600">Dates</th>
                    <th className="px-4 py-2 text-left text-gray-600">Type</th>
                    <th className="px-4 py-2 text-left text-gray-600">Days</th>
                    <th className="px-4 py-2 text-left text-gray-600">Reason</th>
                    <th className="px-4 py-2 text-left text-gray-600">Status</th>
                    <th className="px-4 py-2 text-left text-gray-600">Approver</th>
                    <th className="px-4 py-2 text-left text-gray-600">Requested on</th>
                    <th className="px-4 py-2 text-left text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requests.map((req) => {
                    const leaveType =
                      typeof req.leaveTypeId === 'object' && req.leaveTypeId ? req.leaveTypeId : ({} as any);
                    const approver =
                      req.approverId && typeof req.approverId === 'object'
                        ? (req.approverId as any)?.email ||
                          `${(req.approverId as any)?.firstName ?? ''} ${(req.approverId as any)?.lastName ?? ''}`.trim()
                        : '—';
                    const isSelected = selectedRequestId === req._id;
                    return (
                      <tr 
                        key={req._id}
                        className={clsx(
                          isSelected ? 'bg-blue-50' : 'hover:bg-gray-50',
                          'cursor-pointer'
                        )}
                        onClick={() => {
                          setSelectedRequestId(req._id);
                          setDetailsModalOpen(true);
                        }}
                      >
                        <td className="px-4 py-2 text-gray-800">
                          {formatDate(req.startDate)} – {formatDate(req.endDate)}
                        </td>
                        <td className="px-4 py-2 text-gray-800">{leaveType?.name || 'Leave'}</td>
                        <td className="px-4 py-2 text-gray-800">{req.totalDays ?? '—'}</td>
                        <td className="px-4 py-2 text-gray-800">
                          {req.reason?.length > 40 ? `${req.reason.slice(0, 40)}…` : req.reason}
                        </td>
                        <td className="px-4 py-2">
                          <StatusBadge status={req.status} variant={statusBadgeVariant(req.status)} />
                        </td>
                        <td className="px-4 py-2 text-gray-800">{approver || '—'}</td>
                        <td className="px-4 py-2 text-gray-800">{formatDate(req.createdAt)}</td>
                        <td className="px-4 py-2 text-gray-800" onClick={(e) => e.stopPropagation()}>
                          {req.status === 'pending' ? (
                            <button
                              onClick={() => handleCancel(req._id)}
                              className="text-sm text-red-600 hover:text-red-700"
                              disabled={cancelMutation.isPending}
                            >
                              Cancel
                            </button>
                          ) : (
                            <span className="text-xs text-gray-500">—</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* New leave modal */}
      <Modal isOpen={newLeaveOpen} onClose={() => setNewLeaveOpen(false)} title="New leave request">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Leave type</label>
            <select
              value={leaveTypeId}
              onChange={(e) => setLeaveTypeId(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select a leave type</option>
              {leaveTypes.map((lt) => (
                <option key={lt._id} value={lt._id}>
                  {lt.name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">From</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">To</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Day type</label>
            <select
              value={partDayOption}
              onChange={(e) => setPartDayOption(e.target.value as any)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="full">Full day</option>
              <option value="first-half">First half</option>
              <option value="second-half">Second half</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Add a short reason..."
            />
          </div>
          {formError && <div className="text-sm text-red-600">{formError}</div>}
          {createMutation.isError && !formError && (
            <div className="text-sm text-red-600">
              {(createMutation.error as Error)?.message || 'Failed to submit leave request.'}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setNewLeaveOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createMutation.mutate()}
              disabled={createMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createMutation.isPending ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Leave Request Details Modal */}
      {detailsModalOpen && selectedRequestId && (() => {
        const selectedRequest = requests.find((r) => r._id === selectedRequestId);
        if (!selectedRequest) return null;
        
        const leaveType = typeof selectedRequest.leaveTypeId === 'object' && selectedRequest.leaveTypeId ? selectedRequest.leaveTypeId : ({} as any);
        const approver = selectedRequest.approverId && typeof selectedRequest.approverId === 'object'
          ? (selectedRequest.approverId as any)?.email || `${(selectedRequest.approverId as any)?.firstName ?? ''} ${(selectedRequest.approverId as any)?.lastName ?? ''}`.trim()
          : '—';
        
        return (
          <Modal
            isOpen={detailsModalOpen}
            onClose={() => {
              setDetailsModalOpen(false);
              setSelectedRequestId(null);
            }}
            title="Leave Request Details"
            size="md"
          >
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Leave Type</label>
                  <p className="text-sm text-gray-900">{leaveType?.name || '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                  <div>
                    <StatusBadge status={selectedRequest.status} variant={statusBadgeVariant(selectedRequest.status)} />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Start Date</label>
                  <p className="text-sm text-gray-900">{formatDate(selectedRequest.startDate)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">End Date</label>
                  <p className="text-sm text-gray-900">{formatDate(selectedRequest.endDate)}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Total Days</label>
                  <p className="text-sm text-gray-900">{selectedRequest.totalDays ?? '—'}</p>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Part Day Option</label>
                  <p className="text-sm text-gray-900 capitalize">{selectedRequest.partDayOption || 'Full day'}</p>
                </div>
                {selectedRequest.approvedAt && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Approved/Rejected Date</label>
                    <p className="text-sm text-gray-900">{formatDate(selectedRequest.approvedAt)}</p>
                  </div>
                )}
                {approver !== '—' && (
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Approver</label>
                    <p className="text-sm text-gray-900">{approver}</p>
                  </div>
                )}
                {selectedRequest.rejectionReason && (
                  <div className="col-span-2">
                    <label className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason</label>
                    <p className="text-sm text-red-600 whitespace-pre-wrap">{selectedRequest.rejectionReason}</p>
                  </div>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{selectedRequest.reason || '—'}</p>
              </div>
              {selectedRequest.attachments && selectedRequest.attachments.length > 0 && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Attachments</label>
                  <div className="space-y-1">
                    {selectedRequest.attachments.map((url, idx) => (
                      <a
                        key={idx}
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-primary-600 hover:underline block"
                      >
                        Attachment {idx + 1}
                      </a>
                    ))}
                  </div>
                </div>
              )}
              <div className="flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-200">
                <span>Requested on: {formatDate(selectedRequest.createdAt)}</span>
                {selectedRequest.updatedAt && selectedRequest.updatedAt !== selectedRequest.createdAt && (
                  <span>Updated: {formatDate(selectedRequest.updatedAt)}</span>
                )}
              </div>
              <div className="flex justify-end pt-2">
                <button
                  onClick={() => {
                    setDetailsModalOpen(false);
                    setSelectedRequestId(null);
                  }}
                  className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
                >
                  Close
                </button>
              </div>
            </div>
          </Modal>
        );
      })()}
    </div>
  );
}

