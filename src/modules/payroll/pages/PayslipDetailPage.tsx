import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { Payslip } from '../../../shared/types/payroll';

export function PayslipDetailPage() {
  const { runId, payslipId } = useParams<{ runId: string; payslipId: string }>();
  const navigate = useNavigate();

  const {
    data: payslip,
    isLoading,
    isError,
    error,
  } = useQuery<Payslip>({
    queryKey: ['payroll', 'payslip', payslipId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Payslip>>(`/api/v1/payroll/payslips/${payslipId}`);
      return response.data.data;
    },
    enabled: !!payslipId,
  });

  const formatCurrency = (amount: number, currency = 'INR') => {
    return new Intl.NumberFormat('en-IN', {
      style: 'currency',
      currency: currency || 'INR',
      minimumFractionDigits: 0,
      maximumFractionDigits: 0,
    }).format(amount);
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
  };

  const formatMonth = (monthStr: string) => {
    const [year, month] = monthStr.split('-');
    const date = new Date(parseInt(year), parseInt(month) - 1, 1);
    return date.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  };

  const getEmployee = (payslip: Payslip) => {
    if (typeof payslip.employeeId === 'object' && payslip.employeeId !== null) {
      return payslip.employeeId;
    }
    return null;
  };

  if (isLoading) {
    return (
      <div className="p-6 flex justify-center items-center h-full">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load payslip'} onRetry={() => navigate(-1)} />
      </div>
    );
  }

  if (!payslip) {
    return (
      <div className="p-6">
        <ErrorState message="Payslip not found" onRetry={() => navigate(-1)} />
      </div>
    );
  }

  const employee = getEmployee(payslip);
  const employeeName = employee && 'firstName' in employee
    ? `${employee.firstName} ${employee.lastName}`
    : 'N/A';
  const employeeCode = employee && 'employeeCode' in employee ? employee.employeeCode : 'N/A';

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6 bg-white p-4 rounded-lg shadow-sm border border-gray-200">
        <div className="flex items-center justify-between">
          <div className="flex items-center">
            <button onClick={() => navigate(-1)} className="mr-3 p-2 rounded-full hover:bg-gray-100">
              <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
              </svg>
            </button>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Payslip</h1>
              <p className="text-sm text-gray-600">
                {employeeName} - {employeeCode} • {formatMonth(payslip.payMonth)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
              Download PDF
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          {/* Employee & Period Info */}
          <InfoCard title="Employee Details">
            <KeyValueList
              items={[
                { label: 'Employee', value: `${employeeName} - ${employeeCode}` },
                { label: 'Pay Period', value: `${formatDate(payslip.periodStart)} - ${formatDate(payslip.periodEnd)}` },
                { label: 'Pay Month', value: formatMonth(payslip.payMonth) },
                { label: 'Payable Days', value: `${payslip.payableDays} days` },
                { label: 'Status', value: <StatusBadge status={payslip.status.charAt(0).toUpperCase() + payslip.status.slice(1)} variant={payslip.status === 'paid' ? 'active' : payslip.status === 'approved' ? 'info' : 'warning'} /> },
              ]}
            />
          </InfoCard>

          {/* Earnings */}
          <InfoCard title="Earnings">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Component
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {payslip.earnings.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-4 text-center text-sm text-gray-500">
                        No earnings
                      </td>
                    </tr>
                  ) : (
                    payslip.earnings.map((earning, index) => (
                      <tr key={index}>
                        <td className="px-4 py-3 text-sm text-gray-900">{earning.componentName}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">
                          {formatCurrency(earning.amount, payslip.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-gray-50 font-semibold">
                    <td className="px-4 py-3 text-sm text-gray-900">Gross Earnings</td>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900 text-right">
                      {formatCurrency(payslip.grossEarnings, payslip.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </InfoCard>

          {/* Deductions */}
          <InfoCard title="Deductions">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Component
                    </th>
                    <th className="px-4 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {payslip.deductions.length === 0 ? (
                    <tr>
                      <td colSpan={2} className="px-4 py-4 text-center text-sm text-gray-500">
                        No deductions
                      </td>
                    </tr>
                  ) : (
                    payslip.deductions.map((deduction, index) => (
                      <tr key={index}>
                        <td className="px-4 py-3 text-sm text-gray-900">{deduction.componentName}</td>
                        <td className="px-4 py-3 text-sm font-medium text-gray-900 text-right">
                          -{formatCurrency(deduction.amount, payslip.currency)}
                        </td>
                      </tr>
                    ))
                  )}
                  <tr className="bg-gray-50 font-semibold">
                    <td className="px-4 py-3 text-sm text-gray-900">Total Deductions</td>
                    <td className="px-4 py-3 text-sm font-semibold text-gray-900 text-right">
                      -{formatCurrency(payslip.totalDeductions, payslip.currency)}
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>
          </InfoCard>
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
          {/* Summary */}
          <InfoCard title="Summary">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Gross Earnings</span>
                <span className="text-sm font-semibold text-gray-900">
                  {formatCurrency(payslip.grossEarnings, payslip.currency)}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-sm font-medium text-gray-700">Total Deductions</span>
                <span className="text-sm font-semibold text-red-600">
                  -{formatCurrency(payslip.totalDeductions, payslip.currency)}
                </span>
              </div>
              <div className="border-t border-gray-200 pt-4 flex justify-between items-center">
                <span className="text-base font-semibold text-gray-900">Net Pay</span>
                <span className="text-lg font-bold text-green-600">
                  {formatCurrency(payslip.netPay, payslip.currency)}
                </span>
              </div>
            </div>
          </InfoCard>

          {/* Payment Details */}
          {payslip.bankDetails && (
            <InfoCard title="Payment Details">
              <KeyValueList
                items={[
                  { label: 'Payment Mode', value: payslip.paymentMode.replace('-', ' ').replace(/\b\w/g, (l) => l.toUpperCase()) },
                  { label: 'Bank', value: payslip.bankDetails.bankName || 'N/A' },
                  { label: 'Account Number', value: payslip.bankDetails.accountNumber ? `****${payslip.bankDetails.accountNumber.slice(-4)}` : 'N/A' },
                  { label: 'IFSC Code', value: payslip.bankDetails.ifscCode || 'N/A' },
                ]}
              />
            </InfoCard>
          )}
        </div>
      </div>
    </div>
  );
}

