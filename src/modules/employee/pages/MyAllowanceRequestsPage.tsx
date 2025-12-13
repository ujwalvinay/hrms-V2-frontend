import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { createAllowanceRequest, fetchMyAllowanceRequests } from '../../payroll/api';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import type { AllowanceRequest } from '../../../shared/types/payroll';
type AllowanceComponent = { _id: string; name: string; code: string; category?: string };
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { useAuth } from '../../../shared/hooks/useAuth';

export default function MyAllowanceRequestsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [form, setForm] = useState({
    componentId: '',
    payMonth: '',
    amount: '',
    reason: '',
    attachment: null as File | null,
  });

const { data: components = [], isLoading: componentsLoading, isError: componentsError } = useQuery<AllowanceComponent[]>({
  queryKey: ['payroll', 'components', 'allowance'],
  queryFn: async () => {
    const response = await apiClient.get<ApiResponse<AllowanceComponent[]>>(
      '/api/v1/payroll/components?type=earning&category=allowance&status=active&limit=200'
    );
    return response.data.data || [];
  },
  staleTime: 60_000,
});

  const { data: requests, isLoading, isError, error } = useQuery<{
    data: AllowanceRequest[];
    pagination?: any;
  }>({
    queryKey: ['payroll', 'allowance-requests', 'me'],
    queryFn: async () => {
      const response = await fetchMyAllowanceRequests({ limit: 50 });
      return response;
    },
  });

  const createMutation = useMutation({
    mutationFn: () => {
      const formData = new FormData();
      formData.append('employeeId', currentUser?.employeeId!);
      formData.append('componentId', form.componentId);
      formData.append('payMonth', form.payMonth);
      if (form.amount) formData.append('amount', form.amount);
      if (form.reason) formData.append('reason', form.reason);
      if (form.attachment) formData.append('attachment', form.attachment);
      return createAllowanceRequest(formData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'allowance-requests', 'me'] });
      setForm({ componentId: '', payMonth: '', amount: '', reason: '', attachment: null });
      alert('Allowance request submitted');
    },
  });

  if (isLoading || componentsLoading) {
    return (
      <div className="p-6 flex justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={(error as Error)?.message || 'Failed to load requests'} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Allowance Requests</h1>
        <p className="text-sm text-gray-600">Request additional allowances for a specific month.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
        <h2 className="text-lg font-semibold text-gray-900 mb-4">New Request</h2>
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-sm text-gray-700">
            Allowance
            <select
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.componentId}
              onChange={(e) => setForm((f) => ({ ...f, componentId: e.target.value }))}
              disabled={componentsLoading || componentsError}
            >
              <option value="">Select allowance</option>
              {components.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
            {!componentsLoading && components.length === 0 && (
              <p className="text-xs text-amber-600 mt-1">No allowance types configured. Please contact HR.</p>
            )}
            {componentsError && <p className="text-xs text-red-600 mt-1">Failed to load allowance types.</p>}
          </label>
          <label className="text-sm text-gray-700">
            Month
            <input
              type="month"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.payMonth}
              onChange={(e) => setForm((f) => ({ ...f, payMonth: e.target.value }))}
            />
          </label>
          <label className="text-sm text-gray-700">
            Amount (optional)
            <input
              type="number"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              placeholder="Leave blank to use allowance default"
            />
          </label>
          <label className="text-sm text-gray-700">
            Reason
            <input
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.reason}
              onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              placeholder="Optional"
            />
          </label>
          <label className="text-sm text-gray-700">
            Attachment (bill/receipt)
            <input
              type="file"
              accept=".pdf,.png,.jpg,.jpeg,.gif,.doc,.docx,.xls,.xlsx,.txt,.csv"
              className="mt-1 w-full text-sm"
              onChange={(e) => setForm((f) => ({ ...f, attachment: e.target.files?.[0] || null }))}
            />
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            onClick={() => createMutation.mutate()}
            disabled={!form.componentId || !form.payMonth || createMutation.isPending}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Submitting...' : 'Submit Request'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">My Requests</h2>
        </div>
        <div className="p-4 overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-3 py-2 text-left text-gray-600">Month</th>
                <th className="px-3 py-2 text-left text-gray-600">Allowance</th>
                <th className="px-3 py-2 text-left text-gray-600">Amount</th>
                <th className="px-3 py-2 text-left text-gray-600">Status</th>
                <th className="px-3 py-2 text-left text-gray-600">Updated</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {requests?.data?.length ? (
                requests.data.map((req) => (
                  <tr key={req._id}>
                    <td className="px-3 py-2 text-gray-800">{req.payMonth}</td>
                    <td className="px-3 py-2 text-gray-800">
                      {typeof req.componentId === 'object' && req.componentId
                        ? req.componentId.name
                        : (req as any).componentName || '—'}
                    </td>
                    <td className="px-3 py-2 text-gray-800">{req.amount ?? '—'}</td>
                    <td className="px-3 py-2">
                      <StatusBadge status={req.status} variant={req.status === 'approved' ? 'active' : req.status === 'rejected' ? 'error' : 'info'} />
                    </td>
                    <td className="px-3 py-2 text-gray-800">
                      {req.updatedAt ? new Date(req.updatedAt).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td className="px-3 py-4 text-gray-500" colSpan={5}>
                    No requests yet.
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

