import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { DataTable } from '../../../shared/components/DataTable';
import { Tabs } from '../../../shared/components/Tabs';
import { clsx } from 'clsx';

export default function ReportsOverviewPage() {
  const [activeTab, setActiveTab] = useState<'workforce' | 'attendance' | 'leave' | 'payroll' | 'recruitment' | 'pms'>('workforce');
  const [dateRange, setDateRange] = useState<'month' | 'quarter' | 'year' | 'custom'>('month');

  // Get date range
  const now = new Date();
  let fromDate: Date;
  let toDate: Date = now;

  if (dateRange === 'month') {
    fromDate = new Date(now.getFullYear(), now.getMonth(), 1);
  } else if (dateRange === 'quarter') {
    const quarter = Math.floor(now.getMonth() / 3);
    fromDate = new Date(now.getFullYear(), quarter * 3, 1);
  } else if (dateRange === 'year') {
    fromDate = new Date(now.getFullYear(), 0, 1);
  } else {
    // Custom - use last month as default
    fromDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  }

  const fromDateISO = fromDate.toISOString();
  const toDateISO = toDate.toISOString();

  // Fetch workforce summary
  const { data: workforceSummary, isLoading: workforceLoading } = useQuery({
    queryKey: ['reports', 'workforce', fromDateISO, toDateISO],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/reports/workforce/summary?from=${fromDateISO}&to=${toDateISO}`
        );
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch workforce summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'workforce',
  });

  // Fetch attendance summary
  const { data: attendanceSummary, isLoading: attendanceLoading } = useQuery({
    queryKey: ['reports', 'attendance', fromDateISO, toDateISO],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/reports/attendance/summary?from=${fromDateISO}&to=${toDateISO}`
        );
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch attendance summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'attendance',
  });

  // Fetch leave usage summary
  const { data: leaveSummary, isLoading: leaveLoading } = useQuery({
    queryKey: ['reports', 'leave', fromDateISO, toDateISO],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/reports/leave/usage?from=${fromDateISO}&to=${toDateISO}`
        );
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch leave summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'leave',
  });

  // Fetch payroll summary
  const { data: payrollSummary, isLoading: payrollLoading } = useQuery({
    queryKey: ['reports', 'payroll'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>('/api/v1/reports/payroll/summary');
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch payroll summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'payroll',
  });

  // Fetch recruitment summary
  const { data: recruitmentSummary, isLoading: recruitmentLoading } = useQuery({
    queryKey: ['reports', 'recruitment'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>('/api/v1/reports/recruitment/summary');
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch recruitment summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'recruitment',
  });

  // Fetch PMS summary
  const { data: pmsSummary, isLoading: pmsLoading } = useQuery({
    queryKey: ['reports', 'pms'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>('/api/v1/reports/pms/summary');
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch PMS summary:', error);
        return null;
      }
    },
    retry: false,
    enabled: activeTab === 'pms',
  });

  const isLoading = workforceLoading || attendanceLoading || leaveLoading || payrollLoading || recruitmentLoading || pmsLoading;

  const renderWorkforceTab = () => {
    if (workforceLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = workforceSummary || {};
    const kpis = {
      totalHeadcount: summary.totalHeadcount || 0,
      activeEmployees: summary.activeEmployees || 0,
      inactiveEmployees: summary.inactiveEmployees || 0,
      joiners: summary.joiners || 0,
      leavers: summary.leavers || 0,
      attritionRate: summary.joiners && summary.totalHeadcount
        ? Math.round((summary.leavers / summary.totalHeadcount) * 100 * 10) / 10
        : 0,
    };

    const departmentData = summary.byDepartment || [];

    return (
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InfoCard title="Total Headcount">
            <p className="text-3xl font-bold text-gray-900">{kpis.totalHeadcount}</p>
          </InfoCard>
          <InfoCard title="New Joiners">
            <p className="text-3xl font-bold text-green-600">+{kpis.joiners}</p>
          </InfoCard>
          <InfoCard title="Leavers">
            <p className="text-3xl font-bold text-red-600">-{kpis.leavers}</p>
          </InfoCard>
          <InfoCard title="Active Employees">
            <p className="text-3xl font-bold text-blue-600">{kpis.activeEmployees}</p>
          </InfoCard>
          <InfoCard title="Inactive Employees">
            <p className="text-3xl font-bold text-gray-600">{kpis.inactiveEmployees}</p>
          </InfoCard>
          <InfoCard title="Attrition Rate">
            <p className="text-3xl font-bold text-orange-600">{kpis.attritionRate}%</p>
          </InfoCard>
        </div>

        {/* Department Breakdown */}
        {departmentData.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Headcount by Department</h3>
            </div>
            <DataTable
              columns={[
                {
                  header: 'Department',
                  accessor: (dept: any) => <span className="text-sm font-medium text-gray-900">{dept.departmentName}</span>,
                },
                {
                  header: 'Total Headcount',
                  accessor: (dept: any) => <span className="text-sm text-gray-900">{dept.headcount}</span>,
                },
                {
                  header: 'Active',
                  accessor: (dept: any) => <span className="text-sm text-green-600">{dept.active}</span>,
                },
                {
                  header: 'Inactive',
                  accessor: (dept: any) => <span className="text-sm text-gray-600">{dept.inactive}</span>,
                },
              ]}
              data={departmentData}
              emptyMessage="No department data available"
            />
          </div>
        )}
      </div>
    );
  };

  const renderAttendanceTab = () => {
    if (attendanceLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = attendanceSummary || {};
    const kpis = {
      totalDays: summary.totalDays || 0,
      presentDays: summary.presentDays || 0,
      absentDays: summary.absentDays || 0,
      onLeaveDays: summary.onLeaveDays || 0,
      lateCount: summary.lateCount || 0,
      earlyCount: summary.earlyCount || 0,
      absenceRate: summary.absenceRate ? Math.round(summary.absenceRate * 100 * 10) / 10 : 0,
    };

    const departmentData = summary.byDepartment || [];

    return (
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InfoCard title="Absence Rate">
            <p className="text-3xl font-bold text-red-600">{kpis.absenceRate}%</p>
          </InfoCard>
          <InfoCard title="Present Days">
            <p className="text-3xl font-bold text-green-600">{kpis.presentDays}</p>
          </InfoCard>
          <InfoCard title="Absent Days">
            <p className="text-3xl font-bold text-red-600">{kpis.absentDays}</p>
          </InfoCard>
          <InfoCard title="Late Arrivals">
            <p className="text-3xl font-bold text-orange-600">{kpis.lateCount}</p>
          </InfoCard>
          <InfoCard title="On Leave Days">
            <p className="text-3xl font-bold text-blue-600">{kpis.onLeaveDays}</p>
          </InfoCard>
          <InfoCard title="Total Days">
            <p className="text-3xl font-bold text-gray-900">{kpis.totalDays}</p>
          </InfoCard>
        </div>

        {/* Department Breakdown */}
        {departmentData.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Department-wise Absence Rates</h3>
            </div>
            <DataTable
              columns={[
                {
                  header: 'Department',
                  accessor: (dept: any) => <span className="text-sm font-medium text-gray-900">{dept.departmentName}</span>,
                },
                {
                  header: 'Absence Rate',
                  accessor: (dept: any) => (
                    <span className="text-sm font-medium text-red-600">
                      {dept.absenceRate ? Math.round(dept.absenceRate * 100 * 10) / 10 : 0}%
                    </span>
                  ),
                },
                {
                  header: 'Late Count',
                  accessor: (dept: any) => <span className="text-sm text-gray-900">{dept.lateCount || 0}</span>,
                },
              ]}
              data={departmentData}
              emptyMessage="No department data available"
            />
          </div>
        )}
      </div>
    );
  };

  const renderLeaveTab = () => {
    if (leaveLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = leaveSummary || {};
    const kpis = {
      totalLeaveDays: summary.totalLeaveDays || 0,
      totalBalance: summary.remainingBalances?.totalBalance || 0,
      averageBalance: summary.remainingBalances?.averageBalance || 0,
    };

    const byType = summary.byType || [];
    const byDepartment = summary.byDepartment || [];

    return (
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InfoCard title="Total Leave Days Used">
            <p className="text-3xl font-bold text-orange-600">{kpis.totalLeaveDays}</p>
          </InfoCard>
          <InfoCard title="Total Remaining Balance">
            <p className="text-3xl font-bold text-green-600">{kpis.totalBalance}</p>
          </InfoCard>
          <InfoCard title="Average Balance">
            <p className="text-3xl font-bold text-blue-600">{kpis.averageBalance}</p>
          </InfoCard>
        </div>

        {/* By Type */}
        {byType.length > 0 && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200">
              <h3 className="text-lg font-semibold text-gray-900">Leave Usage by Type</h3>
            </div>
            <DataTable
              columns={[
                {
                  header: 'Leave Type',
                  accessor: (item: any) => <span className="text-sm font-medium text-gray-900">{item.leaveTypeName}</span>,
                },
                {
                  header: 'Days Used',
                  accessor: (item: any) => <span className="text-sm text-gray-900">{item.daysUsed}</span>,
                },
                {
                  header: 'Request Count',
                  accessor: (item: any) => <span className="text-sm text-gray-900">{item.requestCount}</span>,
                },
              ]}
              data={byType}
              emptyMessage="No leave type data available"
            />
          </div>
        )}
      </div>
    );
  };

  const renderPayrollTab = () => {
    if (payrollLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = payrollSummary || {};
    const kpis = {
      totalEmployees: summary.totalEmployees || 0,
      totalGrossPay: summary.totalGrossPay || 0,
      totalNetPay: summary.totalNetPay || 0,
      totalDeductions: summary.totalDeductions || 0,
      averageGrossPay: summary.averageGrossPay || 0,
      averageNetPay: summary.averageNetPay || 0,
    };

    return (
      <div className="space-y-6">
        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <InfoCard title="Total Employees">
            <p className="text-3xl font-bold text-gray-900">{kpis.totalEmployees}</p>
          </InfoCard>
          <InfoCard title="Total Gross Pay">
            <p className="text-3xl font-bold text-green-600">₹{kpis.totalGrossPay.toLocaleString()}</p>
          </InfoCard>
          <InfoCard title="Total Net Pay">
            <p className="text-3xl font-bold text-blue-600">₹{kpis.totalNetPay.toLocaleString()}</p>
          </InfoCard>
          <InfoCard title="Total Deductions">
            <p className="text-3xl font-bold text-red-600">₹{kpis.totalDeductions.toLocaleString()}</p>
          </InfoCard>
          <InfoCard title="Average Gross Pay">
            <p className="text-3xl font-bold text-gray-900">₹{Math.round(kpis.averageGrossPay).toLocaleString()}</p>
          </InfoCard>
          <InfoCard title="Average Net Pay">
            <p className="text-3xl font-bold text-gray-900">₹{Math.round(kpis.averageNetPay).toLocaleString()}</p>
          </InfoCard>
        </div>
      </div>
    );
  };

  const renderRecruitmentTab = () => {
    if (recruitmentLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = recruitmentSummary || {};

    return (
      <div className="space-y-6">
        <InfoCard title="Recruitment Summary">
          <p className="text-gray-600">Recruitment metrics will be displayed here</p>
        </InfoCard>
      </div>
    );
  };

  const renderPmsTab = () => {
    if (pmsLoading) {
      return (
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      );
    }

    const summary = pmsSummary || {};

    return (
      <div className="space-y-6">
        <InfoCard title="Performance Management Summary">
          <p className="text-gray-600">PMS metrics will be displayed here</p>
        </InfoCard>
      </div>
    );
  };

  return (
    <PageShell title="HR Analytics & Reports">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">HR Analytics & Reports</h1>
              <p className="text-sm text-gray-600">Comprehensive insights across all HR functions</p>
            </div>
            <div className="flex items-center gap-2">
              {['month', 'quarter', 'year', 'custom'].map((range) => (
                <button
                  key={range}
                  onClick={() => setDateRange(range as any)}
                  className={clsx(
                    'px-4 py-2 rounded-full text-sm font-medium transition-colors',
                    dateRange === range
                      ? 'bg-primary-600 text-white'
                      : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
                  )}
                >
                  {range === 'month' ? 'This Month' : range === 'quarter' ? 'This Quarter' : range === 'year' ? 'This Year' : 'Custom'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <Tabs
            tabs={[
              { id: 'workforce', label: 'Workforce' },
              { id: 'attendance', label: 'Attendance' },
              { id: 'leave', label: 'Leave' },
              { id: 'payroll', label: 'Payroll' },
              { id: 'recruitment', label: 'Recruitment' },
              { id: 'pms', label: 'Performance' },
            ]}
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab as any)}
          />
        </div>

        {/* Tab Content */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          {activeTab === 'workforce' && renderWorkforceTab()}
          {activeTab === 'attendance' && renderAttendanceTab()}
          {activeTab === 'leave' && renderLeaveTab()}
          {activeTab === 'payroll' && renderPayrollTab()}
          {activeTab === 'recruitment' && renderRecruitmentTab()}
          {activeTab === 'pms' && renderPmsTab()}
        </div>
      </div>
    </PageShell>
  );
}

