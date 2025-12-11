import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEmployeeDeductionApi,
  fetchEmployeeDeductions,
  updateEmployeeDeductionApi,
} from '../api';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import type { EmployeeDeduction } from '../../../shared/types/payroll';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';

type DeductionComponent = { _id: string; name: string; code: string; category?: string; type?: string };

export default function EmployeeDeductionsPage() {
  const queryClient = useQueryClient();
  const [employeeId, setEmployeeId] = useState('');
  const [form, setForm] = useState({
    componentId: '',
    amount: '',
    startMonth: '',
    endMonth: '',
    isRecurring: true,
    reason: '',
  });

  const { data: components = [], isLoading: componentsLoading } = useQuery<DeductionComponent[]>({
    queryKey: ['payroll', 'components', 'deduction'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<DeductionComponent[]>>('/api/v1/payroll/components?type=deduction');
      return (response.data.data || []).filter((c) => c.category === 'deduction' || c.type === 'deduction');
    },
  });

  const {
    data: deductions,
    isLoading,
    isError,
    error,
  } = useQuery<{ data: EmployeeDeduction[]; pagination: any }>({
    queryKey: ['payroll', 'deductions', employeeId],
    enabled: !!employeeId,
    queryFn: async () => fetchEmployeeDeductions(employeeId, { limit: 100 }),
  });

  const createMutation = useMutation({
    mutationFn: () =>
      createEmployeeDeductionApi(employeeId, {
        componentId: form.componentId,
        amount: Number(form.amount),
        startMonth: form.startMonth,
        endMonth: form.endMonth || undefined,
        isRecurring: form.isRecurring,
        reason: form.reason,
      } as any),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'deductions', employeeId] });
      setForm({ componentId: '', amount: '', startMonth: '', endMonth: '', isRecurring: true, reason: '' });
    },
  });

  const closeDeductionMutation = useMutation({
    mutationFn: (payload: { id: string; endMonth: string }) =>
      updateEmployeeDeductionApi(payload.id, { endMonth: payload.endMonth }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['payroll', 'deductions', employeeId] }),
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Employee Deductions</h1>
        <p className="text-sm text-gray-600">Add recurring or one-time deductions for employees.</p>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm space-y-3">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-700">
            Employee ID
            <input
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={employeeId}
              onChange={(e) => setEmployeeId(e.target.value)}
              placeholder="Employee ObjectId"
            />
          </label>
          <label className="text-sm text-gray-700">
            Component
            <select
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.componentId}
              onChange={(e) => setForm((f) => ({ ...f, componentId: e.target.value }))}
              disabled={!employeeId}
            >
              <option value="">Select deduction</option>
              {components.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name} ({c.code})
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-gray-700">
            Amount
            <input
              type="number"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.amount}
              onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              disabled={!employeeId}
            />
          </label>
          <label className="text-sm text-gray-700">
            Start Month
            <input
              type="month"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.startMonth}
              onChange={(e) => setForm((f) => ({ ...f, startMonth: e.target.value }))}
              disabled={!employeeId}
            />
          </label>
          <label className="text-sm text-gray-700">
            End Month (optional)
            <input
              type="month"
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.endMonth}
              onChange={(e) => setForm((f) => ({ ...f, endMonth: e.target.value }))}
              disabled={!employeeId}
            />
          </label>
          <label className="text-sm text-gray-700 flex items-center gap-2">
            <input
              type="checkbox"
              checked={form.isRecurring}
              onChange={(e) => setForm((f) => ({ ...f, isRecurring: e.target.checked }))}
              disabled={!employeeId}
            />
            <span>Recurring</span>
          </label>
          <label className="text-sm text-gray-700 md:col-span-3">
            Reason
            <input
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.reason}
              onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
              disabled={!employeeId}
            />
          </label>
        </div>
        <div className="flex justify-end">
          <button
            onClick={() => createMutation.mutate()}
            disabled={
              !employeeId || !form.componentId || !form.amount || !form.startMonth || createMutation.isPending || componentsLoading
            }
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {createMutation.isPending ? 'Saving...' : 'Add Deduction'}
          </button>
        </div>
      </div>

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="p-4 border-b border-gray-200">
          <h2 className="text-lg font-semibold text-gray-900">Assigned Deductions</h2>
        </div>
        <div className="p-4">
          {!employeeId ? (
            <div className="text-gray-500 text-sm">Enter an employee ID to view deductions.</div>
          ) : isLoading ? (
            <Spinner />
          ) : isError ? (
            <ErrorState message={(error as Error)?.message || 'Failed to load deductions'} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-3 py-2 text-left text-gray-600">Component</th>
                    <th className="px-3 py-2 text-left text-gray-600">Amount</th>
                    <th className="px-3 py-2 text-left text-gray-600">Start</th>
                    <th className="px-3 py-2 text-left text-gray-600">End</th>
                    <th className="px-3 py-2 text-left text-gray-600">Recurring</th>
                    <th className="px-3 py-2 text-left text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {deductions?.data?.length ? (
                    deductions.data.map((d) => (
                      <tr key={d._id}>
                        <td className="px-3 py-2 text-gray-900">
                          {typeof d.componentId === 'object' ? d.componentId.name : d.componentId}
                        </td>
                        <td className="px-3 py-2 text-gray-900">{d.amount}</td>
                        <td className="px-3 py-2 text-gray-900">{d.startMonth}</td>
                        <td className="px-3 py-2 text-gray-900">{d.endMonth || '—'}</td>
                        <td className="px-3 py-2 text-gray-900">{d.isRecurring ? 'Yes' : 'No'}</td>
                        <td className="px-3 py-2">
                          <button
                            onClick={() => {
                              const endMonth = prompt('Set end month (YYYY-MM)');
                              if (endMonth) {
                                closeDeductionMutation.mutate({ id: d._id, endMonth });
                              }
                            }}
                            className="text-sm text-gray-600 hover:text-gray-900"
                          >
                            End
                          </button>
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td className="px-3 py-4 text-gray-500" colSpan={6}>
                        No deductions found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

