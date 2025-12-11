import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Tabs } from '../../../shared/components/Tabs';
import { Modal } from '../../../shared/components/Modal';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { useDepartments } from '../../../shared/hooks/useDepartments';
import { clsx } from 'clsx';
import type { PerformanceCycle, Review, Goal, PaginatedResponse, ReviewStatus } from '../../../shared/types/pms';
import type { PaginationInfo } from '../../../shared/types/employee';

export default function PerformanceOverviewPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const { data: departments = [] } = useDepartments();
  const [activeView, setActiveView] = useState<'cycles' | 'reviews'>('cycles');
  const [selectedCycleId, setSelectedCycleId] = useState<string | null>(null);
  const [filters, setFilters] = useState({
    cycleStatus: 'all' as 'all' | 'draft' | 'active' | 'closed',
    department: '',
    manager: '',
    reviewStatus: 'all' as 'all' | ReviewStatus,
    goalStatus: 'all' as 'all' | 'on-track' | 'at-risk',
    page: 1,
    limit: 20,
  });
  const [isCycleModalOpen, setIsCycleModalOpen] = useState(false);
  const [isGoalTemplateModalOpen, setIsGoalTemplateModalOpen] = useState(false);
  const [cycleForm, setCycleForm] = useState({
    name: '',
    periodStart: '',
    periodEnd: '',
    applicableDepartments: [] as string[],
    applicableRoles: [] as string[],
    description: '',
  });
  const [goalTemplateForm, setGoalTemplateForm] = useState({
    name: '',
    description: '',
    goals: [{ title: '', weight: 0, description: '' }],
  });

  const canManagePMS = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('pms', 'manage');

  // Fetch cycles
  const { data: cyclesData, isLoading: cyclesLoading } = useQuery<PaginatedResponse<PerformanceCycle>>({
    queryKey: ['pms', 'cycles', { status: filters.cycleStatus === 'all' ? undefined : filters.cycleStatus }],
    queryFn: async (): Promise<PaginatedResponse<PerformanceCycle>> => {
      const params = new URLSearchParams();
      if (filters.cycleStatus !== 'all') params.append('status', filters.cycleStatus);
      params.append('limit', '100'); // Get all cycles

      const response = await apiClient.get<ApiResponse<PerformanceCycle[]> & { pagination: PaginationInfo }>(
        `/api/v1/pms/cycles?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: PerformanceCycle[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || { page: 1, limit: 100, total: 0, totalPages: 0 },
      };
    },
  });

  const cycles = cyclesData?.data || [];
  const activeCycle = useMemo(() => {
    if (selectedCycleId) {
      return cycles.find((c) => c._id === selectedCycleId) || cycles.find((c) => c.status === 'active') || null;
    }
    return cycles.find((c) => c.status === 'active') || cycles[0] || null;
  }, [cycles, selectedCycleId]);

  // Fetch reviews for selected cycle
  const { data: reviewsData, isLoading: reviewsLoading } = useQuery<PaginatedResponse<Review>>({
    queryKey: ['pms', 'reviews', { cycleId: activeCycle?._id, ...filters }],
    queryFn: async (): Promise<PaginatedResponse<Review>> => {
      if (!activeCycle) return { data: [], pagination: { page: 1, limit: 20, total: 0, totalPages: 0 } };

      const params = new URLSearchParams();
      params.append('cycleId', activeCycle._id);
      if (filters.reviewStatus !== 'all') params.append('status', filters.reviewStatus);
      if (filters.department) params.append('department', filters.department);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());

      const response = await apiClient.get<ApiResponse<Review[]> & { pagination: PaginationInfo }>(
        `/api/v1/pms/reviews?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Review[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 },
      };
    },
    enabled: !!activeCycle,
  });

  // Fetch goals for selected cycle
  const { data: goalsData } = useQuery<PaginatedResponse<Goal>>({
    queryKey: ['pms', 'goals', { cycleId: activeCycle?._id }],
    queryFn: async (): Promise<PaginatedResponse<Goal>> => {
      if (!activeCycle) return { data: [], pagination: { page: 1, limit: 100, total: 0, totalPages: 0 } };

      const params = new URLSearchParams();
      params.append('cycleId', activeCycle._id);
      params.append('limit', '100');

      const response = await apiClient.get<ApiResponse<Goal[]> & { pagination: PaginationInfo }>(
        `/api/v1/pms/goals?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Goal[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || { page: 1, limit: 100, total: 0, totalPages: 0 },
      };
    },
    enabled: !!activeCycle,
  });

  const reviews = reviewsData?.data || [];
  const goals = goalsData?.data || [];

  // Create review cycle mutation
  const createCycleMutation = useMutation({
    mutationFn: async (data: typeof cycleForm) => {
      const payload: any = {
        name: data.name,
        periodStart: new Date(data.periodStart).toISOString(),
        periodEnd: new Date(data.periodEnd).toISOString(),
        status: 'draft',
      };

      // Only include applicableDepartments if there are valid selections
      if (data.applicableDepartments && data.applicableDepartments.length > 0) {
        const validDepts = data.applicableDepartments.filter((id) => id && id.trim() !== '');
        if (validDepts.length > 0) {
          payload.applicableDepartments = validDepts;
        }
      }

      // Only include applicableRoles if there are valid selections
      if (data.applicableRoles && data.applicableRoles.length > 0) {
        const validRoles = data.applicableRoles.filter((id) => id && id.trim() !== '');
        if (validRoles.length > 0) {
          payload.applicableRoles = validRoles;
        }
      }

      if (data.description) {
        payload.description = data.description;
      }

      const response = await apiClient.post<ApiResponse<PerformanceCycle>>('/api/v1/pms/cycles', payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pms', 'cycles'] });
      setIsCycleModalOpen(false);
      setCycleForm({
        name: '',
        periodStart: '',
        periodEnd: '',
        applicableDepartments: [],
        applicableRoles: [],
        description: '',
      });
      window.alert('Review cycle created successfully');
    },
    onError: (error: any) => {
      const errorMessage = error?.response?.data?.message || error?.message || 'Failed to create review cycle';
      window.alert(`Error: ${errorMessage}`);
    },
  });

  // Create goal template mutation
  const createGoalTemplateMutation = useMutation({
    mutationFn: async (data: typeof goalTemplateForm) => {
      const response = await apiClient.post<ApiResponse<any>>('/api/v1/pms/goal-templates', {
        name: data.name,
        description: data.description || undefined,
        goals: data.goals.filter((g) => g.title.trim() !== '').map((g) => ({
          title: g.title,
          weight: g.weight,
          description: g.description || undefined,
        })),
      });
      return response.data.data;
    },
    onSuccess: () => {
      setIsGoalTemplateModalOpen(false);
      setGoalTemplateForm({
        name: '',
        description: '',
        goals: [{ title: '', weight: 0, description: '' }],
      });
      window.alert('Goal template created successfully');
    },
  });

  // Launch feedback form mutation
  const launchFeedbackMutation = useMutation({
    mutationFn: async (cycleId: string) => {
      const response = await apiClient.post<ApiResponse<any>>(`/api/v1/pms/cycles/${cycleId}/launch-feedback`);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pms', 'cycles'] });
      queryClient.invalidateQueries({ queryKey: ['pms', 'reviews'] });
      window.alert('Feedback form launched successfully');
    },
  });

  // Calculate KPIs
  const kpis = useMemo(() => {
    const employeesInCycle = new Set(reviews.map((r) => {
      if (typeof r.employeeId === 'object') return r.employeeId._id;
      return r.employeeId;
    })).size;

    const selfSubmitted = reviews.filter((r) => r.status === 'self-submitted' || r.status === 'manager-submitted' || r.status === 'finalized').length;
    const managerSubmitted = reviews.filter((r) => r.status === 'manager-submitted' || r.status === 'finalized').length;
    const reviewCompletion = reviews.length > 0 ? Math.round(((selfSubmitted + managerSubmitted) / (reviews.length * 2)) * 100) : 0;

    const goalsOnTrack = goals.filter((g) => {
      if (g.status === 'completed') return true;
      if (g.status === 'in-progress') {
        const now = new Date();
        const endDate = new Date(g.endDate);
        const startDate = new Date(g.startDate);
        const totalDays = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
        const elapsedDays = (now.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24);
        const expectedProgress = (elapsedDays / totalDays) * 100;
        return g.progress >= expectedProgress * 0.8; // 80% of expected progress
      }
      return false;
    }).length;
    const goalsOnTrackPct = goals.length > 0 ? Math.round((goalsOnTrack / goals.length) * 100) : 0;

    const pendingReviews = reviews.filter((r) => {
      const isPending = r.status === 'not-started' || r.status === 'self-submitted';
      if (isPending) {
        const reviewDate = r.managerSubmittedAt || r.selfSubmittedAt || r.createdAt;
        const reviewDateTime = new Date(reviewDate);
        const weekFromNow = new Date();
        weekFromNow.setDate(weekFromNow.getDate() + 7);
        return reviewDateTime <= weekFromNow;
      }
      return false;
    }).length;

    return {
      employeesInCycle,
      reviewCompletion,
      goalsOnTrackPct,
      pendingReviews,
    };
  }, [reviews, goals]);

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const formatDateRange = (start: string, end: string) => {
    const startDate = new Date(start);
    const endDate = new Date(end);
    return `${startDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short' })} - ${endDate.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' })}`;
  };

  const getEmployeeName = (review: Review) => {
    if (typeof review.employeeId === 'object') {
      return `${review.employeeId.firstName} ${review.employeeId.lastName}`;
    }
    return 'N/A';
  };

  const getDepartmentName = (review: Review) => {
    if (typeof review.employeeId === 'object' && review.employeeId.department) {
      if (typeof review.employeeId.department === 'object') {
        return review.employeeId.department.name;
      }
    }
    return 'N/A';
  };

  const getManagerName = (review: Review) => {
    if (typeof review.reviewerId === 'object') {
      return review.reviewerId.firstName && review.reviewerId.lastName
        ? `${review.reviewerId.firstName} ${review.reviewerId.lastName}`
        : review.reviewerId.email;
    }
    return 'N/A';
  };

  const getStatusBadgeVariant = (status: ReviewStatus | string) => {
    if (status === 'finalized') return 'active' as const;
    if (status === 'manager-submitted') return 'info' as const;
    if (status === 'self-submitted') return 'warning' as const;
    return 'error' as const;
  };

  const getCycleStatusBadgeVariant = (status: string) => {
    if (status === 'active') return 'active' as const;
    if (status === 'closed') return 'info' as const;
    return 'warning' as const;
  };

  const reviewsColumns = [
    {
      header: 'Employee',
      accessor: (review: Review) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{getEmployeeName(review)}</div>
          <div className="text-xs text-gray-500">{getDepartmentName(review)}</div>
        </div>
      ),
    },
    {
      header: 'Manager',
      accessor: (review: Review) => <span className="text-sm text-gray-900">{getManagerName(review)}</span>,
    },
    {
      header: 'Self Review',
      accessor: (review: Review) => (
        <StatusBadge
          status={review.status === 'self-submitted' || review.status === 'manager-submitted' || review.status === 'finalized' ? 'Submitted' : 'Pending'}
          variant={review.status === 'not-started' ? 'error' : 'active'}
        />
      ),
    },
    {
      header: 'Manager Review',
      accessor: (review: Review) => (
        <StatusBadge
          status={review.status === 'manager-submitted' || review.status === 'finalized' ? 'Submitted' : 'Pending'}
          variant={review.status === 'manager-submitted' || review.status === 'finalized' ? 'active' : 'error'}
        />
      ),
    },
    {
      header: 'Overall Rating',
      accessor: (review: Review) => (
        <span className="text-sm font-medium text-gray-900">
          {review.overallRating ? `${review.overallRating}/10` : 'N/A'}
        </span>
      ),
    },
    {
      header: 'Actions',
      accessor: (review: Review) => (
        <button
          onClick={() => navigate(`/admin/performance/reviews/${review._id}`)}
          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          Open review
        </button>
      ),
    },
  ];

  const cyclesColumns = [
    {
      header: 'Cycle Name',
      accessor: (cycle: PerformanceCycle) => <span className="text-sm font-medium text-gray-900">{cycle.name}</span>,
    },
    {
      header: 'Period',
      accessor: (cycle: PerformanceCycle) => <span className="text-sm text-gray-900">{formatDateRange(cycle.periodStart, cycle.periodEnd)}</span>,
    },
    {
      header: 'Scope',
      accessor: (cycle: PerformanceCycle) => (
        <span className="text-sm text-gray-900">
          {cycle.applicableDepartments && Array.isArray(cycle.applicableDepartments) && cycle.applicableDepartments.length > 0
            ? `${cycle.applicableDepartments.length} departments`
            : 'All employees'}
        </span>
      ),
    },
    {
      header: 'Status',
      accessor: (cycle: PerformanceCycle) => (
        <StatusBadge
          status={cycle.status.charAt(0).toUpperCase() + cycle.status.slice(1)}
          variant={getCycleStatusBadgeVariant(cycle.status)}
        />
      ),
    },
    {
      header: 'Progress',
      accessor: (cycle: PerformanceCycle) => {
        const cycleReviews = reviews.filter((r) => {
          const rCycleId = typeof r.cycleId === 'object' ? r.cycleId._id : r.cycleId;
          return rCycleId === cycle._id;
        });
        const completed = cycleReviews.filter((r) => r.status === 'finalized').length;
        const total = cycleReviews.length;
        const progress = total > 0 ? Math.round((completed / total) * 100) : 0;
        return <span className="text-sm font-medium text-gray-900">{progress}% reviews submitted</span>;
      },
    },
    {
      header: 'Actions',
      accessor: (cycle: PerformanceCycle) => (
        <button
          onClick={() => {
            setSelectedCycleId(cycle._id);
            setActiveView('reviews');
          }}
          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          Manage cycle
        </button>
      ),
    },
  ];

  return (
    <PageShell title="Performance management">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Performance management</h1>
              <p className="text-sm text-gray-600">Set goals, run review cycles, and track feedback</p>
            </div>
            <div className="flex items-center gap-3">
              {canManagePMS && (
                <>
                  <button
                    onClick={() => setIsCycleModalOpen(true)}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                New review cycle
              </button>
                  <button
                    onClick={() => setIsGoalTemplateModalOpen(true)}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                  >
                Create goal template
              </button>
                  {activeCycle && (
                    <button
                      onClick={() => {
                        if (confirm(`Launch feedback form for ${activeCycle.name}?`)) {
                          launchFeedbackMutation.mutate(activeCycle._id);
                        }
                      }}
                      disabled={launchFeedbackMutation.isPending || activeCycle.status === 'closed'}
                      className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
                    >
                Launch feedback form
              </button>
                  )}
                </>
              )}
            </div>
          </div>
        </div>

        {/* Filters */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Filters & views</h2>
              <p className="text-sm text-gray-600">Filter by cycle, department, manager, and status</p>
            </div>
            <button
              onClick={() => setFilters({ cycleStatus: 'all', department: '', manager: '', reviewStatus: 'all', goalStatus: 'all', page: 1, limit: 20 })}
              className="text-sm text-gray-600 hover:text-gray-900"
            >
              Reset filters
            </button>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex gap-2">
              {['all', 'active', 'draft', 'closed'].map((status) => (
                <button
                  key={status}
                  onClick={() => setFilters((prev) => ({ ...prev, cycleStatus: status as any, page: 1 }))}
                  className={clsx(
                    'px-3 py-1.5 text-sm rounded-lg transition-colors',
                    filters.cycleStatus === status
                      ? 'bg-primary-600 text-white'
                      : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                  )}
                >
                  {status === 'all' ? 'All' : status.charAt(0).toUpperCase() + status.slice(1)}
                </button>
              ))}
            </div>
            <select
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
              value={selectedCycleId || ''}
              onChange={(e) => {
                setSelectedCycleId(e.target.value || null);
                setFilters((prev) => ({ ...prev, page: 1 }));
              }}
            >
              <option value="">All cycles</option>
              {cycles.map((cycle) => (
                <option key={cycle._id} value={cycle._id}>
                  {cycle.name}
                </option>
              ))}
            </select>
            <select
              className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
              value={filters.reviewStatus}
              onChange={(e) => setFilters((prev) => ({ ...prev, reviewStatus: e.target.value as any, page: 1 }))}
            >
              <option value="all">All review status</option>
              <option value="not-started">Not started</option>
              <option value="self-submitted">Self submitted</option>
              <option value="manager-submitted">Manager submitted</option>
              <option value="finalized">Finalized</option>
            </select>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <InfoCard title="Employees in current cycle">
            <p className="text-2xl font-bold text-gray-900">{kpis.employeesInCycle}</p>
            <p className="text-sm text-gray-600">across {new Set(reviews.map(getDepartmentName)).size} departments</p>
          </InfoCard>
          <InfoCard title="Review completion">
            <p className="text-2xl font-bold text-gray-900">{kpis.reviewCompletion}%</p>
            <p className="text-sm text-gray-600">self + manager submitted</p>
          </InfoCard>
          <InfoCard title="Goals on track">
            <p className="text-2xl font-bold text-green-600">{kpis.goalsOnTrackPct}%</p>
            <p className="text-sm text-gray-600">with green status</p>
          </InfoCard>
          <InfoCard title="Pending manager reviews">
            <p className="text-2xl font-bold text-orange-600">{kpis.pendingReviews}</p>
            <p className="text-sm text-gray-600">due this week</p>
          </InfoCard>
        </div>

        {/* Main Content */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <div className="p-4 border-b border-gray-200">
            <Tabs
              tabs={[
                { id: 'cycles', label: 'Review cycles' },
                { id: 'reviews', label: 'Employee reviews & goals' },
              ]}
              activeTab={activeView}
              onTabChange={(tab) => setActiveView(tab as any)}
            />
          </div>

          {activeView === 'cycles' ? (
            cyclesLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <DataTable
                columns={cyclesColumns}
                data={cycles}
                emptyMessage="No review cycles found"
              />
            )
          ) : reviewsLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner size="lg" />
            </div>
          ) : (
            <>
              {activeCycle && (
                <div className="p-4 border-b border-gray-200 bg-gray-50">
                  <p className="text-sm text-gray-600">
                    Showing employees in <span className="font-medium">{activeCycle.name}</span>
                  </p>
                </div>
              )}
              <DataTable
                columns={reviewsColumns}
                data={reviews}
                onRowClick={(review) => navigate(`/admin/performance/reviews/${review._id}`)}
                emptyMessage={activeCycle ? 'No reviews found for this cycle' : 'Select a cycle to view reviews'}
              />
              {reviewsData?.pagination && reviewsData.pagination.totalPages > 1 && (
                <div className="px-4 py-4 border-t border-gray-200 flex items-center justify-between">
                  <div className="text-sm text-gray-700">
                    Showing {((reviewsData.pagination.page - 1) * reviewsData.pagination.limit) + 1}-
                    {Math.min(reviewsData.pagination.page * reviewsData.pagination.limit, reviewsData.pagination.total)} of{' '}
                    {reviewsData.pagination.total}
                  </div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                      disabled={reviewsData.pagination.page === 1}
                      className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                    >
                      Previous
                    </button>
                    <button
                      onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                      disabled={reviewsData.pagination.page >= reviewsData.pagination.totalPages}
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
      </div>

      {/* Create Review Cycle Modal */}
      <Modal
        isOpen={isCycleModalOpen}
        onClose={() => setIsCycleModalOpen(false)}
        title="Create Review Cycle"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Cycle Name *</label>
            <input
              type="text"
              value={cycleForm.name}
              onChange={(e) => setCycleForm({ ...cycleForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Q1 2025 Review"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Start Date *</label>
              <input
                type="date"
                value={cycleForm.periodStart}
                onChange={(e) => setCycleForm({ ...cycleForm, periodStart: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">End Date *</label>
              <input
                type="date"
                value={cycleForm.periodEnd}
                onChange={(e) => setCycleForm({ ...cycleForm, periodEnd: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Applicable Departments</label>
            <select
              multiple
              value={cycleForm.applicableDepartments}
              onChange={(e) => {
                const selected = Array.from(e.target.selectedOptions, (option) => option.value).filter(
                  (val) => val !== ''
                );
                setCycleForm({ ...cycleForm, applicableDepartments: selected });
              }}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              size={4}
            >
              <option value="">All departments (leave empty)</option>
              {departments.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name}
                </option>
              ))}
            </select>
            <p className="text-xs text-gray-500 mt-1">Hold Ctrl/Cmd to select multiple. Leave empty for all departments.</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={cycleForm.description}
              onChange={(e) => setCycleForm({ ...cycleForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Optional description"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsCycleModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createCycleMutation.mutate(cycleForm)}
              disabled={!cycleForm.name || !cycleForm.periodStart || !cycleForm.periodEnd || createCycleMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Create Cycle
            </button>
          </div>
        </div>
      </Modal>

      {/* Create Goal Template Modal */}
      <Modal
        isOpen={isGoalTemplateModalOpen}
        onClose={() => setIsGoalTemplateModalOpen(false)}
        title="Create Goal Template"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Template Name *</label>
            <input
              type="text"
              value={goalTemplateForm.name}
              onChange={(e) => setGoalTemplateForm({ ...goalTemplateForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Software Engineer Goals"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={goalTemplateForm.description}
              onChange={(e) => setGoalTemplateForm({ ...goalTemplateForm, description: e.target.value })}
              rows={2}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Optional description"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Default Goals</label>
            <div className="space-y-3">
              {goalTemplateForm.goals.map((goal, index) => (
                <div key={index} className="p-3 border border-gray-200 rounded-md">
                  <div className="grid grid-cols-2 gap-2 mb-2">
                    <input
                      type="text"
                      value={goal.title}
                      onChange={(e) => {
                        const newGoals = [...goalTemplateForm.goals];
                        newGoals[index].title = e.target.value;
                        setGoalTemplateForm({ ...goalTemplateForm, goals: newGoals });
                      }}
                      className="px-2 py-1 text-sm border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Goal title"
                    />
                    <input
                      type="number"
                      min="0"
                      max="100"
                      value={goal.weight}
                      onChange={(e) => {
                        const newGoals = [...goalTemplateForm.goals];
                        newGoals[index].weight = parseInt(e.target.value) || 0;
                        setGoalTemplateForm({ ...goalTemplateForm, goals: newGoals });
                      }}
                      className="px-2 py-1 text-sm border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500"
                      placeholder="Weight %"
                    />
                  </div>
                  <textarea
                    value={goal.description}
                    onChange={(e) => {
                      const newGoals = [...goalTemplateForm.goals];
                      newGoals[index].description = e.target.value;
                      setGoalTemplateForm({ ...goalTemplateForm, goals: newGoals });
                    }}
                    rows={2}
                    className="w-full px-2 py-1 text-sm border border-gray-300 rounded focus:ring-primary-500 focus:border-primary-500"
                    placeholder="Goal description"
                  />
                  {goalTemplateForm.goals.length > 1 && (
                    <button
                      onClick={() => {
                        const newGoals = goalTemplateForm.goals.filter((_, i) => i !== index);
                        setGoalTemplateForm({ ...goalTemplateForm, goals: newGoals });
                      }}
                      className="mt-2 text-xs text-red-600 hover:text-red-800"
                    >
                      Remove
                    </button>
                  )}
                </div>
              ))}
              <button
                onClick={() => {
                  setGoalTemplateForm({
                    ...goalTemplateForm,
                    goals: [...goalTemplateForm.goals, { title: '', weight: 0, description: '' }],
                  });
                }}
                className="text-sm text-primary-600 hover:text-primary-800"
              >
                + Add Goal
              </button>
            </div>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsGoalTemplateModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createGoalTemplateMutation.mutate(goalTemplateForm)}
              disabled={!goalTemplateForm.name || createGoalTemplateMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Create Template
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

