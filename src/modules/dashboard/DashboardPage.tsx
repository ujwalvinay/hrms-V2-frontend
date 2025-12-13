import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../shared/api/client';
import { PageShell } from '../../shared/components/PageShell';
import { Spinner } from '../../shared/components/Spinner';
import { InfoCard } from '../../shared/components/InfoCard';
import { StatusBadge } from '../../shared/components/StatusBadge';
import { Modal } from '../../shared/components/Modal';
import { clsx } from 'clsx';
import type { Notification } from '../../shared/types/notifications';
import type { Announcement } from '../../shared/types/announcements';
import { MODULE_ROUTES } from '../../shared/types/notifications';
import { formatDistanceToNow } from 'date-fns';


export default function DashboardPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeDateFilter, setActiveDateFilter] = useState<'today' | 'week' | 'month' | 'custom'>('today');
  const [activeNotificationTab, setActiveNotificationTab] = useState<'all' | 'approvals' | 'announcements' | 'system'>('all');
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: '',
    message: '',
    audienceType: 'all' as 'all' | 'departments',
    targetDepartments: [] as string[],
  });

  // Get date range for "this period" (current month)
  const now = new Date();
  const firstDayOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();
  const lastDayOfMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).toISOString();

  // Fetch workforce summary
  const {
    data: workforceSummary,
    isLoading: loadingWorkforce,
    isError: errorWorkforce,
  } = useQuery({
    queryKey: ['reports', 'workforce', firstDayOfMonth, lastDayOfMonth],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/reports/workforce/summary?from=${firstDayOfMonth}&to=${lastDayOfMonth}`
        );
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch workforce summary:', error);
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch attendance summary
  const {
    data: attendanceSummary,
    isLoading: loadingAttendance,
    isError: errorAttendance,
  } = useQuery({
    queryKey: ['reports', 'attendance', firstDayOfMonth, lastDayOfMonth],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any>>(
          `/api/v1/reports/attendance/summary?from=${firstDayOfMonth}&to=${lastDayOfMonth}`
        );
        return response.data.data;
      } catch (error) {
        console.error('Failed to fetch attendance summary:', error);
        return null;
      }
    },
    retry: false,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch recruitment summary
  const {
    data: recruitmentSummary,
    isLoading: loadingRecruitment,
    isError: errorRecruitment,
  } = useQuery({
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
    staleTime: 5 * 60 * 1000,
  });

  // Fetch pending leave approvals
  const {
    data: pendingLeaves,
    isLoading: loadingPendingLeaves,
    isError: errorPendingLeaves,
  } = useQuery({
    queryKey: ['leave', 'approvals', 'pending'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/leave/requests?status=pending&limit=10');
        return response.data.data || [];
      } catch {
        return [];
      }
    },
  });

  // Fetch helpdesk tickets at risk
  const {
    data: ticketsAtRisk,
    isLoading: loadingTickets,
    isError: errorTickets,
  } = useQuery({
    queryKey: ['helpdesk', 'tickets', 'sla-risk'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/helpdesk/tickets?status=open&limit=10');
        const tickets = response.data.data || [];
        const now = new Date();
        return tickets.filter((ticket: any) => {
          if (!ticket.slaDueAt) return false;
          const dueDate = new Date(ticket.slaDueAt);
          const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);
          return hoursUntilDue < 24 && hoursUntilDue > 0;
        }).slice(0, 5);
      } catch {
        return [];
      }
    },
  });

  // Fetch real notifications from backend with real-time updates
  const { data: notificationsData } = useQuery<{ data: Notification[] }>({
    queryKey: ['notifications', 'my', 'dashboard'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<Notification[]>>('/api/v1/notifications/my?limit=5&sort=createdAt:desc');
        return { data: response.data.data || [] };
      } catch {
        return { data: [] };
      }
    },
    // Only refetch when:
    // - Tab becomes active (user returns to app)
    // - Component mounts (initial load)
    // No continuous polling to reduce server load
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    staleTime: 60 * 1000, // Consider data fresh for 60 seconds (notifications change less frequently)
  });

  // Fetch announcements with real-time updates
  const { data: announcementsData } = useQuery<{ data: Announcement[] }>({
    queryKey: ['announcements', 'dashboard'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<Announcement[]>>('/api/v1/announcements?limit=5');
        return { data: response.data.data || [] };
      } catch {
        return { data: [] };
      }
    },
    // Only refetch when:
    // - Tab becomes active (user returns to app)
    // - Component mounts (initial load)
    // No continuous polling to reduce server load
    refetchOnWindowFocus: true,
    refetchOnMount: true,
    staleTime: 60 * 1000, // Consider data fresh for 60 seconds (announcements change less frequently)
  });

  // Fetch departments for announcement audience
  const {
    data: departmentsData,
    isLoading: isLoadingDepartments,
    isError: errorDepartments,
  } = useQuery<Array<{ _id: string; name: string; code?: string }>>({
    queryKey: ['departments', 'list'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<Array<{ _id: string; name: string; code?: string }>>>(
          '/api/v1/org/departments?limit=1000'
        );
        const departments = response.data.data || [];
        console.log('Fetched departments:', departments);
        return departments;
      } catch (error) {
        console.error('Failed to fetch departments:', error);
        return [];
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  // Create announcement mutation
  const createAnnouncementMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post<ApiResponse<Announcement>>('/api/v1/announcements', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['announcements'] });
      setIsAnnouncementModalOpen(false);
      setAnnouncementForm({
        title: '',
        message: '',
        audienceType: 'all',
        targetDepartments: [],
      });
      // Show success message (simple alert for now, can be replaced with toast component)
      alert('Announcement posted successfully!');
    },
    onError: (error: any) => {
      console.error('Failed to create announcement:', error);
      alert(error?.message || 'Failed to post announcement. Please try again.');
    },
  });

  // Calculate KPIs
  const kpis = {
    totalEmployees: workforceSummary?.totalHeadcount ?? workforceSummary?.activeEmployees ?? null,
    newHires: workforceSummary?.joiners ?? null,
    attritionRate:
      workforceSummary?.leavers && workforceSummary?.totalHeadcount
        ? Math.round((workforceSummary.leavers / workforceSummary.totalHeadcount) * 100 * 10) / 10
        : null,
    attendanceCompliance:
      attendanceSummary?.absenceRate !== undefined
        ? Math.round((1 - attendanceSummary.absenceRate) * 100 * 10) / 10
        : null,
    openPositions: Array.isArray(recruitmentSummary?.openPositions)
      ? recruitmentSummary.openPositions.length
      : recruitmentSummary?.openPositions ??
        recruitmentSummary?.openPositionsCount ??
        recruitmentSummary?.openRolesCount ??
        null,
    pendingApprovals: pendingLeaves ? pendingLeaves.length : null,
  };

  // Build notifications list from real backend data
  const backendNotifications = notificationsData?.data || [];
  const announcements = announcementsData?.data || [];

  const renderValue = (value: number | null, isLoading: boolean, isError: boolean) => {
    if (isLoading) return <div className="h-7 w-16 bg-gray-100 animate-pulse rounded" />;
    if (isError || value === null || value === undefined) return <span className="text-gray-400">—</span>;
    return value;
  };

  // Transform backend notifications for display
  const transformedNotifications = backendNotifications.map((notif) => ({
    _id: notif._id,
    type: (notif.module || 'system') as 'leave' | 'announcement' | 'recruitment' | 'system' | 'timesheet',
    title: notif.title,
    description: notif.message,
    timestamp: notif.createdAt,
    priority: notif.type === 'error' ? 'urgent' : notif.type === 'warning' ? 'reminder' : 'info' as const,
    category: notif.module || 'System',
    entityId: notif.entityId,
    module: notif.module,
  }));

  // Add announcements to notifications list
  const allNotifications = [
    ...transformedNotifications,
    ...announcements.map((ann) => ({
      _id: ann._id,
      type: 'announcement' as const,
      title: ann.title,
      description: ann.message.length > 100 ? `${ann.message.substring(0, 100)}...` : ann.message,
      timestamp: ann.createdAt,
      priority: 'info' as const,
      category: 'Announcement',
      entityId: ann._id,
      module: 'announcements',
    })),
  ];

  const filteredNotifications = allNotifications
    .filter((notif) => {
    if (activeNotificationTab === 'all') return true;
    if (activeNotificationTab === 'approvals') return notif.type === 'leave' || notif.type === 'timesheet';
    if (activeNotificationTab === 'announcements') return notif.type === 'announcement';
    if (activeNotificationTab === 'system') return notif.type === 'system' || notif.type === 'recruitment';
    return true;
    })
    .slice(0, 5);

  const formatTimeAgo = (timestamp: string) => {
    return formatDistanceToNow(new Date(timestamp), { addSuffix: true });
  };

  const handleNotificationClick = (notif: any) => {
    if (notif.module && notif.entityId) {
      const routeFn = MODULE_ROUTES[notif.module];
      if (routeFn) {
        navigate(routeFn(notif.entityId));
      } else if (notif.module === 'announcements') {
        // Navigate to announcements page (placeholder for now)
        navigate('/admin/announcements');
      }
    } else if (notif.type === 'leave') {
      navigate('/admin/leave/approvals');
    } else if (notif.type === 'recruitment') {
      navigate('/admin/recruitment/jobs');
    } else if (notif.type === 'timesheet') {
      navigate('/admin/helpdesk');
    }
  };

  const getNotificationIcon = (type: string) => {
    switch (type) {
      case 'leave':
        return '📋';
      case 'announcement':
        return '📢';
      case 'recruitment':
        return '📄';
      case 'system':
        return '🏢';
      case 'timesheet':
        return '⚠️';
      default:
        return '📌';
    }
  };

  const getPriorityVariant = (priority: string) => {
    if (priority === 'urgent') return 'error' as const;
    if (priority === 'reminder') return 'warning' as const;
    return 'info' as const;
  };

  const quickActions = [
    {
      label: 'Add New Employee',
      description: 'Create profile, assign role & manager',
      icon: '👤',
      path: '/admin/employees',
      primary: true,
    },
    {
      label: 'Approve Leave Request',
      description: 'Review balance and team impact',
      icon: '✅',
      path: '/admin/leave/approvals',
      primary: true,
    },
    {
      label: 'Run Payroll',
      description: 'Preview current cycle & payouts',
      icon: '💌',
      path: '/admin/payroll',
      primary: false,
    },
    {
      label: 'Post Announcement',
      description: 'Share updates with all employees',
      icon: '📢',
      path: '#',
      primary: false,
      onClick: () => setIsAnnouncementModalOpen(true),
    },
    {
      label: 'Schedule Interview',
      description: 'Book with hiring panel and candidate',
      icon: '📅',
      path: '/admin/recruitment/jobs',
      primary: false,
    },
    {
      label: 'View Team Overview',
      description: 'Check utilization & availability',
      icon: '📊',
      path: '/admin/employees',
      primary: false,
    },
  ];

  return (
    <PageShell title="Dashboard">
      <div className="p-6 w-full max-w-full">
        {/* Date Filters */}
        <div className="mb-6 flex items-center gap-2">
          {[
            { id: 'today', label: 'Today' },
            { id: 'week', label: 'This Week' },
            { id: 'month', label: 'This Month' },
            { id: 'custom', label: 'Custom' },
          ].map((filter) => (
            <button
              key={filter.id}
              onClick={() => setActiveDateFilter(filter.id as any)}
              className={clsx(
                'px-4 py-2 rounded-full text-sm font-medium transition-colors',
                activeDateFilter === filter.id
                  ? 'bg-primary-600 text-white'
                  : 'bg-white border border-gray-300 text-gray-700 hover:bg-gray-50'
              )}
            >
              {filter.label}
            </button>
          ))}
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-6">
          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">👥</span>
                  <span className="text-sm text-gray-600">Total Employees</span>
                </div>
                <p className="text-3xl font-bold text-gray-900 mb-1">
                  {renderValue(kpis.totalEmployees, loadingWorkforce, errorWorkforce)}
                </p>
                <p className="text-xs text-gray-500">vs last month</p>
              </div>
            </div>
          </InfoCard>

          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">➕</span>
                  <span className="text-sm text-gray-600">New Hires (this period)</span>
                </div>
                <p className="text-3xl font-bold text-green-600 mb-1">
                  {renderValue(kpis.newHires, loadingWorkforce, errorWorkforce)}
                </p>
                <p className="text-xs text-gray-500">vs prev. period</p>
              </div>
            </div>
          </InfoCard>

          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">📈</span>
                  <span className="text-sm text-gray-600">Attrition Rate</span>
                </div>
                <p className="text-3xl font-bold text-red-600 mb-1">
                  {renderValue(kpis.attritionRate, loadingWorkforce, errorWorkforce)}
                  {kpis.attritionRate !== null && !loadingWorkforce && !errorWorkforce ? '%' : ''}
                </p>
                <p className="text-xs text-gray-500">vs last quarter</p>
              </div>
            </div>
          </InfoCard>

          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">⏰</span>
                  <span className="text-sm text-gray-600">Attendance Compliance</span>
                </div>
                <p className="text-3xl font-bold text-blue-600 mb-1">
                  {renderValue(kpis.attendanceCompliance, loadingAttendance, errorAttendance)}
                  {kpis.attendanceCompliance !== null && !loadingAttendance && !errorAttendance ? '%' : ''}
                </p>
                <p className="text-xs text-gray-500">on-time check-ins</p>
              </div>
            </div>
          </InfoCard>

          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">🏢</span>
                  <span className="text-sm text-gray-600">Open Positions</span>
                </div>
                <p className="text-3xl font-bold text-orange-600 mb-1">
                  {renderValue(kpis.openPositions, loadingRecruitment, errorRecruitment)}
                </p>
                <p className="text-xs text-gray-500">3 in engineering</p>
              </div>
            </div>
          </InfoCard>

          <InfoCard title="" className="bg-white">
            <div className="flex items-start justify-between">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-2">
                  <span className="text-2xl">📋</span>
                  <span className="text-sm text-gray-600">Pending Approvals</span>
                </div>
                <p className="text-3xl font-bold text-yellow-600 mb-1">
                  {renderValue(kpis.pendingApprovals, loadingPendingLeaves, errorPendingLeaves)}
                </p>
                <p className="text-xs text-gray-500">across leave & expense</p>
              </div>
            </div>
          </InfoCard>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Notifications & Alerts */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">Notifications & Alerts</h2>
                <p className="text-sm text-gray-600">Latest activity across HR workflows</p>
              </div>

              {/* Tabs */}
              <div className="flex gap-2 mb-4 border-b border-gray-200">
                {[
                  { id: 'all', label: 'All' },
                  { id: 'approvals', label: 'Approvals' },
                  { id: 'announcements', label: 'Announcements' },
                  { id: 'system', label: 'System' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    onClick={() => setActiveNotificationTab(tab.id as any)}
                    className={clsx(
                      'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                      activeNotificationTab === tab.id
                        ? 'border-primary-600 text-primary-600'
                        : 'border-transparent text-gray-600 hover:text-gray-900'
                    )}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {/* Notifications List */}
              <div className="space-y-3">
                {filteredNotifications.length > 0 ? (
                  filteredNotifications.map((notif) => (
                    <div
                      key={notif._id}
                      className="flex items-start gap-3 p-3 border border-gray-200 rounded-lg hover:bg-gray-50 transition-colors cursor-pointer"
                      onClick={() => handleNotificationClick(notif)}
                    >
                      <span className="text-2xl">{getNotificationIcon(notif.type)}</span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-start justify-between gap-2 mb-1">
                          <h3 className="text-sm font-medium text-gray-900">{notif.title}</h3>
                          <StatusBadge
                            status={notif.priority.charAt(0).toUpperCase() + notif.priority.slice(1)}
                            variant={getPriorityVariant(notif.priority)}
                          />
                        </div>
                        <p className="text-sm text-gray-600 mb-2">{notif.description}</p>
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-gray-500">{formatTimeAgo(notif.timestamp)}</span>
                          <span className="text-xs text-gray-500">
                            {notif.category}
                            {(notif as any).count && ` • ${(notif as any).count} items`}
                          </span>
                        </div>
                      </div>
                    </div>
                  ))
                ) : (
                  <p className="text-sm text-gray-500 text-center py-8">No notifications</p>
                )}
                <div className="pt-4 text-right">
                  <button
                    onClick={() => navigate('/admin/notifications')}
                    className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                  >
                    View all →
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="lg:col-span-1">
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <div className="mb-4">
                <h2 className="text-lg font-semibold text-gray-900 mb-1">Quick Actions</h2>
                <p className="text-sm text-gray-600">Jump into frequent HR workflows</p>
              </div>

              <div className="grid grid-cols-1 gap-3">
                {quickActions.map((action, index) => (
                  <button
                    key={`${action.path}-${index}`}
                    onClick={() => {
                      if ((action as any).onClick) {
                        (action as any).onClick();
                      } else {
                        navigate(action.path);
                      }
                    }}
                    className={clsx(
                      'flex flex-col items-start p-4 rounded-lg border transition-colors text-left',
                      action.primary
                        ? 'bg-primary-600 text-white border-primary-600 hover:bg-primary-700'
                        : 'bg-white border-gray-300 text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    <div className="flex items-center gap-2 mb-2">
                      <span className="text-xl">{action.icon}</span>
                      <span className="text-sm font-medium">{action.label}</span>
                    </div>
                    <p
                      className={clsx(
                        'text-xs',
                        action.primary ? 'text-primary-100' : 'text-gray-500'
                      )}
                    >
                      {action.description}
                    </p>
                  </button>
                ))}
              </div>

              <div className="mt-6 pt-6 border-t border-gray-200">
                <button
                  onClick={() => navigate('/admin/employees')}
                  className="text-sm text-primary-600 hover:text-primary-700 font-medium"
                >
                  Need something else? Open HR workspace →
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Post Announcement Modal */}
      <Modal
        isOpen={isAnnouncementModalOpen}
        onClose={() => setIsAnnouncementModalOpen(false)}
        title="Post Announcement"
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Title *</label>
            <input
              type="text"
              value={announcementForm.title}
              onChange={(e) => setAnnouncementForm({ ...announcementForm, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Enter announcement title"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Message *</label>
            <textarea
              value={announcementForm.message}
              onChange={(e) => setAnnouncementForm({ ...announcementForm, message: e.target.value })}
              rows={5}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Enter announcement message"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Audience</label>
            <select
              value={announcementForm.audienceType}
              onChange={(e) =>
                setAnnouncementForm({
                  ...announcementForm,
                  audienceType: e.target.value as 'all' | 'departments',
                  targetDepartments: e.target.value === 'all' ? [] : announcementForm.targetDepartments,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="all">All Employees</option>
              <option value="departments">Specific Departments</option>
            </select>
          </div>

          {announcementForm.audienceType === 'departments' && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Select Department *</label>
              <select
                value={announcementForm.targetDepartments[0] || ''}
                onChange={(e) => {
                  const selectedDeptId = e.target.value;
                  if (selectedDeptId) {
                    setAnnouncementForm({
                      ...announcementForm,
                      targetDepartments: [selectedDeptId],
                    });
                  } else {
                    setAnnouncementForm({
                      ...announcementForm,
                      targetDepartments: [],
                    });
                  }
                }}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                required={announcementForm.audienceType === 'departments'}
              >
                <option value="">Select a department</option>
                {isLoadingDepartments ? (
                  <option value="" disabled>Loading departments...</option>
                ) : departmentsData && departmentsData.length > 0 ? (
                  departmentsData.map((dept) => (
                    <option key={dept._id} value={dept._id}>
                      {dept.name} {dept.code ? `(${dept.code})` : ''}
                    </option>
                  ))
                ) : (
                  <option value="" disabled>No departments available</option>
                )}
              </select>
              {!isLoadingDepartments && departmentsData && departmentsData.length === 0 && (
                <p className="mt-1 text-xs text-gray-500">No departments found. Please contact your administrator.</p>
              )}
              {departmentsData && departmentsData.length === 0 && (
                <p className="mt-1 text-xs text-gray-500">No departments available</p>
              )}
              {announcementForm.audienceType === 'departments' && announcementForm.targetDepartments.length === 0 && (
                <p className="mt-1 text-xs text-red-600">Please select a department</p>
              )}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-4">
            <button
              onClick={() => setIsAnnouncementModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (announcementForm.title && announcementForm.message) {
                  createAnnouncementMutation.mutate({
                    title: announcementForm.title,
                    message: announcementForm.message,
                    audienceType: announcementForm.audienceType,
                    targetDepartments:
                      announcementForm.audienceType === 'departments' && announcementForm.targetDepartments.length > 0
                        ? announcementForm.targetDepartments
                        : undefined,
                  });
                }
              }}
              disabled={
                !announcementForm.title ||
                !announcementForm.message ||
                createAnnouncementMutation.isPending ||
                (announcementForm.audienceType === 'departments' && (!announcementForm.targetDepartments || announcementForm.targetDepartments.length === 0))
              }
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createAnnouncementMutation.isPending ? 'Posting...' : 'Post Announcement'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}
