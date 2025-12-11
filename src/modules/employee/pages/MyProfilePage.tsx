import { useMemo, useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../../../shared/hooks/useAuth';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { Tabs } from '../../../shared/components/Tabs';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { Employee } from '../../../shared/types/employee';
import { fetchEmployeeById, fetchFirstEmployeeByEmail } from '../../employees/api';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { ProfileAttendanceTab } from '../profile/ProfileAttendanceTab';
import { ProfileLeaveTab } from '../profile/ProfileLeaveTab';
import { ProfilePayrollTab } from '../profile/ProfilePayrollTab';
import { ProfileAssetsTab } from '../profile/ProfileAssetsTab';
import { ProfilePerformanceTab } from '../profile/ProfilePerformanceTab';

export default function MyProfilePage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [activeTab, setActiveTab] = useState(() => {
    // Check URL for tab parameter
    const tabFromUrl = searchParams.get('tab');
    return tabFromUrl || 'overview';
  });
  const employeeId = currentUser?.employeeId || null;
  const userEmail = currentUser?.email || '';

  // Update active tab when URL parameter changes
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab');
    if (tabFromUrl && tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
    }
  }, [searchParams, activeTab]);

  // Fallback lookup by email if employeeId is not present on the auth payload
  const {
    data: employeeByEmail,
    isLoading: isSearchingByEmail,
    isError: isSearchError,
    error: searchError,
  } = useQuery<Employee | null>({
    queryKey: ['employee', 'self', 'by-email', userEmail],
    queryFn: async () => fetchFirstEmployeeByEmail(userEmail),
    enabled: !employeeId && !!userEmail,
    staleTime: 5 * 60 * 1000,
  });

  const resolvedEmployeeId = employeeId || employeeByEmail?._id || null;

  const {
    data: employee,
    isLoading,
    isError,
    error,
  } = useQuery<Employee>({
    queryKey: ['employee', 'self', resolvedEmployeeId],
    queryFn: async () => fetchEmployeeById(resolvedEmployeeId!),
    enabled: !!resolvedEmployeeId,
  });

  const initials = useMemo(() => {
    if (!employee) return 'EMP';
    return `${employee.firstName?.[0] || ''}${employee.lastName?.[0] || ''}`.toUpperCase();
  }, [employee]);

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('photo', file);
      const response = await apiClient.post<ApiResponse<{ profilePhotoUrl: string }>>('/api/v1/auth/profile/photo', formData, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return response.data.data;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['employee', 'self', resolvedEmployeeId] });
      await queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      await queryClient.invalidateQueries({ queryKey: ['employee', 'self', resolvedEmployeeId] });
    },
  });

  const normalizeUrl = (url?: string | null) => {
    if (!url) return undefined;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    const cleaned = url.startsWith('/') ? url : `/${url}`;
    return `${apiBaseUrl}${cleaned}`;
  };

  const OverviewCards = ({ employeeId }: { employeeId: string }) => {
    const now = new Date();
    const from = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
    const to = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

    const { data: attendance, isLoading: loadingAttendance, isError: errorAttendance } = useQuery({
      queryKey: ['attendance', 'summary', employeeId, from, to],
      queryFn: async () => {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/attendance/summary?employeeId=${employeeId}&from=${from}&to=${to}`
        );
        return response.data.data;
      },
    });

    const { data: leaveBalances, isLoading: loadingLeave, isError: errorLeave } = useQuery({
      queryKey: ['leave', 'my', 'balances'],
      queryFn: async () => {
        const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/leave/my/balances');
        return response.data.data || [];
      },
    });

    const { data: holidays, isLoading: loadingHolidays, isError: errorHolidays } = useQuery({
      queryKey: ['holidays', 'upcoming'],
      queryFn: async () => {
        const today = new Date().toISOString();
        const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/holidays?from=${today}`);
        return (response.data.data || []).slice(0, 3);
      },
    });

    const cards = [
      {
        title: 'Attendance (month)',
        value: loadingAttendance ? '...' : errorAttendance ? '—' : attendance?.presentDays ?? 0,
        subtitle: loadingAttendance ? 'Loading...' : errorAttendance ? 'Failed to load' : 'Present days',
      },
      {
        title: 'Leave balance',
        value: loadingLeave ? '...' : errorLeave ? '—' : leaveBalances?.reduce((sum: number, b: any) => sum + (b.currentBalance || 0), 0) ?? 0,
        subtitle: loadingLeave ? 'Loading...' : errorLeave ? 'Failed to load' : 'Total available days',
      },
      {
        title: 'Upcoming holidays',
        value: loadingHolidays ? '...' : errorHolidays ? '—' : holidays?.length ?? 0,
        subtitle: loadingHolidays ? 'Loading...' : errorHolidays ? 'Failed to load' : 'Next 3',
      },
    ];

    return (
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {cards.map((card, idx) => (
          <div key={idx} className="bg-white border border-gray-200 rounded-lg p-4 shadow-sm">
            <div className="text-sm text-gray-600">{card.title}</div>
            <div className="text-2xl font-bold text-gray-900 mt-2">{card.value}</div>
            <div className="text-xs text-gray-500 mt-1">{card.subtitle}</div>
          </div>
        ))}
      </div>
    );
  };

  const tabs = [
    { id: 'overview', label: 'Overview' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'leave', label: 'Leave' },
    { id: 'payroll', label: 'Payroll' },
    { id: 'assets', label: 'Assets' },
    { id: 'performance', label: 'Performance' },
  ];

  if (!resolvedEmployeeId) {
    return (
      <div className="p-6">
        <InfoCard title="My Profile">
          {isSearchingByEmail ? (
            <div className="flex items-center gap-2 text-gray-700">
              <Spinner size="sm" />
              <span>Looking up your employee record...</span>
            </div>
          ) : isSearchError ? (
            <ErrorState message={(searchError as Error)?.message || 'Failed to find your employee record.'} onRetry={() => window.location.reload()} />
          ) : (
            <p className="text-gray-700">Your account is not linked to an employee record.</p>
          )}
        </InfoCard>
      </div>
    );
  }

  if (isLoading || isSearchingByEmail) {
    return (
      <div className="p-6 flex justify-center items-center min-h-screen">
        <Spinner size="lg" />
      </div>
    );
  }

  if (isError || !employee) {
    return (
      <div className="p-6">
        <ErrorState message={(error as Error)?.message || 'Unable to load your profile.'} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  const getDepartmentName = () => (typeof employee.department === 'object' ? employee.department?.name : 'N/A');
  const getDesignationName = () => (typeof employee.designation === 'object' ? employee.designation?.name : 'N/A');
  const getManagerName = () => {
    if (!employee.manager) return 'N/A';
    if (typeof employee.manager === 'object') {
      return `${employee.manager.firstName} ${employee.manager.lastName}`;
    }
    return 'N/A';
  };
  const getLocation = () => {
    if (!employee.address) return 'N/A';
    const parts = [];
    if (employee.address.city) parts.push(employee.address.city);
    if (employee.address.state) parts.push(employee.address.state);
    if (employee.address.country) parts.push(employee.address.country);
    return parts.length ? parts.join(', ') : 'N/A';
  };
  const formatDate = (dateString: string) =>
    new Date(dateString).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' });

  return (
    <div className="p-6 w-full max-w-full space-y-6">
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div className="flex items-center gap-4">
                <div className="relative h-16 w-16">
                  {employee.profilePhotoUrl ? (
                    <img
                      src={normalizeUrl(employee.profilePhotoUrl)}
                      alt={`${employee.firstName} ${employee.lastName}`}
                      className="h-16 w-16 rounded-full object-cover"
                    />
                  ) : (
            <div className="h-16 w-16 rounded-full bg-primary-600 flex items-center justify-center text-white text-2xl font-bold">
              {initials}
                    </div>
                  )}
                  <label className="absolute bottom-0 right-0 bg-white border border-gray-300 rounded-full p-1 shadow cursor-pointer text-xs">
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) uploadMutation.mutate(file);
                      }}
                    />
                    📷
                  </label>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">
                {employee.firstName} {employee.lastName}
              </h1>
              <p className="text-sm text-gray-600 mt-1">
                {getDesignationName()} · {getDepartmentName()} · Employee ID: {employee.employeeCode}
              </p>
              <p className="text-xs text-gray-500 mt-1">
                {getLocation()} · {employee.employmentType || 'Full-time'} · Joined {formatDate(employee.joinDate)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={employee.status} variant={employee.status === 'active' ? 'active' : 'inactive'} />
          </div>
        </div>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={setActiveTab} />
      </div>

      {activeTab === 'overview' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="text-center mb-6">
                <div className="mx-auto mb-4 flex items-center justify-center">
                  {employee.profilePhotoUrl ? (
                    <img
                      src={normalizeUrl(employee.profilePhotoUrl)}
                      alt={`${employee.firstName} ${employee.lastName}`}
                      className="h-20 w-20 rounded-full object-cover"
                    />
                  ) : (
                    <div className="h-20 w-20 rounded-full bg-primary-600 flex items-center justify-center text-white font-bold text-2xl">
                      {initials}
                    </div>
                  )}
                </div>
                <h2 className="text-lg font-semibold text-gray-900">
                  {employee.firstName} {employee.lastName}
                </h2>
                <p className="text-sm text-gray-600 mt-1">
                  {getDesignationName()} · {employee.employmentType || 'Full-time'}
                </p>
                <p className="text-xs text-gray-500 mt-2">Joined {formatDate(employee.joinDate)}</p>
              </div>
              <div className="space-y-4 border-t border-gray-200 pt-4">
                <KeyValueList
                  items={[
                    { label: 'Manager', value: getManagerName() },
                    { label: 'Location', value: getLocation() },
                    { label: 'Work email', value: employee.email },
                    { label: 'Phone', value: employee.phone || 'N/A' },
                  ]}
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-4">
            <OverviewCards employeeId={resolvedEmployeeId} />
            <InfoCard title="Personal Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <KeyValueList
                  items={[
                    { label: 'Full name', value: `${employee.firstName} ${employee.lastName}` },
                    { label: 'Employee ID', value: employee.employeeCode },
                    { label: 'Email', value: employee.email },
                    { label: 'Phone', value: employee.phone || 'N/A' },
                    { label: 'Date of birth', value: employee.dateOfBirth ? formatDate(employee.dateOfBirth) : 'N/A' },
                    { label: 'Address', value: getLocation() },
                  ]}
                />
              </div>
            </InfoCard>

            <InfoCard title="Work Information">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <KeyValueList
                  items={[
                    { label: 'Department', value: getDepartmentName() },
                    { label: 'Designation', value: getDesignationName() },
                    { label: 'Employment Type', value: employee.employmentType || 'N/A' },
                    { label: 'Status', value: <StatusBadge status={employee.status} variant={employee.status === 'active' ? 'active' : 'inactive'} /> },
                    { label: 'Manager', value: getManagerName() },
                    { label: 'Work Location', value: getLocation() },
                  ]}
                />
              </div>
            </InfoCard>
          </div>
        </div>
      )}

      {activeTab !== 'overview' && (
        <InfoCard title="Coming soon">
          <p className="text-gray-600">
            This section will show your {activeTab} information in a future update.
          </p>
        </InfoCard>
      )}

      {activeTab === 'attendance' && (
        <ProfileAttendanceTab employeeId={resolvedEmployeeId} />
      )}

      {activeTab === 'leave' && (
        <ProfileLeaveTab employeeId={resolvedEmployeeId} />
      )}

      {activeTab === 'payroll' && (
        <ProfilePayrollTab employeeId={resolvedEmployeeId} />
      )}

      {activeTab === 'assets' && (
        <ProfileAssetsTab 
          employeeId={resolvedEmployeeId} 
          requestId={searchParams.get('requestId') || undefined}
        />
      )}

      {activeTab === 'performance' && (
        <ProfilePerformanceTab employeeId={resolvedEmployeeId} />
      )}
    </div>
  );
}

