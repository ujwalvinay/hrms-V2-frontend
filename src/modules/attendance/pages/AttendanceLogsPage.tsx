import { useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { DataTable } from '../../../shared/components/DataTable';
import { clsx } from 'clsx';
import { useDepartments } from '../../../shared/hooks/useDepartments';
import { Modal } from '../../../shared/components/Modal';
import type { Employee } from '../../../shared/types/employee';
import type {
  AttendanceRecord,
  AttendanceFilters,
  PaginatedAttendanceRecords,
  PaginatedResponse,
} from '../../../shared/types/attendance';

export function AttendanceLogsPage() {
  const [activeDateFilter, setActiveDateFilter] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [filters, setFilters] = useState<AttendanceFilters>({
    page: 1,
    limit: 20,
  });
  const { data: departmentsData } = useDepartments();
  const [showColumnSettings, setShowColumnSettings] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState<Record<string, boolean>>(() => {
    const saved = localStorage.getItem('attendanceColumnSettings');
    if (saved) return JSON.parse(saved);
    return {
      employee: true,
      date: true,
      shift: true,
      inout: true,
      source: true,
      status: true,
      workhours: true,
      correction: true,
      actions: true,
    };
  });
  const [showManualEntry, setShowManualEntry] = useState(false);
  const [manualForm, setManualForm] = useState({
    employeeId: '',
    date: '',
    checkIn: '',
    checkOut: '',
    source: 'manual',
    note: '',
  });
  const [employeeSearch, setEmployeeSearch] = useState('');
  const [selectedEmployeeName, setSelectedEmployeeName] = useState('');

  const { data: employeeSearchResults } = useQuery<PaginatedResponse<Employee>>({
    queryKey: ['employees-search', employeeSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      params.append('search', employeeSearch);
      params.append('limit', '5');
      const response = await apiClient.get<ApiResponse<Employee[]> & { pagination: any }>(
        `/api/v1/employees?${params.toString()}`
      );
      const responseData = response.data as unknown as {
        success: boolean;
        data: Employee[];
        pagination: any;
      };
      return {
        data: Array.isArray(responseData?.data) ? responseData.data : [],
        pagination: responseData?.pagination,
      };
    },
    enabled: employeeSearch.length >= 2,
    staleTime: 30000,
  });

  // Calculate date range based on active filter
  const getDateRange = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    switch (activeDateFilter) {
      case 'today':
        return {
          startDate: today.toISOString().split('T')[0],
          endDate: today.toISOString().split('T')[0],
        };
      case 'week':
        const weekStart = new Date(today);
        weekStart.setDate(today.getDate() - today.getDay());
        const weekEnd = new Date(weekStart);
        weekEnd.setDate(weekStart.getDate() + 6);
        return {
          startDate: weekStart.toISOString().split('T')[0],
          endDate: weekEnd.toISOString().split('T')[0],
        };
      case 'month':
        const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
        const monthEnd = new Date(today.getFullYear(), today.getMonth() + 1, 0);
        return {
          startDate: monthStart.toISOString().split('T')[0],
          endDate: monthEnd.toISOString().split('T')[0],
        };
      default:
        return {
          startDate: filters.startDate,
          endDate: filters.endDate,
        };
    }
  };

  const dateRange = getDateRange();
  const queryFilters = {
    ...filters,
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
  };

  const {
    data: attendanceData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedAttendanceRecords>({
    queryKey: ['attendance-records', queryFilters],
    queryFn: async (): Promise<PaginatedAttendanceRecords> => {
      const params = new URLSearchParams();
      if (queryFilters.employeeId) params.append('employeeId', queryFilters.employeeId);
      if (queryFilters.department) params.append('department', queryFilters.department);
      if (queryFilters.startDate) params.append('startDate', queryFilters.startDate);
      if (queryFilters.endDate) params.append('endDate', queryFilters.endDate);
      if (queryFilters.status) params.append('status', queryFilters.status);
      if (queryFilters.workTypeId) params.append('workTypeId', queryFilters.workTypeId);
      if (queryFilters.source) params.append('source', queryFilters.source);
      if (queryFilters.page) params.append('page', queryFilters.page.toString());
      if (queryFilters.limit) params.append('limit', queryFilters.limit.toString());
      if (queryFilters.sortBy) params.append('sortBy', queryFilters.sortBy);
      if (queryFilters.sortOrder) params.append('sortOrder', queryFilters.sortOrder);

      const response = await apiClient.get<ApiResponse<AttendanceRecord[]> & { pagination: any }>(
        `/api/v1/attendance/records?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: AttendanceRecord[];
        pagination: any;
      };

      return {
        data: Array.isArray(responseData?.data) ? responseData.data : [],
        pagination: responseData?.pagination || {
          page: queryFilters.page || 1,
          limit: queryFilters.limit || 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    staleTime: 30000, // 30 seconds
  });

  const formatTime = (timeString?: string | null) => {
    if (!timeString) return '—';
    const date = new Date(timeString);
    return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: false });
  };

  const formatWorkHours = (minutes?: number) => {
    if (!minutes) return '0h';
    const hours = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hours}h ${mins}m`;
  };

  const getStatusBadgeVariant = (status: AttendanceRecord['status']) => {
    switch (status) {
      case 'present':
        return 'active' as const;
      case 'absent':
        return 'error' as const;
      case 'on-leave':
      case 'late':
      case 'overtime':
        return 'warning' as const;
      default:
        return 'info' as const;
    }
  };

  const formatStatusLabel = (status: AttendanceRecord['status']) => {
    const labels: Record<AttendanceRecord['status'], string> = {
      present: 'Present',
      absent: 'Absent',
      'on-leave': 'On leave',
      weekoff: 'Weekoff',
      holiday: 'Holiday',
      late: 'Late',
      'half-day': 'Half day',
      overtime: 'Overtime',
    };
    return labels[status] || status;
  };

  const getEmployee = (record: AttendanceRecord) => {
    // employeeId can be a string (ObjectId) or populated object
    if (typeof record.employeeId === 'object' && record.employeeId !== null) {
      return record.employeeId;
    }
    return null;
  };

  const getEmployeeId = (record: AttendanceRecord) => {
    if (typeof record.employeeId === 'string') return record.employeeId;
    if (record.employeeId && typeof record.employeeId === 'object') {
      // @ts-expect-error populated object may have _id
      return record.employeeId._id || record.employeeId.id;
    }
    return '';
  };

  const getEmployeeName = (record: AttendanceRecord) => {
    const employee = getEmployee(record);
    if (employee && 'firstName' in employee) {
      return `${employee.firstName} ${employee.lastName}`;
    }
    return 'N/A';
  };

  const getEmployeeCode = (record: AttendanceRecord) => {
    const employee = getEmployee(record);
    if (employee && 'employeeCode' in employee) {
      return employee.employeeCode;
    }
    return 'N/A';
  };

  const getDepartmentName = (record: AttendanceRecord) => {
    const employee = getEmployee(record);
    if (employee && 'department' in employee && employee.department) {
      if (typeof employee.department === 'object') {
        return employee.department.name;
      }
    }
    return 'N/A';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const records = attendanceData?.data || [];
  const pagination = attendanceData?.pagination;

  const persistColumns = (next: Record<string, boolean>) => {
    setVisibleColumns(next);
    localStorage.setItem('attendanceColumnSettings', JSON.stringify(next));
  };

  const handleExport = () => {
    if (!records || records.length === 0) {
      window.alert('No records to export');
      return;
    }
    const headers = ['Employee', 'Employee Code', 'Department', 'Date', 'Shift', 'In', 'Out', 'Source', 'Status', 'Work hours'];
    const rows = records.map((r) => {
      const name = getEmployeeName(r);
      const code = getEmployeeCode(r);
      const dept = getDepartmentName(r);
      const date = formatDate(r.date);
      const shift = typeof r.workType === 'object' && r.workType && 'name' in r.workType ? (r.workType as any).name || '' : '';
      const checkIn = r.checkIn ? new Date(r.checkIn).toISOString() : '';
      const checkOut = r.checkOut ? new Date(r.checkOut).toISOString() : '';
      const source = r.source;
      const status = formatStatusLabel(r.status);
      const workHours = formatWorkHours(r.totalWorkedMinutes || r.workHours);
      return [name, code, dept, date, shift, checkIn, checkOut, source, status, workHours];
    });
    const csv = [headers, ...rows]
      .map((row) => row.map((field) => `"${String(field ?? '').replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `attendance-${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const manualMutation = useMutation({
    mutationFn: async () => {
      if (!manualForm.employeeId || !manualForm.date) {
        throw new Error('Employee and date are required');
      }
      const payload: any = {
        employeeId: manualForm.employeeId,
        date: manualForm.date,
        source: manualForm.source || 'manual',
        note: manualForm.note || '',
      };
      if (manualForm.checkIn) payload.checkIn = manualForm.checkIn;
      if (manualForm.checkOut) payload.checkOut = manualForm.checkOut;
      const response = await apiClient.post<ApiResponse<AttendanceRecord>>('/api/v1/attendance/records', payload);
      return response.data.data;
    },
    onSuccess: () => {
      setShowManualEntry(false);
      setManualForm({
        employeeId: '',
        date: '',
        checkIn: '',
        checkOut: '',
        source: 'manual',
        note: '',
      });
      refetch();
    },
    onError: (err) => {
      console.error('Manual entry failed', err);
      window.alert('Failed to save manual entry. Please check required fields.');
    },
  });

  const handleManualSubmit = () => {
    manualMutation.mutate();
  };

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load attendance records'} onRetry={() => refetch()} />
      </div>
    );
  }

  const columns = [
    {
      header: 'Employee',
      accessor: (record: AttendanceRecord) => {
        const name = getEmployeeName(record);
        const code = getEmployeeCode(record);
        const dept = getDepartmentName(record);
        const initials = name !== 'N/A' 
          ? name.split(' ').map((n) => n[0]).join('').toUpperCase().slice(0, 2)
          : 'N/A';
        
        return (
          <div className="flex items-center">
            <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold mr-3 flex-shrink-0">
              {initials}
            </div>
            <div>
              <div className="text-sm font-medium text-gray-900">{name}</div>
              <div className="text-sm text-gray-500">
                {code} · {dept}
              </div>
            </div>
          </div>
        );
      },
    },
    {
      header: 'Date',
      accessor: (record: AttendanceRecord) => formatDate(record.date),
    },
    {
      header: 'Shift',
      accessor: (record: AttendanceRecord) => {
        // workType can be a string (ObjectId) or populated object
        if (record.workType && typeof record.workType === 'object' && 'name' in record.workType) {
          const startTime = record.workType.startTime || '';
          const endTime = record.workType.endTime || '';
          // Times are stored in HH:mm format (string)
          if (startTime && endTime) {
            return `${record.workType.name} ${startTime}-${endTime}`;
          }
          return record.workType.name || 'N/A';
        }
        return 'N/A';
      },
    },
    {
      header: 'In / Out',
      accessor: (record: AttendanceRecord) => (
        <div className="text-sm">
          {formatTime(record.checkIn)} / {formatTime(record.checkOut)}
        </div>
      ),
    },
    {
      header: 'Source',
      accessor: (record: AttendanceRecord) => (
        <span className="text-sm capitalize">{record.source}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (record: AttendanceRecord) => (
        <StatusBadge status={formatStatusLabel(record.status)} variant={getStatusBadgeVariant(record.status)} />
      ),
    },
    {
      header: 'Work hours',
      accessor: (record: AttendanceRecord) => formatWorkHours(record.totalWorkedMinutes || record.workHours),
    },
    {
      header: 'Correction',
      accessor: (record: AttendanceRecord) => {
        if (record.correctionStatus) {
          const labels: Record<string, string> = {
            'auto-regularized': 'Auto-regularized',
            'pending': 'Pending approval',
            'approved': 'Approved',
            'rejected': 'Rejected',
          };
          return (
            <span className="text-sm text-gray-600">
              {labels[record.correctionStatus] || record.correctionStatus}
            </span>
          );
        }
        return <span className="text-sm text-gray-400">—</span>;
      },
    },
    {
      header: 'Actions',
      accessor: (record: AttendanceRecord) => (
        <div className="flex items-center gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              // TODO: Implement correct action
            }}
            className="text-sm text-primary-600 hover:text-primary-800"
          >
            Correct
          </button>
          <span className="text-gray-300">|</span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              // TODO: Implement view history
            }}
            className="text-sm text-gray-600 hover:text-gray-800"
          >
            View history
          </button>
        </div>
      ),
    },
  ];
  const filteredColumns = columns.filter((col) => {
    if (col.header === 'Employee') return visibleColumns.employee;
    if (col.header === 'Date') return visibleColumns.date;
    if (col.header === 'Shift') return visibleColumns.shift;
    if (col.header === 'In / Out') return visibleColumns.inout;
    if (col.header === 'Source') return visibleColumns.source;
    if (col.header === 'Status') return visibleColumns.status;
    if (col.header === 'Work hours') return visibleColumns.workhours;
    if (col.header === 'Correction') return visibleColumns.correction;
    if (col.header === 'Actions') return visibleColumns.actions;
    return true;
  });

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-gray-900 mb-2">Daily attendance logs</h1>
        <p className="text-sm text-gray-600">Track biometric syncs, manual entries & corrections.</p>
      </div>

      {/* Action Buttons */}
      <div className="flex items-center justify-end gap-3 mb-4">
        <button
          onClick={() => setShowColumnSettings(true)}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Column settings
        </button>
        <button
          onClick={() => handleExport()}
          className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Export
        </button>
        <button
          onClick={() => setShowManualEntry(true)}
          className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
        >
          Manual entry
        </button>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-gray-900 mb-1">Filters</h3>
          <p className="text-xs text-gray-600">Refine logs by date, team, status and source.</p>
        </div>

        <div className="flex items-center gap-4 flex-wrap">
          {/* Date Range Filters */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setActiveDateFilter('today')}
              className={clsx(
                'px-3 py-1.5 text-sm rounded-lg transition-colors',
                activeDateFilter === 'today'
                  ? 'bg-primary-100 text-primary-700 border border-primary-300'
                  : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
              )}
            >
              Today
            </button>
            <button
              onClick={() => setActiveDateFilter('week')}
              className={clsx(
                'px-3 py-1.5 text-sm rounded-lg transition-colors',
                activeDateFilter === 'week'
                  ? 'bg-primary-100 text-primary-700 border border-primary-300'
                  : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
              )}
            >
              This Week
            </button>
            <button
              onClick={() => setActiveDateFilter('month')}
              className={clsx(
                'px-3 py-1.5 text-sm rounded-lg transition-colors',
                activeDateFilter === 'month'
                  ? 'bg-primary-100 text-primary-700 border border-primary-300'
                  : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
              )}
            >
              This Month
            </button>
            <button
              onClick={() => setActiveDateFilter('custom')}
              className={clsx(
                'px-3 py-1.5 text-sm rounded-lg transition-colors',
                activeDateFilter === 'custom'
                  ? 'bg-primary-100 text-primary-700 border border-primary-300'
                  : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
              )}
            >
              Custom
            </button>
          </div>

          {/* Department Filter */}
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.department || ''}
            onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value || undefined, page: 1 }))}
          >
            <option value="">All departments</option>
            {departmentsData?.map((dept) => (
              <option key={dept._id} value={dept._id}>
                {dept.name}
              </option>
            ))}
          </select>

          {/* Status Filter */}
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.status || ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                status: (e.target.value as AttendanceRecord['status']) || undefined,
                page: 1,
              }))
            }
          >
            <option value="">All Status</option>
            <option value="present">Present</option>
            <option value="absent">Absent</option>
            <option value="on-leave">On Leave</option>
            <option value="late">Late</option>
            <option value="overtime">Overtime</option>
          </select>

          {/* Source Filter */}
          <select
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
            value={filters.source || ''}
            onChange={(e) =>
              setFilters((prev) => ({
                ...prev,
                source: (e.target.value as AttendanceRecord['source']) || undefined,
                page: 1,
              }))
            }
          >
            <option value="">All Sources</option>
            <option value="biometric">Biometric</option>
            <option value="manual">Manual</option>
            <option value="web">Web</option>
            <option value="import">Import</option>
          </select>

          <button
            onClick={() => {
              setFilters({ page: 1, limit: 20 });
              setActiveDateFilter('today');
            }}
            className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900"
          >
            Clear all
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <DataTable
              columns={filteredColumns}
              data={records}
              emptyMessage="No attendance records found"
              onRowClick={(record) => {
                const id = getEmployeeId(record);
                if (id) {
                  window.location.href = `/admin/attendance/employee/${id}`;
                }
              }}
            />

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }))}
                    disabled={pagination.page === 1}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))}
                    disabled={pagination.page >= pagination.totalPages}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* Column Settings Modal */}
      <Modal
        isOpen={showColumnSettings}
        onClose={() => setShowColumnSettings(false)}
        title="Column settings"
        size="md"
      >
        <div className="space-y-3">
          {[
            { key: 'employee', label: 'Employee' },
            { key: 'date', label: 'Date' },
            { key: 'shift', label: 'Shift' },
            { key: 'inout', label: 'In / Out' },
            { key: 'source', label: 'Source' },
            { key: 'status', label: 'Status' },
            { key: 'workhours', label: 'Work hours' },
            { key: 'correction', label: 'Correction' },
            { key: 'actions', label: 'Actions' },
          ].map((col) => (
            <label key={col.key} className="flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={visibleColumns[col.key]}
                onChange={(e) => {
                  const next = { ...visibleColumns, [col.key]: e.target.checked };
                  persistColumns(next);
                }}
                className="h-4 w-4 text-primary-600 border-gray-300 rounded"
              />
              {col.label}
            </label>
          ))}
        </div>
      </Modal>

      {/* Manual Entry Modal */}
      <Modal
        isOpen={showManualEntry}
        onClose={() => setShowManualEntry(false)}
        title="Manual attendance entry"
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
              <div className="relative">
                <input
                  type="text"
                  value={employeeSearch}
                  onChange={(e) => {
                    setEmployeeSearch(e.target.value);
                    setSelectedEmployeeName('');
                  }}
                  placeholder="Search by name or ID"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
                {employeeSearch.length >= 2 && employeeSearchResults?.data && employeeSearchResults.data.length > 0 && (
                  <div className="absolute z-10 mt-1 w-full bg-white border border-gray-200 rounded-lg shadow max-h-48 overflow-y-auto">
                    {employeeSearchResults.data.map((emp) => (
                      <button
                        key={emp._id}
                        type="button"
                        onClick={() => {
                          setManualForm((prev) => ({ ...prev, employeeId: emp._id || '' }));
                          setEmployeeSearch(emp.firstName && emp.lastName ? `${emp.firstName} ${emp.lastName}` : emp.employeeCode || emp.email || '');
                          setSelectedEmployeeName(emp.firstName && emp.lastName ? `${emp.firstName} ${emp.lastName}` : '');
                        }}
                        className="w-full text-left px-3 py-2 hover:bg-gray-50 text-sm text-gray-700"
                      >
                        <div className="font-medium">
                          {emp.firstName} {emp.lastName}
                        </div>
                        <div className="text-xs text-gray-500">{emp.employeeCode || emp.email}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {selectedEmployeeName && (
                <p className="text-xs text-gray-500 mt-1">Selected: {selectedEmployeeName}</p>
              )}
              {manualForm.employeeId && !selectedEmployeeName && (
                <p className="text-xs text-gray-500 mt-1">Selected ID: {manualForm.employeeId}</p>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
              <input
                type="date"
                value={manualForm.date}
                onChange={(e) => setManualForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Source</label>
              <select
                value={manualForm.source}
                onChange={(e) => setManualForm((prev) => ({ ...prev, source: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
              >
                <option value="manual">Manual</option>
                <option value="web">Web</option>
                <option value="import">Import</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-in</label>
              <input
                type="time"
                value={manualForm.checkIn}
                onChange={(e) => setManualForm((prev) => ({ ...prev, checkIn: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Check-out</label>
              <input
                type="time"
                value={manualForm.checkOut}
                onChange={(e) => setManualForm((prev) => ({ ...prev, checkOut: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Note</label>
              <textarea
                value={manualForm.note}
                onChange={(e) => setManualForm((prev) => ({ ...prev, note: e.target.value }))}
                rows={3}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setShowManualEntry(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => handleManualSubmit()}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
            >
              Save
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

