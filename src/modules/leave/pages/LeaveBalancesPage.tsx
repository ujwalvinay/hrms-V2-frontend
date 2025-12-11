import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { InfoCard } from '../../../shared/components/InfoCard';
import { clsx } from 'clsx';
import type { LeaveType } from '../../../shared/types/leave';
import { useDepartments } from '../../../shared/hooks/useDepartments';

export function LeaveBalancesPage() {
  const [activePeriodFilter, setActivePeriodFilter] = useState<'year' | 'quarter' | 'month' | 'custom'>('year');
  const [filters, setFilters] = useState({
    employeeId: '',
    department: '',
    location: '',
    leaveTypeId: '',
    status: '',
  });
  const { data: departmentsData } = useDepartments();

  // Get date range based on period filter
  const getDateRange = () => {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();

    switch (activePeriodFilter) {
      case 'year':
        return {
          from: new Date(year, 0, 1).toISOString(),
          to: new Date(year, 11, 31).toISOString(),
        };
      case 'quarter':
        const quarterStartMonth = Math.floor(month / 3) * 3;
        const quarterEndMonth = quarterStartMonth + 2;
        return {
          from: new Date(year, quarterStartMonth, 1).toISOString(),
          to: new Date(year, quarterEndMonth + 1, 0).toISOString(),
        };
      case 'month':
        return {
          from: new Date(year, month, 1).toISOString(),
          to: new Date(year, month + 1, 0).toISOString(),
        };
      default:
        return {
          from: '',
          to: '',
        };
    }
  };

  const dateRange = getDateRange();

  // Fetch leave types to build columns
  const { data: leaveTypesData } = useQuery<LeaveType[]>({
    queryKey: ['leave-types'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<LeaveType[]> & { pagination?: any }>(
        '/api/v1/leave/types?status=active&limit=100'
      );
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch leave usage summary from reports API
  const { data: leaveSummary } = useQuery({
    queryKey: ['leave-usage-summary', dateRange.from, dateRange.to],
    queryFn: async () => {
      if (!dateRange.from || !dateRange.to) return null;
      const response = await apiClient.get<ApiResponse<any>>(
        `/api/v1/reports/leave/usage?from=${dateRange.from}&to=${dateRange.to}`
      );
      return response.data.data;
    },
    enabled: !!dateRange.from && !!dateRange.to,
  });

  // Fetch upcoming approved leaves (next 7 days)
  const { data: upcomingLeaves } = useQuery({
    queryKey: ['upcoming-leaves'],
    queryFn: async () => {
      const today = new Date();
      const nextWeek = new Date(today);
      nextWeek.setDate(today.getDate() + 7);
      
      const response = await apiClient.get<ApiResponse<any[]> & { pagination?: any }>(
        `/api/v1/leave/requests?status=approved&startDate=${today.toISOString().split('T')[0]}&endDate=${nextWeek.toISOString().split('T')[0]}&limit=10`
      );
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    staleTime: 60000, // 1 minute
  });

  // Fetch employees to get balances
  const { data: employeesData } = useQuery({
    queryKey: ['employees-for-balances', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('page', '1');
      params.append('limit', '50'); // Limit for now
      if (filters.department) params.append('department', filters.department);
      if (filters.employeeId) params.append('search', filters.employeeId);

      const response = await apiClient.get<ApiResponse<any[]> & { pagination: any }>(
        `/api/v1/employees?${params.toString()}`
      );
      const responseData = response.data as unknown as {
        success: boolean;
        data: any[];
        pagination: any;
      };
      return Array.isArray(responseData?.data) ? responseData.data : [];
    },
    staleTime: 60000,
  });

  // Note: Full balance table implementation would require fetching balances per employee
  // For now, showing a simplified employee list view

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Leave Balances</h1>
        <p className="text-sm text-gray-600">Track leave balances and usage across employees.</p>
      </div>

      {/* Period Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="flex items-center gap-2 mb-4">
          <button
            onClick={() => setActivePeriodFilter('year')}
            className={clsx(
              'px-3 py-1.5 text-sm rounded-lg transition-colors',
              activePeriodFilter === 'year'
                ? 'bg-primary-100 text-primary-700 border border-primary-300'
                : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
            )}
          >
            This Year
          </button>
          <button
            onClick={() => setActivePeriodFilter('quarter')}
            className={clsx(
              'px-3 py-1.5 text-sm rounded-lg transition-colors',
              activePeriodFilter === 'quarter'
                ? 'bg-primary-100 text-primary-700 border border-primary-300'
                : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
            )}
          >
            This Quarter
          </button>
          <button
            onClick={() => setActivePeriodFilter('month')}
            className={clsx(
              'px-3 py-1.5 text-sm rounded-lg transition-colors',
              activePeriodFilter === 'month'
                ? 'bg-primary-100 text-primary-700 border border-primary-300'
                : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
            )}
          >
            This Month
          </button>
          <button
            onClick={() => setActivePeriodFilter('custom')}
            className={clsx(
              'px-3 py-1.5 text-sm rounded-lg transition-colors',
              activePeriodFilter === 'custom'
                ? 'bg-primary-100 text-primary-700 border border-primary-300'
                : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
            )}
          >
            Custom
          </button>
        </div>

        {/* Additional Filters */}
        <div className="flex items-center gap-2 flex-wrap">
          <input
            type="text"
            placeholder="Search employee..."
            value={filters.employeeId}
            onChange={(e) => setFilters((prev) => ({ ...prev, employeeId: e.target.value }))}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700"
          />
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.department}
            onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value }))}
          >
            <option value="">All departments</option>
            {departmentsData?.map((dept) => (
              <option key={dept._id} value={dept._id}>
                {dept.name}
              </option>
            ))}
          </select>
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.leaveTypeId}
            onChange={(e) => setFilters((prev) => ({ ...prev, leaveTypeId: e.target.value }))}
          >
            <option value="">All leave types</option>
            {leaveTypesData?.map((type) => (
              <option key={type._id} value={type._id}>
                {type.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Main Table */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            {employeesData && employeesData.length > 0 ? (
              <div className="text-gray-600">
                <p className="mb-4">
                  Showing {employeesData.length} employees. To view detailed leave balances, click on an employee's profile.
                </p>
                <div className="space-y-2">
                  {employeesData.slice(0, 10).map((employee: any) => (
                    <div key={employee._id} className="p-3 border border-gray-200 rounded-lg hover:bg-gray-50">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-gray-900">
                            {employee.firstName} {employee.lastName}
                          </div>
                          <div className="text-sm text-gray-500">
                            {employee.employeeCode} ·{' '}
                            {typeof employee.department === 'object' ? employee.department?.name : 'N/A'}
                          </div>
                        </div>
                        <div className="text-sm text-gray-500">
                          View balances in employee profile →
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-sm text-gray-500">
                  Note: Bulk leave balance view requires a backend endpoint that aggregates balances across employees.
                </p>
              </div>
            ) : (
              <div className="p-12 text-center text-gray-500">
                {employeesData === undefined ? 'Loading employees...' : 'No employees found'}
              </div>
            )}
          </div>
        </div>

        {/* Right Sidebar */}
        <div className="space-y-6">
          {/* Leave Snapshots */}
          <InfoCard title="Leave Snapshots">
            {leaveSummary ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Total leave used</span>
                  <span className="text-sm font-semibold text-gray-900">{leaveSummary.totalUsed || 0} days</span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Remaining days</span>
                  <span className="text-sm font-semibold text-gray-900">{leaveSummary.totalRemaining || 0} days</span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-500">Loading summary...</div>
            )}
          </InfoCard>

          {/* Team Calendar */}
          <InfoCard title="Team Calendar">
            <div className="space-y-2">
              <p className="text-xs text-gray-500 mb-3">Upcoming approved leaves (next 7 days)</p>
              {upcomingLeaves && upcomingLeaves.length > 0 ? (
                upcomingLeaves.slice(0, 5).map((leave: any) => {
                  const employee = typeof leave.employeeId === 'object' ? leave.employeeId : null;
                  const leaveType = typeof leave.leaveTypeId === 'object' ? leave.leaveTypeId : null;
                  const employeeName = employee && 'firstName' in employee
                    ? `${employee.firstName} ${employee.lastName}`
                    : 'N/A';
                  const formatDate = (dateStr: string) => {
                    return new Date(dateStr).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
                  };
                  
                  return (
                    <div key={leave._id} className="p-2 bg-gray-50 rounded text-sm">
                      <div className="font-medium text-gray-900">{employeeName}</div>
                      <div className="text-gray-600">
                        {leaveType && 'name' in leaveType ? leaveType.name : 'Leave'}
                      </div>
                      <div className="text-gray-500 text-xs">
                        {formatDate(leave.startDate)} - {formatDate(leave.endDate)}
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="text-sm text-gray-500">No upcoming leaves</div>
              )}
            </div>
          </InfoCard>
        </div>
      </div>
    </div>
  );
}

