import { useMemo, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import clsx from 'clsx';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import type { AttendanceRecord } from '../../../shared/types/attendance';
import { fetchAttendanceRecords } from '../../attendance/api';

type Props = {
  employeeId: string;
};

export function ProfileAttendanceTab({ employeeId }: Props) {
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState(today.getMonth());
  const [selectedYear, setSelectedYear] = useState(today.getFullYear());

  const monthStart = useMemo(() => new Date(selectedYear, selectedMonth, 1), [selectedMonth, selectedYear]);
  const monthEnd = useMemo(() => new Date(selectedYear, selectedMonth + 1, 0), [selectedMonth, selectedYear]);

  const {
    data: records = [],
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<AttendanceRecord[]>({
    queryKey: ['attendance', 'profile', employeeId, selectedYear, selectedMonth],
    enabled: !!employeeId,
    queryFn: () => fetchAttendanceRecords(employeeId, monthStart.toISOString().split('T')[0], monthEnd.toISOString().split('T')[0]),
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
    return candidates.sort((a, b) => statusPriority.indexOf(a.status) - statusPriority.indexOf(b.status))[0];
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

  const summary = records.reduce(
    (acc, rec) => {
      const st = rec.status;
      if (['present', 'absent', 'on-leave', 'late', 'half-day'].includes(st)) acc.totalWorkingDays += 1;
      if (st === 'present') acc.daysPresent += 1;
      if (st === 'absent') acc.daysAbsent += 1;
      if (st === 'on-leave') acc.leaveDays += 1;
      if (st === 'late') acc.lateArrivals += 1;
      return acc;
    },
    { totalWorkingDays: 0, daysPresent: 0, daysAbsent: 0, leaveDays: 0, lateArrivals: 0 }
  );

  if (isLoading) {
    return (
      <div className="p-4 flex justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (isError) {
    return (
      <ErrorState message={(error as Error)?.message || 'Failed to load attendance'} onRetry={() => refetch()} />
    );
  }

  const monthNames = ['January','February','March','April','May','June','July','August','September','October','November','December'];
  const dayHeaders = ['Sun','Mon','Tue','Wed','Thu','Fri','Sat'];

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-3">
        <InfoCard title="Working Days" className="p-4"><div className="text-lg font-semibold">{summary.totalWorkingDays}</div></InfoCard>
        <InfoCard title="Present" className="p-4"><div className="text-lg font-semibold text-green-700">{summary.daysPresent}</div></InfoCard>
        <InfoCard title="Absent" className="p-4"><div className="text-lg font-semibold text-red-700">{summary.daysAbsent}</div></InfoCard>
        <InfoCard title="Leave" className="p-4"><div className="text-lg font-semibold text-yellow-700">{summary.leaveDays}</div></InfoCard>
        <InfoCard title="Late arrivals" className="p-4"><div className="text-lg font-semibold text-orange-700">{summary.lateArrivals}</div></InfoCard>
      </div>

      <div className="bg-white rounded-lg border border-gray-200 shadow-sm p-4 space-y-3">
        <div className="flex items-center gap-2 justify-between flex-wrap">
          <div className="flex items-center gap-2">
            <button onClick={() => navigateMonth('prev')} className="px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50">‹</button>
            <span className="text-sm font-semibold">{monthNames[selectedMonth]} {selectedYear}</span>
            <button onClick={() => navigateMonth('next')} className="px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50">›</button>
            <button onClick={() => navigateMonth('today')} className="px-3 py-1.5 border border-gray-300 rounded hover:bg-gray-50 text-sm">Today</button>
          </div>
          <a href="/employee/attendance" className="text-sm text-primary-600 hover:text-primary-700">Go to My Attendance</a>
        </div>
        <div className="grid grid-cols-7 gap-2 mb-2">
          {dayHeaders.map((d) => (
            <div key={d} className="text-center text-xs font-semibold text-gray-500 py-1">{d}</div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-2">
          {calendarDays.map((day, idx) => {
            if (day === null) return <div key={`empty-${idx}`} className="h-12" />;
            const record = dayStatus(day);
            const status = record?.status || null;
            return (
              <div
                key={day}
                className={clsx(
                  'h-12 border rounded-lg flex flex-col items-center justify-center text-xs',
                  getStatusColor(status)
                )}
              >
                <span className="font-semibold">{day}</span>
                {status && <span className="text-[10px] mt-0.5">{formatStatusLabel(status)}</span>}
              </div>
            );
          })}
        </div>
        {records.length === 0 && (
          <div className="text-sm text-gray-500 mt-2">No attendance records for this month.</div>
        )}
      </div>
    </div>
  );
}


