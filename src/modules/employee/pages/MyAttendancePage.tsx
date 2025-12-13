import { useMemo, useState } from 'react';
import { useQuery, useMutation } from '@tanstack/react-query';
import clsx from 'clsx';
import { useAuth } from '../../../shared/hooks/useAuth';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import { fetchAttendanceRecords, createAttendanceCorrection } from '../../attendance/api';
import { fetchFirstEmployeeByEmail } from '../../employees/api';
import type { AttendanceRecord } from '../../../shared/types/attendance';

const ISSUE_TYPES = [
  { value: 'missing-punch', label: 'Missing punch' },
  { value: 'incorrect-hours', label: 'Incorrect hours' },
  { value: 'marked-absent', label: 'Marked absent by mistake' },
  { value: 'other', label: 'Other' },
];

export default function MyAttendancePage() {
  const { currentUser } = useAuth();
  const employeeId = currentUser?.employeeId || null;
  const userEmail = currentUser?.email || '';

  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());
  const [correctionOpen, setCorrectionOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [issueType, setIssueType] = useState<string>('missing-punch');
  const [reason, setReason] = useState<string>('');

  const monthStart = useMemo(() => new Date(selectedYear, selectedMonth, 1), [selectedMonth, selectedYear]);
  const monthEnd = useMemo(() => new Date(selectedYear, selectedMonth + 1, 0), [selectedMonth, selectedYear]);
  const from = monthStart.toISOString();
  const to = new Date(monthEnd.getFullYear(), monthEnd.getMonth(), monthEnd.getDate(), 23, 59, 59, 999).toISOString();

  // Fallback lookup if employeeId is missing in auth payload
  const {
    data: employeeByEmail,
    isLoading: isSearchingByEmail,
    isError: isSearchError,
    error: searchError,
  } = useQuery({
    queryKey: ['employee', 'self', 'attendance', 'by-email', userEmail],
    queryFn: () => fetchFirstEmployeeByEmail(userEmail),
    enabled: !employeeId && !!userEmail,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedEmployeeId = employeeId || employeeByEmail?._id || null;

const {
    data: records = [],
    isLoading: recordsLoading,
    isError: recordsError,
    refetch: refetchRecords,
  } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance', 'my', 'records', resolvedEmployeeId, selectedYear, selectedMonth],
    enabled: !!resolvedEmployeeId,
    queryFn: () => fetchAttendanceRecords(resolvedEmployeeId!, monthStart.toISOString().split('T')[0], monthEnd.toISOString().split('T')[0]),
  });

  const correctionMutation = useMutation({
    mutationFn: async () => {
      if (!employeeId || !selectedDate) throw new Error('Missing data');
      const dateISO = new Date(selectedDate).toISOString();
      const requestedStatus = issueType === 'marked-absent' ? 'present' : 'present';
      return createAttendanceCorrection({
        employeeId,
        type: 'regularization',
        date: dateISO,
        requestedStatus,
        reason: reason || ISSUE_TYPES.find((t) => t.value === issueType)?.label || 'Correction request',
      });
    },
    onSuccess: () => {
      setCorrectionOpen(false);
      setReason('');
      // Refresh records so indicator can show
      refetchRecords();
    },
  });

  const navigateMonth = (direction: 'prev' | 'next' | 'today') => {
    if (direction === 'today') {
      const now = new Date();
      setSelectedMonth(now.getMonth());
      setSelectedYear(now.getFullYear());
      return;
    }
    if (direction === 'prev') {
      if (selectedMonth === 0) {
        setSelectedMonth(11);
        setSelectedYear((y) => y - 1);
      } else {
        setSelectedMonth((m) => m - 1);
      }
      return;
    }
    if (selectedMonth === 11) {
      setSelectedMonth(0);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const dayHeaders = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  const firstDayOfMonth = new Date(selectedYear, selectedMonth, 1).getDay();
  const daysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();
  const calendarDays: (number | null)[] = [];
  for (let i = 0; i < firstDayOfMonth; i++) calendarDays.push(null);
  for (let d = 1; d <= daysInMonth; d++) calendarDays.push(d);

  const statusPriority = ['absent', 'on-leave', 'present', 'late', 'half-day', 'weekoff', 'holiday'];
  const dayStatus = (day: number): AttendanceRecord | null => {
    const date = new Date(selectedYear, selectedMonth, day);
    date.setHours(0, 0, 0, 0);
    const target = date.toISOString().split('T')[0];
    const candidates = records.filter((r) => {
      const rd = new Date(r.date);
      rd.setHours(0, 0, 0, 0);
      return rd.toISOString().split('T')[0] === target;
    });
    if (!candidates.length) {
      // If weekend with no record, mark as weekoff
      if (date.getDay() === 0 || date.getDay() === 6) {
        return {
          _id: '',
          employeeId: '',
          date: date.toISOString(),
          status: 'weekoff',
          source: 'web',
          createdAt: date.toISOString(),
          updatedAt: date.toISOString(),
        } as AttendanceRecord;
      }
      return null;
    }
    return candidates.sort(
      (a, b) => statusPriority.indexOf(a.status) - statusPriority.indexOf(b.status)
    )[0];
  };

  const getStatusColor = (status: AttendanceRecord['status'] | 'weekend' | null) => {
    switch (status) {
      case 'present':
        return 'bg-green-50 border-green-200 text-green-700';
      case 'absent':
        return 'bg-red-50 border-red-200 text-red-700';
      case 'on-leave':
        return 'bg-yellow-50 border-yellow-200 text-yellow-700';
      case 'late':
      case 'half-day':
        return 'bg-orange-50 border-orange-200 text-orange-700';
      case 'weekoff':
      case 'holiday':
        return 'bg-blue-50 border-blue-200 text-blue-700';
      default:
        return 'bg-gray-50 border-gray-200 text-gray-500';
    }
  };

  const formatStatusLabel = (status: AttendanceRecord['status'] | 'weekoff' | null) => {
    if (!status) return '';
    const map: Record<string, string> = {
      present: 'Present',
      absent: 'Absent',
      'on-leave': 'Leave',
      late: 'Late',
      'half-day': 'Half-day',
      weekoff: 'Weekoff',
      holiday: 'Holiday',
    };
    return map[status] || status;
  };

  if (!resolvedEmployeeId) {
    return (
      <div className="p-6">
        {isSearchingByEmail ? (
          <div className="flex items-center gap-2 text-gray-700">
            <Spinner size="sm" />
            <span>Looking up your employee record...</span>
          </div>
        ) : isSearchError ? (
          <ErrorState message={(searchError as Error)?.message || 'Failed to find your employee record.'} />
        ) : (
          <ErrorState message="Your account is not linked to an employee record." />
        )}
      </div>
    );
  }

  if (recordsLoading || isSearchingByEmail) {
    return (
      <div className="p-6 flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (recordsError) {
    return (
      <div className="p-6">
        <ErrorState
          message="Failed to load attendance data."
          onRetry={() => refetchRecords()}
        />
      </div>
    );
  }

  const summaryData = records.reduce(
    (acc, rec) => {
      const status = rec.status;
      const isWorkingStatus = ['present', 'absent', 'on-leave', 'late', 'half-day'].includes(status);
      if (isWorkingStatus) acc.totalWorkingDays += 1;
      if (status === 'present') acc.daysPresent += 1;
      if (status === 'absent') acc.daysAbsent += 1;
      if (status === 'on-leave') acc.leaveDays += 1;
      if (status === 'late') acc.lateArrivals += 1;
      if ((rec as any).overtimeMinutes) acc.overtimeHours += ((rec as any).overtimeMinutes || 0) / 60;
      return acc;
    },
    {
      totalWorkingDays: 0,
      daysPresent: 0,
      daysAbsent: 0,
      leaveDays: 0,
      lateArrivals: 0,
      overtimeHours: 0,
    }
  );

  const openCorrection = (date: Date) => {
    setSelectedDate(date);
    setCorrectionOpen(true);
  };

  const correctionIndicator = (date: Date) => {
    // simple indicator if any record exists with a note? Lacking data; skip for now.
    return null;
  };

  const dateLabel = (date?: Date | null) =>
    date ? date.toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '';

  return (
    <div className="p-6 space-y-6">
      {/* Header + Actions */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">My Attendance</h1>
          <p className="text-sm text-gray-600">Monthly calendar view of your attendance.</p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => navigateMonth('prev')}
            className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            ‹
          </button>
          <span className="text-lg font-semibold text-gray-900 min-w-[140px] text-center">
            {monthNames[selectedMonth]} {selectedYear}
          </span>
          <button
            onClick={() => navigateMonth('next')}
            className="p-2 border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            ›
          </button>
          <button
            onClick={() => navigateMonth('today')}
            className="px-3 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
          >
            Today
          </button>
          <button
            onClick={() => {
              setSelectedDate(new Date());
              setCorrectionOpen(true);
            }}
            className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700"
          >
            Request attendance correction
          </button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
        <InfoCard title="Working Days" className="p-4">
          <div className="text-xl font-semibold text-gray-900">{summaryData.totalWorkingDays}</div>
        </InfoCard>
        <InfoCard title="Present" className="p-4">
          <div className="text-xl font-semibold text-green-700">{summaryData.daysPresent}</div>
        </InfoCard>
        <InfoCard title="Absent" className="p-4">
          <div className="text-xl font-semibold text-red-700">{summaryData.daysAbsent}</div>
        </InfoCard>
        <InfoCard title="Leave Days" className="p-4">
          <div className="text-xl font-semibold text-yellow-700">{summaryData.leaveDays}</div>
        </InfoCard>
        <InfoCard title="Late Arrivals" className="p-4">
          <div className="text-xl font-semibold text-orange-700">{summaryData.lateArrivals}</div>
        </InfoCard>
        <InfoCard title="Overtime Hours" className="p-4">
          <div className="text-xl font-semibold text-blue-700">{Math.round(summaryData.overtimeHours ?? 0)}h</div>
        </InfoCard>
      </div>

      {/* Calendar */}
      <InfoCard title="Monthly Calendar">
        <div className="grid grid-cols-7 gap-2 mb-2">
          {dayHeaders.map((d) => (
            <div key={d} className="text-center text-xs font-semibold text-gray-500 py-2">
              {d}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} className="h-14" />;
            const record = dayStatus(day);
            const status = record?.status || null;
            const date = new Date(selectedYear, selectedMonth, day);
            const indicator = correctionIndicator(date);
            return (
              <button
                key={day}
                onClick={() => openCorrection(date)}
                className={clsx(
                  'h-14 border rounded-lg flex flex-col items-center justify-center text-xs transition-colors hover:ring-2 hover:ring-primary-500',
                  getStatusColor(status)
                )}
              >
                <span className="font-semibold">{day}</span>
                {status && <span className="text-[10px] mt-0.5">{formatStatusLabel(status)}</span>}
                {indicator}
              </button>
            );
          })}
        </div>
        {records.length === 0 && (
          <div className="text-sm text-gray-500 mt-4">No attendance records for this month.</div>
        )}
      </InfoCard>

      {/* Correction modal */}
      <Modal isOpen={correctionOpen} onClose={() => setCorrectionOpen(false)} title="Request attendance correction">
        <div className="space-y-4">
          <div className="text-sm text-gray-600">
            Selected date: {dateLabel(selectedDate) || 'Choose a date from the calendar or pick below.'}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Date</label>
            <input
              type="date"
              value={selectedDate ? selectedDate.toISOString().split('T')[0] : ''}
              onChange={(e) => setSelectedDate(e.target.value ? new Date(e.target.value) : null)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Issue type</label>
            <select
              value={issueType}
              onChange={(e) => setIssueType(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              {ISSUE_TYPES.map((t) => (
                <option key={t.value} value={t.value}>
                  {t.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Explanation</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Describe the issue..."
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          {correctionMutation.isError && (
            <div className="text-sm text-red-600">
              {(correctionMutation.error as Error)?.message || 'Failed to submit request.'}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setCorrectionOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => correctionMutation.mutate()}
              disabled={!selectedDate || correctionMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {correctionMutation.isPending ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

