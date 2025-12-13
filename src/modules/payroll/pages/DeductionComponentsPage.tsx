import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';

type ComponentForm = {
  name: string;
  code: string;
  amount: string;
  calculationMethod: 'fixed' | 'percentage';
  percentage?: string;
  baseComponent?: string;
  status?: 'active' | 'inactive';
};

type SalaryComponent = {
  _id: string;
  name: string;
  code: string;
  calculationMethod: string;
  amount?: number;
  percentage?: number;
  baseComponent?: string;
  status: string;
};

export default function DeductionComponentsPage() {
  const queryClient = useQueryClient();
  const [form, setForm] = useState<ComponentForm>({
    name: '',
    code: '',
    amount: '',
    calculationMethod: 'fixed',
    percentage: '',
    baseComponent: '',
    status: 'active',
  });
  const [editing, setEditing] = useState<SalaryComponent | null>(null);

  const { data, isLoading, isError, error } = useQuery<SalaryComponent[]>({
    queryKey: ['payroll', 'components', 'deduction'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<SalaryComponent[]>>(
        '/api/v1/payroll/components?type=deduction&category=deduction&limit=200'
      );
      return response.data.data || [];
    },
  });

  const saveMutation = useMutation({
    mutationFn: async () => {
      const payload: any = {
        name: form.name,
        code: form.code,
        type: 'deduction',
        category: 'deduction',
        calculationMethod: form.calculationMethod,
        amount: form.calculationMethod === 'fixed' ? Number(form.amount) : undefined,
        percentage: form.calculationMethod === 'percentage' ? Number(form.percentage) : undefined,
        baseComponent: form.baseComponent || undefined,
        status: form.status,
      };
      if (editing?._id) {
        const response = await apiClient.patch<ApiResponse<SalaryComponent>>(
          `/api/v1/payroll/components/${editing._id}`,
          payload
        );
        return response.data.data;
      }
      const response = await apiClient.post<ApiResponse<SalaryComponent>>('/api/v1/payroll/components', payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'components', 'deduction'] });
      setForm({ name: '', code: '', amount: '', calculationMethod: 'fixed', percentage: '', baseComponent: '', status: 'active' });
      setEditing(null);
      alert('Deduction component saved');
    },
  });

  return (
    <div className="p-6 space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">Deduction Components</h1>
        <p className="text-sm text-gray-600">Create deduction salary components for employee assignments.</p>
      </div>

      <InfoCard title="New Deduction Component">
        <div className="grid gap-3 md:grid-cols-3">
          <label className="text-sm text-gray-700">
            Name
            <input
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
            />
          </label>
          <label className="text-sm text-gray-700">
            Code
            <input
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value.toUpperCase() }))}
            />
          </label>
          <label className="text-sm text-gray-700">
            Calculation
            <select
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.calculationMethod}
              onChange={(e) => setForm((f) => ({ ...f, calculationMethod: e.target.value as any }))}
            >
              <option value="fixed">Fixed</option>
              <option value="percentage">Percentage</option>
            </select>
          </label>
          {form.calculationMethod === 'fixed' ? (
            <label className="text-sm text-gray-700">
              Amount
              <input
                type="number"
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={form.amount}
                onChange={(e) => setForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </label>
          ) : (
            <>
              <label className="text-sm text-gray-700">
                Percentage (%)
                <input
                  type="number"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={form.percentage}
                  onChange={(e) => setForm((f) => ({ ...f, percentage: e.target.value }))}
                />
              </label>
              <label className="text-sm text-gray-700">
                Base Component Code
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={form.baseComponent}
                  onChange={(e) => setForm((f) => ({ ...f, baseComponent: e.target.value.toUpperCase() }))}
                  placeholder="Optional"
                />
              </label>
            </>
          )}
          <label className="text-sm text-gray-700">
            Status
            <select
              className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
              value={form.status}
              onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as any }))}
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </label>
        </div>
        <div className="mt-4 flex justify-end">
          <button
            onClick={() => saveMutation.mutate()}
            disabled={!form.name || !form.code || saveMutation.isPending}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
          >
            {saveMutation.isPending ? 'Saving...' : editing ? 'Update Component' : 'Save Component'}
          </button>
        </div>
      </InfoCard>

      <InfoCard title="Deduction Components">
        {isLoading ? (
          <div className="p-6 flex justify-center">
            <Spinner />
          </div>
        ) : isError ? (
          <ErrorState message={(error as Error)?.message || 'Failed to load components'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-3 py-2 text-left text-gray-600">Name</th>
                  <th className="px-3 py-2 text-left text-gray-600">Code</th>
                  <th className="px-3 py-2 text-left text-gray-600">Calc</th>
                  <th className="px-3 py-2 text-left text-gray-600">Amount/%</th>
                  <th className="px-3 py-2 text-left text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {data && data.length ? (
                  data.map((c) => (
                    <tr key={c._id}>
                      <td className="px-3 py-2 text-gray-900">{c.name}</td>
                      <td className="px-3 py-2 text-gray-900">{c.code}</td>
                      <td className="px-3 py-2 text-gray-900">{c.calculationMethod}</td>
                      <td className="px-3 py-2 text-gray-900">
                        {c.calculationMethod === 'percentage' ? `${c.percentage ?? '—'}%` : c.amount ?? '—'}
                      </td>
                      <td className="px-3 py-2 text-gray-900">{c.status}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          onClick={() => {
                            setEditing(c);
                            setForm({
                              name: c.name,
                              code: c.code,
                              calculationMethod: (c as any).calculationMethod || 'fixed',
                              amount: (c as any).amount?.toString() || '',
                              percentage: (c as any).percentage?.toString() || '',
                              baseComponent: (c as any).baseComponent || '',
                              status: (c as any).status || 'active',
                            });
                          }}
                          className="text-sm text-primary-600 hover:text-primary-800 font-medium"
                        >
                          Edit
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-4 text-gray-500" colSpan={6}>
                      No deduction components found.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </InfoCard>
    </div>
  );
}

