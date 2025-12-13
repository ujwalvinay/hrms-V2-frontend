import { useState, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import clsx from 'clsx';
import { useAuth } from '../../../shared/hooks/useAuth';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { Payslip } from '../../../shared/types/payroll';
import { fetchMyPayslips } from '../../payroll/api';
import { fetchFirstEmployeeByEmail } from '../../employees/api';

const STATUS_TABS: Array<{ id: 'all' | 'draft' | 'approved' | 'paid'; label: string }> = [
  { id: 'approved', label: 'Approved' },
  { id: 'paid', label: 'Paid' },
  { id: 'all', label: 'All (incl. drafts)' },
  { id: 'draft', label: 'Draft' },
];

export default function MyPayslipsPage() {
  const { currentUser } = useAuth();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const employeeId = currentUser?.employeeId || null;
  const userEmail = currentUser?.email || '';
  const [statusFilter, setStatusFilter] = useState<(typeof STATUS_TABS)[number]['id']>('approved');
  const [highlightedRunId, setHighlightedRunId] = useState<string | null>(null);

  const {
    data: employeeByEmail,
    isLoading: searchingByEmail,
    isError: searchError,
    error: searchErrorObj,
  } = useQuery({
    queryKey: ['employee', 'self', 'payroll', 'by-email', userEmail],
    queryFn: () => fetchFirstEmployeeByEmail(userEmail),
    enabled: !employeeId && !!userEmail,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedEmployeeId = employeeId || employeeByEmail?._id || null;

  const {
    data: payslips = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<Payslip[]>({
    queryKey: ['payroll', 'my-payslips', resolvedEmployeeId, statusFilter],
    enabled: !!resolvedEmployeeId,
    queryFn: () => fetchMyPayslips(resolvedEmployeeId!, { status: statusFilter }),
  });

  // Handle runId from URL query parameter (from notification click)
  useEffect(() => {
    const runId = searchParams.get('runId');
    if (runId && !isLoading && payslips.length > 0) {
      setHighlightedRunId(runId);
      // Remove runId from URL after highlighting
      searchParams.delete('runId');
      setSearchParams(searchParams, { replace: true });
      // Scroll to the first payslip from this run after a short delay
      setTimeout(() => {
        const element = document.querySelector(`[data-run-id="${runId}"]`);
        if (element) {
          element.scrollIntoView({ behavior: 'smooth', block: 'center' });
        }
      }, 300);
    } else if (runId && !isLoading) {
      // If runId is in URL but no payslips found, still clean up URL
      searchParams.delete('runId');
      setSearchParams(searchParams, { replace: true });
    }
  }, [searchParams, setSearchParams, payslips, isLoading]);

  const formatMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  };

  const formatCurrency = (amount: number, currency = 'USD') =>
    new Intl.NumberFormat('en-US', { style: 'currency', currency, minimumFractionDigits: 0 }).format(amount);

  const statusVariant = (status: Payslip['status']) => {
    switch (status) {
      case 'paid':
        return 'active';
      case 'approved':
        return 'info';
      default:
        return 'warning';
    }
  };

  if (!resolvedEmployeeId) {
    return (
      <div className="p-6">
        {searchingByEmail ? (
          <div className="flex items-center gap-2 text-gray-700">
            <Spinner size="sm" />
            <span>Looking up your employee record...</span>
          </div>
        ) : searchError ? (
          <ErrorState message={(searchErrorObj as Error)?.message || 'Failed to find your employee record.'} />
        ) : (
          <ErrorState message="Your account is not linked to an employee record." />
        )}
      </div>
    );
  }

  if (isLoading || searchingByEmail) {
    return (
      <div className="p-6 flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={(error as Error)?.message || 'Failed to load payslips.'} onRetry={() => refetch()} />
      </div>
    );
  }

  return (
    <div className="p-6 space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Payslips</h1>
          <p className="text-sm text-gray-600">View and download your payslips.</p>
        </div>
        <div className="flex gap-2">
          {STATUS_TABS.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setStatusFilter(tab.id)}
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
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm">
        <div className="p-4">
          {payslips.length === 0 ? (
            <div className="text-sm text-gray-500">No payslips found.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 border-b">
                  <tr>
                    <th className="px-4 py-2 text-left text-gray-600">Period</th>
                    <th className="px-4 py-2 text-left text-gray-600">Gross</th>
                    <th className="px-4 py-2 text-left text-gray-600">Net</th>
                    <th className="px-4 py-2 text-left text-gray-600">Status</th>
                    <th className="px-4 py-2 text-left text-gray-600">Paid on</th>
                    <th className="px-4 py-2 text-left text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payslips.map((p) => {
                    const paidDate =
                      typeof p.payrollRunId === 'object' && p.payrollRunId && 'paidAt' in p.payrollRunId
                        ? (p.payrollRunId as any).paidAt
                        : undefined;
                    const runId = typeof p.payrollRunId === 'object' && p.payrollRunId
                      ? (p.payrollRunId as any)._id || (p.payrollRunId as any).id
                      : typeof p.payrollRunId === 'string'
                      ? p.payrollRunId
                      : null;
                    const isHighlighted = highlightedRunId && runId && runId.toString() === highlightedRunId;
                    return (
                      <tr 
                        key={p._id}
                        data-run-id={runId || undefined}
                        className={clsx(
                          isHighlighted && 'bg-blue-50 border-l-4 border-l-blue-500'
                        )}
                      >
                        <td className="px-4 py-2 text-gray-800">{formatMonth(p.payMonth)}</td>
                        <td className="px-4 py-2 text-gray-800">{formatCurrency(p.grossEarnings, p.currency)}</td>
                        <td className="px-4 py-2 text-gray-800">{formatCurrency(p.netPay, p.currency)}</td>
                        <td className="px-4 py-2">
                          <StatusBadge status={p.status} variant={statusVariant(p.status)} />
                        </td>
                        <td className="px-4 py-2 text-gray-800">
                          {paidDate ? new Date(paidDate).toLocaleDateString('en-US') : '—'}
                        </td>
                        <td className="px-4 py-2">
                          <button
                            onClick={() => navigate(`/employee/payroll/payslips/${p._id}`)}
                            className="text-primary-600 hover:text-primary-700 text-sm font-medium"
                          >
                            View
                          </button>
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

