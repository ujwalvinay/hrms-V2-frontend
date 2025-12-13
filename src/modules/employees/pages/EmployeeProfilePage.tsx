import { useState, useEffect } from 'react';
import { useParams, useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Tabs } from '../../../shared/components/Tabs';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { clsx } from 'clsx';
import type { Employee } from '../../../shared/types/employee';
import type { AttendanceRecord, AttendanceSummary } from '../../../shared/types/attendance';
import { Modal } from '../../../shared/components/Modal';
import { EmployeeAvatar } from '../../../shared/components/EmployeeAvatar';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { fetchEmployeeById, updateEmployeeById, fetchEmployeeTimeline, resetUserPassword } from '../api';
import { fetchEmployeeDeductions, createEmployeeDeductionApi } from '../../payroll/api';
import { useLeaveBalances } from '../../../shared/hooks/useLeaveBalances';
import { LeaveBalanceCard } from '../../../shared/components/LeaveBalanceCard';

export function EmployeeProfilePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const tabFromUrl = searchParams.get('tab') || 'details';
  const [activeTab, setActiveTab] = useState(tabFromUrl);
  const [loadedTabs, setLoadedTabs] = useState<Set<string>>(new Set([tabFromUrl]));
  const [onboardingModalOpen, setOnboardingModalOpen] = useState(false);
  const [onboardingForm, setOnboardingForm] = useState({
    templateId: '',
    startDate: new Date().toISOString().split('T')[0],
    notes: '',
  });
  const [createdInstanceId, setCreatedInstanceId] = useState<string | null>(null);
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editForm, setEditForm] = useState<Partial<Employee>>({});
  const [isTimelineOpen, setIsTimelineOpen] = useState(false);
  const [timeline, setTimeline] = useState<any[]>([]);
  const [timelineLoading, setTimelineLoading] = useState(false);
  const [moreActionsLoading, setMoreActionsLoading] = useState(false);

  // Fetch employee details
  const {
    data: employee,
    isLoading: isLoadingEmployee,
    isError: isErrorEmployee,
    error: employeeError,
  } = useQuery<Employee>({
    queryKey: ['employee', id],
    queryFn: async () => fetchEmployeeById(id!),
    enabled: !!id,
  });

  const { data: onboardingTemplates = [] } = useQuery({
    queryKey: ['onboarding', 'templates', 'active'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/onboarding/templates?isActive=true');
      return response.data.data || [];
    },
    enabled: onboardingModalOpen,
  });

  const { data: employeeOnboarding = [] } = useQuery({
    queryKey: ['onboarding', 'instances', 'employee', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/onboarding/instances?employeeId=${id}&limit=1`);
      return response.data.data || [];
    },
    enabled: !!id,
  });

  // Handle tab from URL query parameter
  useEffect(() => {
    const tabFromUrl = searchParams.get('tab') || 'details';
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl);
      if (!loadedTabs.has(tabFromUrl)) {
        setLoadedTabs((prev) => new Set([...prev, tabFromUrl]));
      }
    }
  }, [searchParams]);

  // Lazy-load data when tab is first opened
  const handleTabChange = (tabId: string) => {
    setActiveTab(tabId);
    if (!loadedTabs.has(tabId)) {
      setLoadedTabs((prev) => new Set([...prev, tabId]));
    }
    // Update URL without navigation
    const newSearchParams = new URLSearchParams(searchParams);
    newSearchParams.set('tab', tabId);
    setSearchParams(newSearchParams, { replace: true });
  };

  const openEdit = () => {
    if (!employee) return;
    setEditForm({
      firstName: employee.firstName,
      lastName: employee.lastName,
      phone: employee.phone,
      status: employee.status,
      employmentType: employee.employmentType,
    });
    setIsEditOpen(true);
  };

  const handleSaveEdit = async () => {
    try {
      await updateEmployeeById(id!, editForm);
      queryClient.invalidateQueries({ queryKey: ['employee', id] });
      setIsEditOpen(false);
      window.alert('Employee updated successfully');
    } catch (err: any) {
      window.alert(err?.message || 'Failed to update employee');
    }
  };

  const handleResetPassword = async () => {
    if (!employee) return;
    if (!employee.userId || typeof employee.userId !== 'object' || !(employee.userId as any)._id) {
      window.alert('No linked user account to reset.');
      return;
    }
    if (!confirm('Reset password for this user?')) return;
    try {
      const res = await resetUserPassword((employee.userId as any)._id as string);
      window.alert(`Password reset. Temporary password: ${res.tempPassword}`);
    } catch (err: any) {
      window.alert(err?.message || 'Failed to reset password');
    }
  };

  const handleOpenTimeline = async () => {
    setTimelineLoading(true);
    setIsTimelineOpen(true);
    try {
      const data = await fetchEmployeeTimeline(id!);
      setTimeline(data);
    } catch (err: any) {
      window.alert(err?.message || 'Failed to load timeline');
    } finally {
      setTimelineLoading(false);
    }
  };

  const canResetPassword = hasAnyRole(['SUPER_ADMIN']);

  // Tab-specific data queries (only enabled when tab is loaded)
  const shouldLoadAttendance = loadedTabs.has('attendance');
  const shouldLoadLeave = loadedTabs.has('leave');
  const shouldLoadPayroll = loadedTabs.has('payroll');
  const shouldLoadAssets = loadedTabs.has('assets');
  const shouldLoadPerformance = loadedTabs.has('performance');

  // Leave balances
  const {
    data: leaveBalances = [],
    isLoading: leaveBalancesLoading,
    isError: leaveBalancesError,
    error: leaveBalancesErr,
    refetch: refetchLeaveBalances,
  } = useLeaveBalances({ employeeId: id, isSelf: false });

  const { data: leaveRequests } = useQuery({
    queryKey: ['employee-leave-requests', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/leave/requests?employeeId=${id}&limit=20`);
      return response.data.data || [];
    },
    enabled: shouldLoadLeave && !!id,
  });

  // Payroll info
  const { data: payrollData } = useQuery({
    queryKey: ['employee-payroll', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any>>(`/api/v1/payroll/employee/${id}`);
      return response.data.data;
    },
    enabled: shouldLoadPayroll && !!id,
  });

  const { data: payslipsData } = useQuery({
    queryKey: ['employee-payslips', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/payroll/employee/${id}/payslips`);
      return response.data.data || [];
    },
    enabled: shouldLoadPayroll && !!id,
  });

  // Assets
  const { data: assetsData } = useQuery({
    queryKey: ['employee-assets', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any>>(`/api/v1/assets/items?employeeId=${id}`);
      return response.data.data;
    },
    enabled: shouldLoadAssets && !!id,
  });

  // Performance data
  const { data: performanceData } = useQuery({
    queryKey: ['employee-performance', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any>>(`/api/v1/pms/employee/${id}/reviews`);
      return response.data.data;
    },
    enabled: shouldLoadPerformance && !!id,
  });

  const { data: goalsData } = useQuery({
    queryKey: ['employee-goals', id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/pms/goals?employeeId=${id}`);
      return response.data.data || [];
    },
    enabled: shouldLoadPerformance && !!id,
  });

  const startOnboardingMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        employeeId: id,
        templateId: onboardingForm.templateId,
        startDate: onboardingForm.startDate ? new Date(onboardingForm.startDate).toISOString() : new Date().toISOString(),
        notes: onboardingForm.notes || undefined,
      };
      const response = await apiClient.post<ApiResponse<any>>('/api/v1/onboarding/instances', payload);
      return response.data.data;
    },
    onSuccess: (instance) => {
      setOnboardingModalOpen(false);
      setCreatedInstanceId(instance?._id || null);
      window.alert('Onboarding started for employee');
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'instances', 'employee', id] });
    },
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
          message={employeeError?.message || 'Failed to load employee profile'}
          onRetry={() => window.location.reload()}
        />
      </div>
    );
  }

  const canManageOnboarding =
    hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('onboarding', 'manage');
  const activeOnboardingInstance = (employeeOnboarding || []).find(
    (inst: any) => inst.status === 'pending' || inst.status === 'in-progress'
  );
  const showStartOnboarding =
    canManageOnboarding &&
    !activeOnboardingInstance &&
    employee.status !== 'active' &&
    employee.status !== 'terminated' &&
    employee.status !== 'resigned';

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

  const getLocation = () => {
    if (!employee.address) return 'N/A';
    const parts = [];
    if (employee.address.city) parts.push(employee.address.city);
    if (employee.address.state) parts.push(employee.address.state);
    if (employee.address.country) parts.push(employee.address.country);
    return parts.length > 0 ? parts.join(', ') : 'N/A';
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const tabs = [
    { id: 'details', label: 'Details' },
    { id: 'attendance', label: 'Attendance' },
    { id: 'leave', label: 'Leave' },
    { id: 'payroll', label: 'Payroll' },
    { id: 'assets', label: 'Assets' },
    { id: 'performance', label: 'Performance' },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => navigate('/admin/employees')}
          className="text-sm text-gray-600 hover:text-gray-900 mb-4 flex items-center gap-2"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Back to Employees
        </button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">
              {employee.firstName} {employee.lastName}
            </h1>
            <p className="text-sm text-gray-600 mt-1">
              {getDesignationName()} · {getDepartmentName()} · {getLocation()} · Employee ID: {employee.employeeCode}
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={openEdit}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Edit profile
            </button>
            {can('employee', 'read') && (
              <button
                onClick={handleOpenTimeline}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Timeline
              </button>
            )}
            {(can('employee', 'update') || hasAnyRole(['SUPER_ADMIN'])) && (
              <button
                onClick={() => {
                  setMoreActionsLoading(true);
                  updateEmployeeById(id!, { status: employee.status === 'inactive' ? 'active' : 'inactive' })
                    .then(() => {
                      queryClient.invalidateQueries({ queryKey: ['employee', id] });
                      window.alert(`Employee ${employee.status === 'inactive' ? 'activated' : 'deactivated'}`);
                    })
                    .catch((err: any) => window.alert(err?.message || 'Action failed'))
                    .finally(() => setMoreActionsLoading(false));
                }}
                disabled={moreActionsLoading}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
              >
                {moreActionsLoading ? 'Working...' : employee.status === 'inactive' ? 'Activate' : 'Deactivate'}
              </button>
            )}
            {showStartOnboarding && (
              <button
                onClick={() => {
                  setCreatedInstanceId(null);
                  setOnboardingModalOpen(true);
                }}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
              >
                Start onboarding
              </button>
            )}
            {!showStartOnboarding && employee.status === 'active' && (
              <span className="px-3 py-1 text-sm bg-green-100 text-green-700 rounded-lg">Onboarded</span>
            )}
          </div>
        </div>
        {activeOnboardingInstance && (
          <div className="mt-2 text-sm text-green-700">
            Active onboarding in progress.
          </div>
        )}
        {createdInstanceId && (
          <div className="mt-2 text-sm">
            <button
              onClick={() => navigate(`/admin/onboarding/instances/${createdInstanceId}`)}
              className="text-primary-600 hover:text-primary-700 font-medium"
            >
              View onboarding
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={handleTabChange} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left Sidebar - Summary Card */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 sticky top-6">
            <div className="text-center mb-6">
              <div className="mx-auto mb-4 flex items-center justify-center">
                <EmployeeAvatar
                  name={`${employee.firstName} ${employee.lastName}`}
                  profilePhotoUrl={employee.profilePhotoUrl || undefined}
                  size="lg"
                />
              </div>
              <h2 className="text-xl font-semibold text-gray-900">
                {employee.firstName} {employee.lastName}
              </h2>
              <p className="text-sm text-gray-600 mt-1">
                {getDesignationName()} · {employee.employmentType || 'Full-time'}
              </p>
              <div className="mt-3">
                <StatusBadge
                  status={employee.status === 'active' ? 'Active' : employee.status}
                  variant={employee.status === 'active' ? 'active' : 'inactive'}
                />
              </div>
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

        {/* Right Content - Tab Content */}
        <div className="lg:col-span-2 space-y-6">
          {activeTab === 'details' && (
            <DetailsTab employee={employee} getDepartmentName={getDepartmentName} getDesignationName={getDesignationName} getManagerName={getManagerName} getLocation={getLocation} formatDate={formatDate} />
          )}
          {activeTab === 'attendance' && id && (
            <AttendanceTab employeeId={id} />
          )}
          {activeTab === 'leave' && (
            <LeaveTab
              balances={leaveBalances}
              requests={leaveRequests}
              isLoading={leaveBalancesLoading}
              error={leaveBalancesErr}
              onRetry={refetchLeaveBalances}
            />
          )}
          {activeTab === 'payroll' && (
            <PayrollTab employeeId={id!} payroll={payrollData} payslips={payslipsData} />
          )}
          {activeTab === 'assets' && (
            <AssetsTab data={assetsData} />
          )}
          {activeTab === 'performance' && (
            <PerformanceTab goals={goalsData} reviews={performanceData} />
          )}
        </div>
      </div>

      <Modal
        isOpen={onboardingModalOpen}
        onClose={() => setOnboardingModalOpen(false)}
        title="Start onboarding"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Template</label>
            <select
              value={onboardingForm.templateId}
              onChange={(e) => setOnboardingForm({ ...onboardingForm, templateId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select template</option>
              {onboardingTemplates.map((tpl: any) => (
                <option key={tpl._id} value={tpl._id}>
                  {tpl.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Start date</label>
            <input
              type="date"
              value={onboardingForm.startDate}
              onChange={(e) => setOnboardingForm({ ...onboardingForm, startDate: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={onboardingForm.notes}
              onChange={(e) => setOnboardingForm({ ...onboardingForm, notes: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Optional notes"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setOnboardingModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => startOnboardingMutation.mutate()}
              disabled={!onboardingForm.templateId || startOnboardingMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Start onboarding
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isEditOpen} onClose={() => setIsEditOpen(false)} title="Edit profile">
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <label className="text-sm text-gray-700">
              First name
              <input
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={editForm.firstName || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, firstName: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700">
              Last name
              <input
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={editForm.lastName || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, lastName: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700">
              Phone
              <input
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={editForm.phone || ''}
                onChange={(e) => setEditForm((f) => ({ ...f, phone: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700">
              Status
              <select
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={editForm.status || employee.status}
                onChange={(e) => setEditForm((f) => ({ ...f, status: e.target.value as any }))}
              >
                <option value="active">Active</option>
                <option value="inactive">Inactive</option>
                <option value="on-leave">On leave</option>
                <option value="terminated">Terminated</option>
                <option value="resigned">Resigned</option>
              </select>
            </label>
          </div>

          {canResetPassword && (
            <div className="border border-amber-200 bg-amber-50 text-amber-800 px-3 py-2 rounded">
              <div className="text-sm font-semibold mb-2">Reset password (SUPER_ADMIN)</div>
              <button
                onClick={handleResetPassword}
                className="px-3 py-2 bg-amber-600 text-white rounded hover:bg-amber-700 text-sm font-medium"
              >
                Reset password
              </button>
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              onClick={() => setIsEditOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveEdit}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
            >
              Save
            </button>
          </div>
        </div>
      </Modal>

      <Modal isOpen={isTimelineOpen} onClose={() => setIsTimelineOpen(false)} title="Timeline">
        <div className="space-y-3 max-h-[60vh] overflow-y-auto">
          {timelineLoading ? (
            <div className="p-4 text-sm text-gray-600">Loading...</div>
          ) : timeline.length === 0 ? (
            <div className="p-4 text-sm text-gray-600">No events found.</div>
          ) : (
            timeline.map((evt, idx) => (
              <div key={idx} className="p-3 border border-gray-200 rounded-lg">
                <div className="text-sm font-semibold text-gray-900">{evt.type}</div>
                <div className="text-xs text-gray-600">{new Date(evt.date).toLocaleString()}</div>
                {evt.details && <div className="text-sm text-gray-700 mt-1">{evt.details}</div>}
                {evt.actor && <div className="text-xs text-gray-500 mt-1">By {evt.actor}</div>}
              </div>
            ))
          )}
        </div>
      </Modal>
    </div>
  );
}

// Tab Components
function DetailsTab({
  employee,
  getDepartmentName,
  getDesignationName,
  getManagerName,
  getLocation,
  formatDate,
}: {
  employee: Employee;
  getDepartmentName: () => string;
  getDesignationName: () => string;
  getManagerName: () => string;
  getLocation: () => string;
  formatDate: (date: string) => string;
}) {
  return (
    <>
      <InfoCard title="About - Personal & work details">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div>
            <KeyValueList
              items={[
                { label: 'Full name', value: `${employee.firstName} ${employee.lastName}` },
                { label: 'Employee ID', value: employee.employeeCode },
                { label: 'Email', value: employee.email },
                { label: 'Phone', value: employee.phone || 'N/A' },
                { label: 'Date of birth', value: employee.dateOfBirth ? formatDate(employee.dateOfBirth) : 'N/A' },
              ]}
            />
          </div>
          <div>
            <KeyValueList
              items={[
                { label: 'Department', value: getDepartmentName() },
                { label: 'Job Title', value: getDesignationName() },
                { label: 'Employment Type', value: employee.employmentType || 'N/A' },
                { label: 'Status', value: <StatusBadge status={employee.status} variant={employee.status === 'active' ? 'active' : 'inactive'} /> },
                { label: 'Manager', value: getManagerName() },
                { label: 'Join Date', value: formatDate(employee.joinDate) },
              ]}
            />
          </div>
        </div>
      </InfoCard>

      {employee.address && (
        <InfoCard title="Address">
          <KeyValueList
            items={[
              { label: 'Street', value: employee.address?.street || 'N/A' },
              { label: 'City', value: employee.address?.city || 'N/A' },
              { label: 'State', value: employee.address?.state || 'N/A' },
              { label: 'Country', value: employee.address?.country || 'N/A' },
              { label: 'Zip Code', value: employee.address?.zipCode || 'N/A' },
            ]}
          />
        </InfoCard>
      )}
    </>
  );
}

function AttendanceTab({ employeeId }: { employeeId: string }) {
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth());
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());

  const monthStart = new Date(selectedYear, selectedMonth, 1);
  const monthEnd = new Date(selectedYear, selectedMonth + 1, 0);
  const monthStartStr = monthStart.toISOString().split('T')[0];
  const monthEndStr = monthEnd.toISOString().split('T')[0];

  const { data: attendanceSummary, isLoading: loadingSummary } = useQuery<AttendanceSummary>({
    queryKey: ['attendance-summary', employeeId, monthStartStr, monthEndStr],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AttendanceSummary>>(
        `/api/v1/reports/attendance/summary?employeeId=${employeeId}&from=${monthStart.toISOString()}&to=${monthEnd.toISOString()}`
      );
      return response.data.data;
    },
    enabled: !!employeeId,
    staleTime: 60000,
  });

  const { data: attendanceRecordsData, isLoading: loadingRecords } = useQuery<{ data: AttendanceRecord[] }>({
    queryKey: ['attendance-records', employeeId, monthStartStr, monthEndStr],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AttendanceRecord[]> & { pagination?: any }>(
        `/api/v1/attendance/records?employeeId=${employeeId}&startDate=${monthStartStr}&endDate=${monthEndStr}&limit=200`
      );
      const responseData = response.data as unknown as {
        success: boolean;
        data: AttendanceRecord[];
        pagination?: any;
      };
      return { data: responseData?.data || [] };
    },
    enabled: !!employeeId,
    staleTime: 60000,
  });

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

  const getDayStatus = (day: number): AttendanceRecord['status'] | 'weekend' | null => {
    const date = new Date(selectedYear, selectedMonth, day);
    date.setHours(0, 0, 0, 0);
    if (date.getDay() === 0 || date.getDay() === 6) return 'weekend';

    const dateStr = date.toISOString().split('T')[0];
    const record = attendanceRecordsData?.data?.find((r) => {
      const recordDate = new Date(r.date);
      recordDate.setHours(0, 0, 0, 0);
      return recordDate.toISOString().split('T')[0] === dateStr;
    });
    return record ? record.status : null;
  };

  const getStatusColor = (status: AttendanceRecord['status'] | 'weekend' | null) => {
    switch (status) {
      case 'present':
        return 'bg-green-100 text-green-800';
      case 'absent':
        return 'bg-red-100 text-red-800';
      case 'on-leave':
        return 'bg-yellow-100 text-yellow-800';
      case 'overtime':
      case 'late':
        return 'bg-orange-100 text-orange-800';
      case 'weekend':
        return 'bg-gray-100 text-gray-600';
      default:
        return 'bg-gray-50 text-gray-400';
    }
  };

  const formatStatusLabel = (status: AttendanceRecord['status'] | 'weekend' | null) => {
    if (!status) return '';
    const labels: Record<string, string> = {
      present: 'Present',
      absent: 'Absent',
      'on-leave': 'Leave',
      overtime: 'OT',
      late: 'Late',
      weekend: 'Weekend',
    };
    return labels[status] || status;
  };

  const isLoading = loadingSummary || loadingRecords;

  return (
    <div className="space-y-4">
      <InfoCard title="Attendance Summary">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : attendanceSummary ? (
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
            <SummaryPill label="Total working days" value={attendanceSummary.totalWorkingDays ?? 0} />
            <SummaryPill label="Days present" value={attendanceSummary.daysPresent ?? 0} />
            <SummaryPill label="Days absent" value={attendanceSummary.daysAbsent ?? 0} />
            <SummaryPill label="Leave days" value={attendanceSummary.leaveDays ?? 0} />
            <SummaryPill label="Late arrivals" value={attendanceSummary.lateArrivals ?? 0} />
            <SummaryPill label="Overtime hours" value={attendanceSummary.overtimeHours ?? 0} />
          </div>
        ) : (
          <div className="text-gray-500">No attendance data available</div>
        )}
      </InfoCard>

      <InfoCard title="Monthly Attendance">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <button
              onClick={() => navigateMonth('prev')}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
            >
              Previous
            </button>
            <button
              onClick={() => navigateMonth('today')}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
            >
              This Month
            </button>
            <button
              onClick={() => navigateMonth('next')}
              className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm hover:bg-gray-50"
            >
              Next
            </button>
          </div>
          <div className="text-sm text-gray-600">
            {monthStart.toLocaleString('default', { month: 'long' })} {selectedYear}
          </div>
        </div>

        {isLoading ? (
          <div className="p-6 flex justify-center">
            <Spinner size="md" />
          </div>
        ) : (
          <div className="grid grid-cols-7 gap-2">
            {Array.from({ length: monthEnd.getDate() }, (_, idx) => idx + 1).map((day) => {
              const status = getDayStatus(day);
              return (
                <div
                  key={day}
                  className={`p-3 rounded-lg border text-center text-xs ${getStatusColor(status)}`}
                >
                  <div className="font-semibold">{day}</div>
                  <div className="mt-1">{formatStatusLabel(status)}</div>
                </div>
              );
            })}
          </div>
        )}
      </InfoCard>
    </div>
  );
}

function SummaryPill({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="p-4 rounded-lg bg-gray-50 border border-gray-200">
      <div className="text-xs text-gray-500 mb-1">{label}</div>
      <div className="text-lg font-semibold text-gray-900">{value}</div>
    </div>
  );
}

function LeaveTab({
  balances,
  requests,
  isLoading,
  error,
  onRetry,
}: {
  balances?: any;
  requests?: any[];
  isLoading?: boolean;
  error?: any;
  onRetry?: () => void;
}) {
  return (
    <div className="space-y-4">
      <InfoCard title="Leave Balances">
        {isLoading ? (
          <div className="p-4 flex justify-center">
            <Spinner size="md" />
          </div>
        ) : error ? (
          <ErrorState message={(error as Error)?.message || 'Failed to load leave balances'} onRetry={onRetry} />
        ) : balances && balances.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {balances.map((bal: any) => (
              <LeaveBalanceCard key={bal._id || bal.leaveTypeId?._id || bal.leaveTypeId || bal.name} balance={bal} />
            ))}
          </div>
        ) : (
          <div className="text-gray-500">No leave balance data</div>
        )}
      </InfoCard>

      <InfoCard title="Recent Leave Requests">
        {requests && requests.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Dates</th>
                  <th className="px-4 py-2 text-left text-gray-600">Type</th>
                  <th className="px-4 py-2 text-left text-gray-600">Days</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                  <th className="px-4 py-2 text-left text-gray-600">Approver</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {requests.map((req) => (
                  <tr key={req._id}>
                    <td className="px-4 py-2 text-gray-800">
                      {req.startDate} - {req.endDate}
                    </td>
                    <td className="px-4 py-2 text-gray-800">{req.type?.name || req.type || 'N/A'}</td>
                    <td className="px-4 py-2 text-gray-800">{req.totalDays || req.days || '—'}</td>
                    <td className="px-4 py-2">
                      <StatusBadge status={req.status || 'Pending'} variant="info" />
                    </td>
                    <td className="px-4 py-2 text-gray-800">{req.approver?.name || req.approver || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-gray-500">No recent leave requests</div>
        )}
      </InfoCard>
    </div>
  );
}

function PayrollTab({ employeeId, payroll, payslips }: { employeeId: string; payroll?: any; payslips?: any[] }) {
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const canManagePayroll = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'ACCOUNTANT']) || can('payroll', 'manage');
  const [deductionForm, setDeductionForm] = useState({
    componentId: '',
    amount: '',
    startMonth: '',
    endMonth: '',
    isRecurring: true,
    reason: '',
  });

  const { data: deductionComponents = [] } = useQuery({
    queryKey: ['payroll', 'components', 'deduction', 'allowance-tab'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/payroll/components?type=deduction&category=deduction&limit=200');
      return response.data.data || [];
    },
    enabled: canManagePayroll,
  });

  const { data: employeeDeductions } = useQuery({
    queryKey: ['payroll', 'deductions', employeeId],
    queryFn: async () => fetchEmployeeDeductions(employeeId, { limit: 50 }),
    enabled: canManagePayroll,
  });

  const addDeductionMutation = useMutation({
    mutationFn: () =>
      createEmployeeDeductionApi(employeeId, {
        componentId: deductionForm.componentId,
        amount: Number(deductionForm.amount),
        startMonth: deductionForm.startMonth,
        endMonth: deductionForm.endMonth || undefined,
        isRecurring: deductionForm.isRecurring,
        reason: deductionForm.reason,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'deductions', employeeId] });
      setDeductionForm({ componentId: '', amount: '', startMonth: '', endMonth: '', isRecurring: true, reason: '' });
    },
  });

  return (
    <div className="space-y-4">
      <InfoCard title="Salary Summary">
        {payroll ? (
          <div className="grid grid-cols-2 gap-4">
            <SummaryPill label="Base Salary" value={payroll.baseSalary ?? payroll.salary ?? '—'} />
            <SummaryPill label="Pay Frequency" value={payroll.frequency || payroll.payFrequency || '—'} />
          </div>
        ) : (
          <div className="text-gray-500">No salary data available</div>
        )}
      </InfoCard>

      <InfoCard title="Recent Payslips">
        {payslips && payslips.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Period</th>
                  <th className="px-4 py-2 text-left text-gray-600">Gross</th>
                  <th className="px-4 py-2 text-left text-gray-600">Net</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {payslips.map((p) => (
                  <tr key={p._id}>
                    <td className="px-4 py-2 text-gray-800">{p.period || p.payPeriod || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{p.gross || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{p.net || '—'}</td>
                    <td className="px-4 py-2">
                      <StatusBadge status={p.status || 'Draft'} variant="info" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-gray-500">No payslips available</div>
        )}
      </InfoCard>

      {canManagePayroll && (
        <InfoCard title="Employee Deductions">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="text-sm text-gray-700">
              Deduction
              <select
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={deductionForm.componentId}
                onChange={(e) => setDeductionForm((f) => ({ ...f, componentId: e.target.value }))}
              >
                <option value="">Select</option>
                {deductionComponents.map((c: any) => (
                  <option key={c._id} value={c._id}>
                    {c.name} ({c.code})
                  </option>
                ))}
              </select>
            </label>
            <label className="text-sm text-gray-700">
              Amount
              <input
                type="number"
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={deductionForm.amount}
                onChange={(e) => setDeductionForm((f) => ({ ...f, amount: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700">
              Start Month
              <input
                type="month"
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={deductionForm.startMonth}
                onChange={(e) => setDeductionForm((f) => ({ ...f, startMonth: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700">
              End Month (optional)
              <input
                type="month"
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={deductionForm.endMonth}
                onChange={(e) => setDeductionForm((f) => ({ ...f, endMonth: e.target.value }))}
              />
            </label>
            <label className="text-sm text-gray-700 flex items-center gap-2">
              <input
                type="checkbox"
                checked={deductionForm.isRecurring}
                onChange={(e) => setDeductionForm((f) => ({ ...f, isRecurring: e.target.checked }))}
              />
              <span>Recurring</span>
            </label>
            <label className="text-sm text-gray-700 md:col-span-3">
              Reason
              <input
                className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                value={deductionForm.reason}
                onChange={(e) => setDeductionForm((f) => ({ ...f, reason: e.target.value }))}
              />
            </label>
          </div>
          <div className="mt-3 flex justify-end">
            <button
              onClick={() => addDeductionMutation.mutate()}
              disabled={
                !deductionForm.componentId || !deductionForm.amount || !deductionForm.startMonth || addDeductionMutation.isPending
              }
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50"
            >
              {addDeductionMutation.isPending ? 'Saving...' : 'Add Deduction'}
            </button>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-3 py-2 text-left text-gray-600">Component</th>
                  <th className="px-3 py-2 text-left text-gray-600">Amount</th>
                  <th className="px-3 py-2 text-left text-gray-600">Start</th>
                  <th className="px-3 py-2 text-left text-gray-600">End</th>
                  <th className="px-3 py-2 text-left text-gray-600">Recurring</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {employeeDeductions?.data?.length ? (
                  employeeDeductions.data.map((d: any) => (
                    <tr key={d._id}>
                      <td className="px-3 py-2 text-gray-900">
                        {typeof d.componentId === 'object' ? d.componentId.name : d.componentId}
                      </td>
                      <td className="px-3 py-2 text-gray-900">{d.amount}</td>
                      <td className="px-3 py-2 text-gray-900">{d.startMonth}</td>
                      <td className="px-3 py-2 text-gray-900">{d.endMonth || '—'}</td>
                      <td className="px-3 py-2 text-gray-900">{d.isRecurring ? 'Yes' : 'No'}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td className="px-3 py-4 text-gray-500" colSpan={5}>
                      No deductions assigned.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </InfoCard>
      )}
    </div>
  );
}

function AssetsTab({ data }: { data: any }) {
  return (
    <InfoCard title="Assigned Assets">
      {data && data.length > 0 ? (
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 border-b">
              <tr>
                <th className="px-4 py-2 text-left text-gray-600">Asset</th>
                <th className="px-4 py-2 text-left text-gray-600">Category</th>
                <th className="px-4 py-2 text-left text-gray-600">Status</th>
                <th className="px-4 py-2 text-left text-gray-600">Assigned On</th>
                <th className="px-4 py-2 text-left text-gray-600">Condition</th>
              </tr>
            </thead>
            <tbody className="divide-y">
              {data.map((asset: any) => (
                <tr key={asset._id}>
                  <td className="px-4 py-2 text-gray-800">{asset.name || asset.model || '—'}</td>
                  <td className="px-4 py-2 text-gray-800">{asset.category?.name || asset.category || '—'}</td>
                  <td className="px-4 py-2 text-gray-800">{asset.status || '—'}</td>
                  <td className="px-4 py-2 text-gray-800">{asset.assignedOn || asset.assignedDate || '—'}</td>
                  <td className="px-4 py-2 text-gray-800">{asset.condition || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <div className="text-gray-500">No assets assigned</div>
      )}
    </InfoCard>
  );
}

function PerformanceTab({ goals, reviews }: { goals?: any[]; reviews?: any[] }) {
  return (
    <div className="space-y-4">
      <InfoCard title="Goals">
        {goals && goals.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Title</th>
                  <th className="px-4 py-2 text-left text-gray-600">Cycle</th>
                  <th className="px-4 py-2 text-left text-gray-600">Progress</th>
                  <th className="px-4 py-2 text-left text-gray-600">Due</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {goals.map((goal) => (
                  <tr key={goal._id}>
                    <td className="px-4 py-2 text-gray-800">{goal.title || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{goal.cycle || goal.cycleName || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{goal.progress ?? '—'}%</td>
                    <td className="px-4 py-2 text-gray-800">{goal.dueDate || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{goal.status || '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-gray-500">No goals found</div>
        )}
      </InfoCard>

      <InfoCard title="Performance Reviews">
        {reviews && reviews.length > 0 ? (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Cycle</th>
                  <th className="px-4 py-2 text-left text-gray-600">Manager</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                  <th className="px-4 py-2 text-left text-gray-600">Rating</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {reviews.map((rev: any) => (
                  <tr key={rev._id}>
                    <td className="px-4 py-2 text-gray-800">{rev.cycle || rev.cycleName || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{rev.manager?.name || rev.manager || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{rev.status || '—'}</td>
                    <td className="px-4 py-2 text-gray-800">{rev.rating ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-gray-500">No reviews found</div>
        )}
      </InfoCard>
    </div>
  );
}

