import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { Payslip } from '../../../shared/types/payroll';
import { fetchMyPayslips } from '../../payroll/api';

type Props = {
  employeeId: string;
};

export function ProfilePayrollTab({ employeeId }: Props) {
  const navigate = useNavigate();
  const {
    data: payslips = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<Payslip[]>({
    queryKey: ['payroll', 'profile', employeeId],
    enabled: !!employeeId,
    queryFn: () => fetchMyPayslips(employeeId, { page: 1, limit: 3 }),
  });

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

  if (isLoading) {
    return (
      <div className="p-4 flex justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={(error as Error)?.message || 'Failed to load payslips.'} onRetry={() => refetch()} />;
  }

  const latest = payslips[0];

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">Recent payslips</h2>
        <a href="/employee/payslips" className="text-sm text-primary-600 hover:text-primary-700">
          View all
        </a>
      </div>

      {latest ? (
        <InfoCard title="Latest payslip" className="p-4">
          <div className="flex items-center justify-between flex-wrap gap-2">
            <div>
              <div className="text-sm text-gray-600">Period</div>
              <div className="text-base font-semibold text-gray-900">{formatMonth(latest.payMonth)}</div>
            </div>
            <div>
              <div className="text-sm text-gray-600">Net pay</div>
              <div className="text-lg font-bold text-green-700">{formatCurrency(latest.netPay, latest.currency)}</div>
            </div>
            <div>
              <StatusBadge status={latest.status} variant={statusVariant(latest.status)} />
            </div>
            <button
              onClick={() => navigate(`/employee/payroll/payslips/${latest._id}`)}
              className="px-3 py-1.5 text-sm bg-primary-600 text-white rounded hover:bg-primary-700"
            >
              View
            </button>
          </div>
        </InfoCard>
      ) : (
        <InfoCard title="Latest payslip" className="p-4">
          <div className="text-sm text-gray-500">No payslips found.</div>
        </InfoCard>
      )}

      <div className="bg-white border border-gray-200 rounded-lg shadow-sm">
        <div className="px-4 py-3 border-b border-gray-200">
          <h3 className="text-sm font-semibold text-gray-900">Last 3 payslips</h3>
        </div>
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
                    <th className="px-4 py-2 text-left text-gray-600">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {payslips.map((p) => (
                    <tr key={p._id}>
                      <td className="px-4 py-2 text-gray-800">{formatMonth(p.payMonth)}</td>
                      <td className="px-4 py-2 text-gray-800">{formatCurrency(p.grossEarnings, p.currency)}</td>
                      <td className="px-4 py-2 text-gray-800">{formatCurrency(p.netPay, p.currency)}</td>
                      <td className="px-4 py-2">
                        <StatusBadge status={p.status} variant={statusVariant(p.status)} />
                      </td>
                      <td className="px-4 py-2">
                        <button
                          onClick={() => navigate(`/employee/payroll/payslips/${p._id}`)}
                          className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                        >
                          View
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}


