import { useMemo, useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { approveAllowanceRequestApi, fetchAllowanceRequests, rejectAllowanceRequestApi } from '../api';
import type { AllowanceRequest } from '../../../shared/types/payroll';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';

export default function AllowanceRequestsPage() {
  const queryClient = useQueryClient();
  const [filters, setFilters] = useState<{ status?: AllowanceRequest['status'] | ''; payMonth?: string }>({
    status: 'pending',
  });

  const { data, isLoading, isError, error } = useQuery({
    queryKey: ['payroll', 'allowance-requests', filters],
    queryFn: async () => {
      const response = await fetchAllowanceRequests({
        status: filters.status || undefined,
        payMonth: filters.payMonth,
        limit: 100,
      });
      return response;
    },
  });

  const approveMutation = useMutation({
    mutationFn: (id: string) => approveAllowanceRequestApi(id),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'allowance-requests'] });
    },
  });

  const rejectMutation = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) => rejectAllowanceRequestApi(id, reason),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'allowance-requests'] });
    },
  });

  const rows = useMemo(() => data?.data || [], [data]);

  if (isLoading) {
    return (
      <div className="p-6 flex justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={(error as Error)?.message || 'Failed to load allowance requests'} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Allowance Requests</h1>
          <p className="text-sm text-gray-600">Approve or reject employee allowance requests.</p>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <div className="flex flex-wrap gap-3">
          <select
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg"
            value={filters.status || ''}
            onChange={(e) => setFilters((f) => ({ ...f, status: (e.target.value as any) || undefined }))}
          >
            <option value="">All statuses</option>
            <option value="pending">Pending</option>
            <option value="approved">Approved</option>
            <option value="rejected">Rejected</option>
          </select>
          <input
            type="month"
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg"
            value={filters.payMonth || ''}
            onChange={(e) => setFilters((f) => ({ ...f, payMonth: e.target.value || undefined }))}
          />
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Requests</h2>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-3 py-2 text-left text-gray-600">Employee</th>
                <th className="px-3 py-2 text-left text-gray-600">Allowance</th>
                <th className="px-3 py-2 text-left text-gray-600">Month</th>
                <th className="px-3 py-2 text-left text-gray-600">Amount</th>
                <th className="px-3 py-2 text-left text-gray-600">Status</th>
                <th className="px-3 py-2 text-left text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {rows.length ? (
                rows.map((req: AllowanceRequest) => (
                  <tr key={req._id}>
                    <td className="px-3 py-2 text-gray-900">
                      {typeof req.employeeId === 'object'
                        ? `${req.employeeId.firstName} ${req.employeeId.lastName}`
                        : req.employeeId}
                    </td>
                    <td className="px-3 py-2 text-gray-900">
                      {typeof req.componentId === 'object' ? req.componentId.name : req.componentId}
                    </td>
                    <td className="px-3 py-2 text-gray-900">{req.payMonth}</td>
                    <td className="px-3 py-2 text-gray-900">{req.amount ?? '—'}</td>
                    <td className="px-3 py-2">
                      <StatusBadge
                        status={req.status}
                        variant={req.status === 'approved' ? 'active' : req.status === 'rejected' ? 'error' : 'info'}
                      />
                    </td>
                    <td className="px-3 py-2">
                      {req.status === 'pending' ? (
                        <div className="flex gap-2">
                          <button
                            onClick={() => approveMutation.mutate(req._id)}
                            disabled={approveMutation.isPending}
                            className="text-sm text-green-600 hover:text-green-800 font-medium"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => {
                              const reason = prompt('Enter rejection reason (optional)');
                              rejectMutation.mutate({ id: req._id, reason: reason || undefined });
                            }}
                            disabled={rejectMutation.isPending}
                            className="text-sm text-red-600 hover:text-red-800 font-medium"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-gray-500">—</span>
                      )}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-3 py-4 text-gray-500" colSpan={6}>
                    No allowance requests found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

