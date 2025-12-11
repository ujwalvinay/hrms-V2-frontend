import { useQuery } from '@tanstack/react-query';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { LeaveBalance, LeaveRequest } from '../../../shared/types/leave';
import { fetchMyLeaveBalances, fetchMyLeaveRequests } from '../../leave/api';

type Props = {
  employeeId: string;
};

export function ProfileLeaveTab({ employeeId }: Props) {
  const {
    data: balances = [],
    isLoading: balancesLoading,
    isError: balancesError,
    error: balancesErr,
    refetch: refetchBalances,
  } = useQuery<LeaveBalance[]>({
    queryKey: ['leave', 'profile', 'balances', employeeId],
    enabled: !!employeeId,
    queryFn: () => fetchMyLeaveBalances(employeeId),
  });

  const {
    data: requests = [],
    isLoading: requestsLoading,
    isError: requestsError,
    error: requestsErr,
    refetch: refetchRequests,
  } = useQuery<LeaveRequest[]>({
    queryKey: ['leave', 'profile', 'requests', employeeId],
    enabled: !!employeeId,
    queryFn: () => fetchMyLeaveRequests({ employeeId, status: 'all', page: 1, limit: 10 }),
  });

  if (balancesLoading || requestsLoading) {
    return (
      <div className="p-4 flex justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (balancesError || requestsError) {
    return (
      <ErrorState
        message={(balancesErr as Error)?.message || (requestsErr as Error)?.message || 'Failed to load leave data.'}
        onRetry={() => {
          refetchBalances();
          refetchRequests();
        }}
      />
    );
  }

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  const statusVariant = (status: LeaveRequest['status']) => {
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
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Balances</h2>
        <a href="/employee/leave" className="text-sm text-primary-600 hover:text-primary-700">
          Manage my leave
        </a>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {balances.length === 0 ? (
          <InfoCard title="Balances" className="p-4">
            <div className="text-sm text-gray-500">No balances available.</div>
          </InfoCard>
        ) : (
          balances.map((bal) => {
            const type =
              typeof bal.leaveTypeId === 'object' && bal.leaveTypeId
                ? bal.leaveTypeId
                : ({} as any);
            const name = type?.name || 'Leave';
            const entitled = (bal as any).entitled ?? bal.accrued + bal.openingBalance;
            return (
              <InfoCard key={bal._id} title={name} className="p-4">
                <div className="text-lg font-semibold text-gray-900">
                  {bal.currentBalance ?? 0} of {entitled ?? '—'} days remaining
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  Used: {bal.used ?? 0} | Carried fwd: {bal.carriedForward ?? 0}
                </p>
              </InfoCard>
            );
          })
        )}
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Recent requests</h3>
        </div>
        <div className="p-4">
          {requests.length === 0 ? (
            <div className="text-sm text-gray-500">No leave requests yet.</div>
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
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {requests.map((req) => {
                    const leaveType =
                      typeof req.leaveTypeId === 'object' && req.leaveTypeId ? req.leaveTypeId : ({} as any);
                    return (
                      <tr key={req._id}>
                        <td className="px-4 py-2 text-gray-800">
                          {formatDate(req.startDate)} – {formatDate(req.endDate)}
                        </td>
                        <td className="px-4 py-2 text-gray-800">{leaveType?.name || 'Leave'}</td>
                        <td className="px-4 py-2 text-gray-800">{req.totalDays ?? '—'}</td>
                        <td className="px-4 py-2 text-gray-800">
                          {req.reason?.length > 40 ? `${req.reason.slice(0, 40)}…` : req.reason}
                        </td>
                        <td className="px-4 py-2">
                          <StatusBadge status={req.status} variant={statusVariant(req.status)} />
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
    </div>
  );
}


