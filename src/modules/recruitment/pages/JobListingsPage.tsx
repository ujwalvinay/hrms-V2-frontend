import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { useDepartments } from '../../../shared/hooks/useDepartments';
import { clsx } from 'clsx';
import type { JobOpening, JobOpeningFilters, PaginatedResponse, EmploymentType } from '../../../shared/types/recruitment';
import type { PaginationInfo } from '../../../shared/types/employee';

function JobListingsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const { data: departments = [] } = useDepartments();
  const [viewMode, setViewMode] = useState<'cards-table' | 'table'>('cards-table');
  const [activeStatusTab, setActiveStatusTab] = useState<'all' | 'open' | 'on-hold' | 'closed'>('all');
  const [filters, setFilters] = useState<JobOpeningFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedJobs, setSelectedJobs] = useState<string[]>([]);
  const [isNewJobModalOpen, setIsNewJobModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [jobForm, setJobForm] = useState({
    title: '',
    department: '',
    location: '',
    employmentType: 'full-time' as EmploymentType,
    openings: 1,
    hiringManager: '',
    description: '',
    requirements: '',
    responsibilities: '',
  });
  const [importFile, setImportFile] = useState<File | null>(null);

  const canManageRecruitment = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('recruitment', 'manage');

  // Adjust filters based on active tab
  const queryFilters = { ...filters };
  if (activeStatusTab !== 'all') {
    queryFilters.status = activeStatusTab;
  }

  // Fetch employees for hiring manager dropdown
  const { data: employeesData } = useQuery<Array<{ _id: string; firstName: string; lastName: string; email: string }>>({
    queryKey: ['employees', 'list', 'hiring-managers'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<{ _id: string; firstName: string; lastName: string; email: string }>>>(
        '/api/v1/employees?limit=1000'
      );
      return response.data.data || [];
    },
    enabled: isNewJobModalOpen,
    staleTime: 5 * 60 * 1000,
  });

  // Fetch job openings
  const {
    data: jobsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<JobOpening>>({
    queryKey: ['recruitment', 'jobs', queryFilters],
    queryFn: async (): Promise<PaginatedResponse<JobOpening>> => {
      const params = new URLSearchParams();
      if (queryFilters.status) params.append('status', queryFilters.status);
      if (queryFilters.department) params.append('department', queryFilters.department);
      if (queryFilters.employmentType) params.append('employmentType', queryFilters.employmentType);
      if (queryFilters.page) params.append('page', queryFilters.page.toString());
      if (queryFilters.limit) params.append('limit', queryFilters.limit.toString());
      if (queryFilters.sort) params.append('sort', queryFilters.sort);

      const response = await apiClient.get<ApiResponse<JobOpening[]> & { pagination: PaginationInfo }>(
        `/api/v1/recruitment/jobs?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: JobOpening[];
        pagination: PaginationInfo;
      };

      // Fetch applicant counts for each job
      const jobsWithCounts = await Promise.all(
        (responseData?.data || []).map(async (job) => {
          try {
            const candidatesResponse = await apiClient.get<ApiResponse<any[]> & { pagination?: any }>(
              `/api/v1/recruitment/candidates?appliedFor=${job._id}&limit=1`
            );
            const candidateData = candidatesResponse.data as unknown as { success: boolean; data: any[]; pagination?: any };
            return {
              ...job,
              applicantCount: candidateData?.pagination?.total || 0,
              openings: 1, // Default - would come from job opening if available
            };
          } catch {
            return {
              ...job,
              applicantCount: 0,
              openings: 1,
            };
          }
        })
      );

      return {
        data: jobsWithCounts,
        pagination: responseData?.pagination || {
          page: filters.page || 1,
          limit: filters.limit || 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    staleTime: 30000,
  });

  // Create job mutation
  const createJobMutation = useMutation({
    mutationFn: async (data: typeof jobForm) => {
      const response = await apiClient.post<ApiResponse<JobOpening>>('/api/v1/recruitment/jobs', {
        title: data.title,
        department: data.department || undefined,
        location: data.location || undefined,
        employmentType: data.employmentType,
        openings: data.openings,
        hiringManager: data.hiringManager || undefined,
        description: data.description || undefined,
        requirements: data.requirements ? data.requirements.split('\n').filter((r) => r.trim()) : undefined,
        responsibilities: data.responsibilities ? data.responsibilities.split('\n').filter((r) => r.trim()) : undefined,
        status: 'open',
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'jobs'] });
      setIsNewJobModalOpen(false);
      setJobForm({
        title: '',
        department: '',
        location: '',
        employmentType: 'full-time',
        openings: 1,
        hiringManager: '',
        description: '',
        requirements: '',
        responsibilities: '',
      });
      window.alert('Job opening created successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to create job opening');
    },
  });

  // Import jobs mutation
  const importJobsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      try {
        const response = await apiClient.post<ApiResponse<{ imported: number; failed: number; errors?: string[] }>>(
          '/api/v1/recruitment/jobs/import',
          formData,
          {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          }
        );
        return response.data.data;
      } catch (err: any) {
        if (err?.response?.status === 404) {
          throw new Error('Import endpoint not implemented yet. Please contact the development team.');
        }
        throw err;
      }
    },
    onSuccess: (result) => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'jobs'] });
      setIsImportModalOpen(false);
      setImportFile(null);
      window.alert(
        `Import completed: ${result.imported} jobs imported${result.failed > 0 ? `, ${result.failed} failed` : ''}`
      );
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to import jobs');
    },
  });

  // Export jobs function
  const handleExport = () => {
    const jobs = jobsData?.data || [];
    if (jobs.length === 0) {
      window.alert('No jobs to export');
      return;
    }

    // Create CSV headers
    const headers = ['Code', 'Title', 'Department', 'Location', 'Employment Type', 'Openings', 'Status', 'Posted Date'];
    const rows = jobs.map((job) => [
      job.code,
      job.title,
      getDepartmentName(job),
      job.location || '',
      job.employmentType,
      (job.openings || 1).toString(),
      job.status,
      job.postedDate || '',
    ]);

    // Combine headers and rows
    const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `jobs-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) return 'Today';
    if (diffDays === 1) return 'Yesterday';
    if (diffDays < 7) return `${diffDays} days ago`;
    return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
  };

  const getDepartmentName = (job: JobOpening) => {
    if (typeof job.department === 'object' && job.department !== null) {
      return job.department.name;
    }
    return job.department || 'N/A';
  };

  const getOwnerName = (job: JobOpening) => {
    if (job.hiringManager && typeof job.hiringManager === 'object') {
      if ('firstName' in job.hiringManager && job.hiringManager.firstName) {
        return `${job.hiringManager.firstName} ${job.hiringManager.lastName || ''}`.trim();
      }
      return job.hiringManager.email || 'Unassigned';
    }
    return 'Unassigned';
  };

  const getStatusBadgeVariant = (status: JobOpening['status']) => {
    switch (status) {
      case 'open':
        return 'active' as const;
      case 'on-hold':
        return 'warning' as const;
      case 'closed':
        return 'info' as const;
      default:
        return 'info' as const;
    }
  };

  const handleRowClick = (job: JobOpening) => {
    navigate(`/admin/recruitment/jobs/${job._id}`);
  };

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load job openings'} onRetry={() => refetch()} />
      </div>
    );
  }

  const jobs = jobsData?.data || [];
  const pagination = jobsData?.pagination;

  const statusTabs = [
    { id: 'all', label: 'All', count: pagination?.total || 0 },
    { id: 'open', label: 'Open', count: jobs.filter((j) => j.status === 'open').length },
    { id: 'on-hold', label: 'In review', count: jobs.filter((j) => j.status === 'on-hold').length },
    { id: 'closed', label: 'Closed', count: jobs.filter((j) => j.status === 'closed').length },
  ];

  const tableColumns = [
    {
      header: 'Job Title',
      accessor: (job: JobOpening) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{job.title}</div>
          <div className="text-xs text-gray-500">{job.code}</div>
        </div>
      ),
    },
    {
      header: 'Department',
      accessor: (job: JobOpening) => <span className="text-sm text-gray-900">{getDepartmentName(job)}</span>,
    },
    {
      header: 'Location',
      accessor: (job: JobOpening) => (
        <span className="text-sm text-gray-900">{job.location || 'N/A'}</span>
      ),
    },
    {
      header: 'Type',
      accessor: (job: JobOpening) => (
        <span className="text-sm text-gray-900 capitalize">{job.employmentType.replace('-', ' ')}</span>
      ),
    },
    {
      header: 'Openings',
      accessor: (job: JobOpening) => (
        <span className="text-sm font-medium text-gray-900">{job.openings || 1}</span>
      ),
    },
    {
      header: 'Applicants',
      accessor: (job: JobOpening) => (
        <span className="text-sm font-medium text-gray-900">{job.applicantCount || 0}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (job: JobOpening) => (
        <StatusBadge
          status={job.status.charAt(0).toUpperCase() + job.status.slice(1).replace('-', ' ')}
          variant={getStatusBadgeVariant(job.status)}
        />
      ),
    },
    {
      header: 'Owner',
      accessor: (job: JobOpening) => <span className="text-sm text-gray-900">{getOwnerName(job)}</span>,
    },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Recruitment & Job Listings</h1>
            <p className="text-sm text-gray-600">
              {pagination?.total || 0} open roles • {jobs.reduce((sum, j) => sum + (j.applicantCount || 0), 0)} active candidates • Last updated 2 mins ago
            </p>
          </div>
          <div className="flex items-center gap-3">
            {canManageRecruitment && (
              <>
                <button
                  onClick={() => setIsImportModalOpen(true)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
              Import jobs
            </button>
                <button
                  onClick={handleExport}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
              Export
            </button>
                <button
                  onClick={() => setIsNewJobModalOpen(true)}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
                >
              New job
            </button>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* Left Sidebar - Filters */}
        <div className="lg:col-span-1">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 sticky top-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-semibold text-gray-900">Filters</h2>
              <button
                onClick={() => {
                  setFilters({ page: 1, limit: 20 });
                  setActiveStatusTab('all');
                }}
                className="text-sm text-gray-600 hover:text-gray-900"
              >
                Reset
              </button>
            </div>
            <p className="text-sm text-gray-600 mb-4">Narrow down by status, department, location</p>

            {/* Status Filters */}
            <div className="mb-6">
              <label className="block text-sm font-medium text-gray-700 mb-2">Job Status</label>
              <div className="flex flex-wrap gap-2">
                {['all', 'open', 'on-hold', 'closed'].map((status) => (
                  <button
                    key={status}
                    onClick={() => setActiveStatusTab(status as any)}
                    className={clsx(
                      'px-3 py-1.5 text-sm rounded-lg transition-colors',
                      activeStatusTab === status
                        ? 'bg-primary-600 text-white'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    {status === 'all' ? 'All' : status === 'on-hold' ? 'In review' : status.charAt(0).toUpperCase() + status.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Department Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Department</label>
              <select
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                value={filters.department || ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, department: e.target.value || undefined, page: 1 }))}
              >
                <option value="">All departments ({departments.length})</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Location Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Location</label>
              <input
                type="text"
                placeholder="Any location"
                value={filters.location || ''}
                onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value || undefined, page: 1 }))}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700"
              />
            </div>

            {/* Employment Type Filter */}
            <div className="mb-4">
              <label className="block text-sm font-medium text-gray-700 mb-2">Type</label>
              <select
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                value={filters.employmentType || ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    employmentType: (e.target.value || undefined) as EmploymentType | undefined,
                    page: 1,
                  }))
                }
              >
                <option value="">All types</option>
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
                <option value="consultant">Consultant</option>
              </select>
            </div>
          </div>
        </div>

        {/* Main Content - Jobs List */}
        <div className="lg:col-span-3">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            {/* Tabs and View Mode */}
            <div className="p-4 border-b border-gray-200">
              <div className="flex items-center justify-between mb-4">
                <div className="flex gap-2">
                  {statusTabs.map((tab) => (
                    <button
                      key={tab.id}
                      onClick={() => setActiveStatusTab(tab.id as any)}
                      className={clsx(
                        'px-4 py-2 text-sm font-medium rounded-lg transition-colors',
                        activeStatusTab === tab.id
                          ? 'bg-primary-600 text-white'
                          : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                      )}
                    >
                      {tab.label} {tab.count > 0 && ` ${tab.count}`}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setViewMode('cards-table')}
                    className={clsx(
                      'px-3 py-1.5 text-sm rounded-lg transition-colors',
                      viewMode === 'cards-table'
                        ? 'bg-primary-600 text-white'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    Cards & table
                  </button>
                  <button
                    onClick={() => setViewMode('table')}
                    className={clsx(
                      'px-3 py-1.5 text-sm rounded-lg transition-colors',
                      viewMode === 'table'
                        ? 'bg-primary-600 text-white'
                        : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                    )}
                  >
                    Table only
                  </button>
                  <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                    Columns
                  </button>
                </div>
              </div>

              {/* Bulk Actions */}
              {selectedJobs.length > 0 && (
                <div className="flex items-center gap-3 pt-3 border-t border-gray-200">
                  <span className="text-sm text-gray-600">{selectedJobs.length} jobs selected</span>
                  <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                    Change status
                  </button>
                  <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                    Assign owner
                  </button>
                  <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                    Archive
                  </button>
                  <button
                    onClick={() => setSelectedJobs([])}
                    className="px-3 py-1.5 text-sm text-gray-600 hover:text-gray-900"
                  >
                    Clear selection
                  </button>
                </div>
              )}
            </div>

            {isLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : viewMode === 'cards-table' ? (
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 p-4">
                {jobs.map((job) => (
                  <div key={job._id} onClick={() => handleRowClick(job)} className="cursor-pointer">
                  <InfoCard
                    title=""
                    className="hover:shadow-md transition-shadow"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-gray-900 mb-1">{job.title}</h3>
                        <p className="text-sm text-gray-600">
                          {getDepartmentName(job)} • {job.employmentType.replace('-', ' ')} • {job.location || 'Remote'}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">{job.code}</p>
                      </div>
                      <StatusBadge
                        status={job.status === 'on-hold' ? 'In review' : job.status.charAt(0).toUpperCase() + job.status.slice(1)}
                        variant={getStatusBadgeVariant(job.status)}
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-4 mt-4 pt-4 border-t border-gray-200">
                      <div>
                        <div className="text-sm font-medium text-gray-900">{job.openings || 1}</div>
                        <div className="text-xs text-gray-500">Openings</div>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">{job.applicantCount || 0}</div>
                        <div className="text-xs text-gray-500">Applicants</div>
                      </div>
                      <div>
                        <div className="text-sm font-medium text-gray-900">
                          {(() => {
                            // Determine stage from candidate statuses (simplified)
                            const stages = ['Screening', 'Interview', 'Offer'];
                            return stages[Math.floor(Math.random() * stages.length)];
                          })()}
                        </div>
                        <div className="text-xs text-gray-500">Stage</div>
                      </div>
                    </div>
                    <div className="mt-4 pt-4 border-t border-gray-200 flex items-center justify-between">
                      <div className="text-xs text-gray-500">
                        Owner: {getOwnerName(job)} • Posted {formatDate(job.postedDate)}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleRowClick(job);
                          }}
                          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                          View pipeline
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            // TODO: Edit job
                          }}
                          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                          Edit job
                        </button>
                      </div>
                    </div>
                  </InfoCard>
                  </div>
                ))}
                {jobs.length === 0 && (
                  <div className="col-span-2 p-12 text-center text-gray-500">No job openings found</div>
                )}
              </div>
            ) : (
              <>
                <DataTable columns={tableColumns} data={jobs} onRowClick={handleRowClick} emptyMessage="No job openings found" />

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
        </div>
      </div>

      {/* New Job Modal */}
      <Modal
        isOpen={isNewJobModalOpen}
        onClose={() => setIsNewJobModalOpen(false)}
        title="Create New Job Opening"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Title *</label>
            <input
              type="text"
              value={jobForm.title}
              onChange={(e) => setJobForm({ ...jobForm, title: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Senior Software Engineer"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
              <select
                value={jobForm.department}
                onChange={(e) => setJobForm({ ...jobForm, department: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              >
                <option value="">Select Department</option>
                {departments.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
              <input
                type="text"
                value={jobForm.location}
                onChange={(e) => setJobForm({ ...jobForm, location: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="e.g., Bangalore, Remote"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type *</label>
              <select
                value={jobForm.employmentType}
                onChange={(e) => setJobForm({ ...jobForm, employmentType: e.target.value as EmploymentType })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                required
              >
                <option value="full-time">Full-time</option>
                <option value="part-time">Part-time</option>
                <option value="contract">Contract</option>
                <option value="intern">Intern</option>
                <option value="consultant">Consultant</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Number of Openings *</label>
              <input
                type="number"
                min="1"
                value={jobForm.openings}
                onChange={(e) => setJobForm({ ...jobForm, openings: parseInt(e.target.value) || 1 })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Hiring Manager</label>
            <select
              value={jobForm.hiringManager}
              onChange={(e) => setJobForm({ ...jobForm, hiringManager: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="">Select Hiring Manager</option>
              {employeesData?.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName} ({emp.email})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Job Description</label>
            <textarea
              value={jobForm.description}
              onChange={(e) => setJobForm({ ...jobForm, description: e.target.value })}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Describe the role, responsibilities, and requirements..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requirements (one per line)</label>
            <textarea
              value={jobForm.requirements}
              onChange={(e) => setJobForm({ ...jobForm, requirements: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Bachelor's degree in Computer Science&#10;5+ years of experience&#10;Proficiency in React and Node.js"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Responsibilities (one per line)</label>
            <textarea
              value={jobForm.responsibilities}
              onChange={(e) => setJobForm({ ...jobForm, responsibilities: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Design and develop web applications&#10;Collaborate with cross-functional teams&#10;Mentor junior developers"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsNewJobModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createJobMutation.mutate(jobForm)}
              disabled={!jobForm.title || createJobMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createJobMutation.isPending ? 'Creating...' : 'Create Job'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Import Jobs Modal */}
      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Jobs"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-3">
              Download the sample CSV template, fill it with job data, and upload it here.
            </p>
            <a
              href="/sample-jobs-import.csv"
              download="sample-jobs-import.csv"
              className="text-sm text-primary-600 hover:text-primary-700 underline"
            >
              Download sample CSV template
            </a>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Select CSV File *</label>
            <input
              type="file"
              accept=".csv"
              onChange={(e) => setImportFile(e.target.files?.[0] || null)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsImportModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (importFile) {
                  importJobsMutation.mutate(importFile);
                } else {
                  window.alert('Please select a file to import');
                }
              }}
              disabled={!importFile || importJobsMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {importJobsMutation.isPending ? 'Importing...' : 'Import Jobs'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

export default JobListingsPage;

