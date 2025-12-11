import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { clsx } from 'clsx';
import type { Employee } from '../../../shared/types/employee';
import type { AttendanceRecord, AttendanceSummary } from '../../../shared/types/attendance';

export function EmployeeAttendancePage() {
  const { employeeId } = useParams<{ employeeId: string }>();
  const navigate = useNavigate();
  const [selectedDate, setSelectedDate] = useState(new Date());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  // Fetch employee details
  const {
    data: employee,
    isLoading: isLoadingEmployee,
    isError: isErrorEmployee,
    error: employeeError,
  } = useQuery<Employee>({
    queryKey: ['employee', employeeId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Employee>>(`/api/v1/employees/${employeeId}`);
      return response.data.data;
    },
    enabled: !!employeeId,
  });

  // Calculate month date range
  const monthStart = new Date(selectedYear, selectedMonth, 1);
  const monthEnd = new Date(selectedYear, selectedMonth + 1, 0);
  const monthStartStr = monthStart.toISOString().split('T')[0];
  const monthEndStr = monthEnd.toISOString().split('T')[0];

  // Fetch attendance summary for the month
  const { data: attendanceSummary } = useQuery<AttendanceSummary>({
    queryKey: ['attendance-summary', employeeId, monthStartStr, monthEndStr],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AttendanceSummary>>(
        `/api/v1/reports/attendance/summary?employeeId=${employeeId}&from=${monthStart.toISOString()}&to=${monthEnd.toISOString()}`
      );
      return response.data.data;
    },
    enabled: !!employeeId && !!employee,
    staleTime: 60000, // 1 minute
  });

  // Fetch daily attendance records for the month
  const { data: attendanceRecordsData } = useQuery<{ data: AttendanceRecord[] }>({
    queryKey: ['attendance-records', employeeId, monthStartStr, monthEndStr],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AttendanceRecord[]> & { pagination?: any }>(
        `/api/v1/attendance/records?employeeId=${employeeId}&startDate=${monthStartStr}&endDate=${monthEndStr}&limit=100`
      );
      const responseData = response.data as unknown as {
        success: boolean;
        data: AttendanceRecord[];
        pagination?: any;
      };
      return { data: responseData?.data || [] };
    },
    enabled: !!employeeId && !!employee,
    staleTime: 60000,
  });

  // Fetch leave balances
  const { data: leaveBalances } = useQuery({
    queryKey: ['leave-balances', employeeId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any>>(`/api/v1/leave/balances/${employeeId}`);
      return response.data.data;
    },
    enabled: !!employeeId && !!employee,
  });

  if (isLoadingEmployee) {
    return (
      <div className="p-6 flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isErrorEmployee || !employee) {
    return (
      <div className="p-6">
        <ErrorState
          message={employeeError?.message || 'Failed to load employee attendance'}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  const getDepartmentName = () => {
    if (typeof employee.department === 'object' && employee.department?.name) {
      return employee.department.name;
    }
    return 'N/A';
  };

  const getDesignationName = () => {
    if (typeof employee.designation === 'object' && employee.designation?.name) {
      return employee.designation.name;
    }
    return 'N/A';
  };

  const getManagerName = () => {
    if (!employee.manager) return 'N/A';
    if (typeof employee.manager === 'object') {
      return `${employee.manager.firstName} ${employee.manager.lastName}`;
    }
    return 'N/A';
  };

  const navigateMonth = (direction: 'prev' | 'next' | 'today') => {
    if (direction === 'today') {
      const today = new Date();
      setSelectedMonth(today.getMonth());
      setSelectedYear(today.getFullYear());
    } else if (direction === 'prev') {
      if (selectedMonth === 0) {
        setSelectedMonth(11);
        setSelectedYear(selectedYear - 1);
      } else {
        setSelectedMonth(selectedMonth - 1);
      }
    } else {
      if (selectedMonth === 11) {
        setSelectedMonth(0);
        setSelectedYear(selectedYear + 1);
      } else {
        setSelectedMonth(selectedMonth + 1);
      }
    }
  };

  const getDayStatus = (day: number): AttendanceRecord['status'] | 'weekend' | 'holiday' | null => {
    const date = new Date(selectedYear, selectedMonth, day);
    date.setHours(0, 0, 0, 0);
    
    // Check if weekend
    if (date.getDay() === 0 || date.getDay() === 6) {
      return 'weekend';
    }

    // Find attendance record for this day
    if (attendanceRecordsData?.data) {
      const dateStr = date.toISOString().split('T')[0];
      const record = attendanceRecordsData.data.find((r) => {
        const recordDate = new Date(r.date);
        recordDate.setHours(0, 0, 0, 0);
        return recordDate.toISOString().split('T')[0] === dateStr;
      });
      
      if (record) {
        return record.status;
      }
    }

    return null;
  };

  const getStatusColor = (status: AttendanceRecord['status'] | 'weekend' | 'holiday' | null) => {
    switch (status) {
      case 'present':
        return 'bg-green-100 text-green-800';
      case 'absent':
        return 'bg-red-100 text-red-800';
      case 'on-leave':
        return 'bg-yellow-100 text-yellow-800';
      case 'overtime':
        return 'bg-orange-100 text-orange-800';
      case 'late':
        return 'bg-orange-100 text-orange-800';
      case 'weekend':
        return 'bg-gray-100 text-gray-600';
      case 'holiday':
        return 'bg-blue-100 text-blue-800';
      default:
        return 'bg-gray-50 text-gray-400';
    }
  };

  const formatStatusLabel = (status: AttendanceRecord['status'] | 'weekend' | 'holiday' | null) => {
    if (!status) return '';
    const labels: Record<string, string> = {
      present: 'Present',
      absent: 'Absent',
      'on-leave': 'Leave',
      overtime: 'OT',
      late: 'Late',
      weekend: 'WE',
      holiday: 'HD',
      weekoff: 'WO',
      'half-day': 'HD',
    };
    return labels[status] || status;
  };

  // Generate calendar days
  const firstDayOfMonth = new Date(selectedYear, selectedMonth, 1).getDay();
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const calendarDays: (number | null)[] = [];
  
  // Add empty cells for days before month starts
  for (let i = 0; i < firstDayOfMonth; i++) {
    calendarDays.push(null);
  }
  
  // Add days of the month
  for (let day = 1; day <= daysInMonth; day++) {
    calendarDays.push(day);
  }

  const monthNames = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];

  const summary = attendanceSummary || {
    totalWorkingDays: 0,
    daysPresent: 0,
    daysAbsent: 0,
    leaveDays: 0,
    lateArrivals: 0,
    overtimeHours: 0,
    totalWorkHours: 0,
    compliance: 0,
  };

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/attendance/logs')}
          className="text-sm text-gray-600 hover:text-gray-900 mb-4 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Attendance Logs
        </button>

        <div className="flex items-center justify-between mb-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {getDesignationName()} · {getDepartmentName()} · Employee ID: {employee.employeeCode} · Manager: {getManagerName()}
            </p>
          </div>

          {/* Month Navigation */}
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigateMonth('prev')}
              className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </button>
            <span className="text-lg font-semibold text-gray-900 min-w-[140px] text-center">
              {monthNames[selectedMonth]} {selectedYear}
            </span>
            <button
              onClick={() => navigateMonth('next')}
              className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button
              onClick={() => navigateMonth('today')}
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Today
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Column - Summary Cards and Calendar */}
        <div className="lg:col-span-2 space-y-6">
          {/* Summary Cards */}
          <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
            <InfoCard title="Working Days" className="p-4">
              <div className="text-2xl font-bold text-gray-900">{summary.totalWorkingDays}</div>
            </InfoCard>
            <InfoCard title="Present" className="p-4">
              <div className="text-2xl font-bold text-green-600">{summary.daysPresent}</div>
            </InfoCard>
            <InfoCard title="Absent" className="p-4">
              <div className="text-2xl font-bold text-red-600">{summary.daysAbsent}</div>
            </InfoCard>
            <InfoCard title="Leave Days" className="p-4">
              <div className="text-2xl font-bold text-yellow-600">{summary.leaveDays}</div>
            </InfoCard>
            <InfoCard title="Late Arrivals" className="p-4">
              <div className="text-2xl font-bold text-orange-600">{summary.lateArrivals}</div>
            </InfoCard>
            <InfoCard title="Overtime Hours" className="p-4">
              <div className="text-2xl font-bold text-blue-600">{Math.round(summary.overtimeHours)}h</div>
            </InfoCard>
          </div>

          {/* Calendar Grid */}
          <InfoCard title={`${monthNames[selectedMonth]} ${selectedYear}`}>
            <div className="grid grid-cols-7 gap-2">
              {/* Day headers */}
              {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
                <div key={day} className="text-center text-xs font-semibold text-gray-500 py-2">
                  {day}
                </div>
              ))}

              {/* Calendar days */}
              {calendarDays.map((day, index) => {
                if (day === null) {
                  return <div key={`empty-${index}`} className="h-12"></div>;
                }

                const status = getDayStatus(day);
                const date = new Date(selectedYear, selectedMonth, day);
                date.setHours(0, 0, 0, 0);
                const dateStr = date.toISOString().split('T')[0];
                const record = attendanceRecordsData?.data?.find((r) => {
                  const recordDate = new Date(r.date);
                  recordDate.setHours(0, 0, 0, 0);
                  return recordDate.toISOString().split('T')[0] === dateStr;
                });

                return (
                  <button
                    key={day}
                    onClick={() => {
                      // TODO: Open day details modal/side panel
                    }}
                    className={clsx(
                      'h-12 border rounded-lg flex flex-col items-center justify-center text-xs transition-colors hover:ring-2 hover:ring-primary-500',
                      getStatusColor(status)
                    )}
                  >
                    <span className="font-semibold">{day}</span>
                    {status && (
                      <span className="text-[10px] mt-0.5">{formatStatusLabel(status)}</span>
                    )}
                  </button>
                );
              })}
            </div>
          </InfoCard>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Leave and Balance */}
          <InfoCard title="Leave and Balance">
            {leaveBalances ? (
              <div className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Annual</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {leaveBalances.annual || 0} days
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Sick</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {leaveBalances.sick || 0} days
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <span className="text-sm text-gray-600">Other</span>
                  <span className="text-sm font-semibold text-gray-900">
                    {leaveBalances.other || 0} days
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-sm text-gray-500">Loading leave balances...</div>
            )}
          </InfoCard>

          {/* Attendance Actions */}
          <InfoCard title="Attendance Actions">
            <div className="space-y-2">
              <button className="w-full px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700">
                Apply for leave
              </button>
              <button className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                Approve pending corrections
              </button>
              <button className="w-full px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50">
                Lock month for payroll
              </button>
            </div>
          </InfoCard>
        </div>
      </div>
    </div>
  );
}

