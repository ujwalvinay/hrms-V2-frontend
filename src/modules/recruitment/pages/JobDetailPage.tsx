import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Tabs } from '../../../shared/components/Tabs';
import { clsx } from 'clsx';
import type { JobOpening, Candidate, PaginatedResponse, ApplicationStage, CandidateStatus } from '../../../shared/types/recruitment';
import type { PaginationInfo } from '../../../shared/types/employee';

function JobDetailPage() {
  const { jobId } = useParams<{ jobId: string }>();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<'pipeline' | 'candidates' | 'details'>('pipeline');
  const [candidateFilters, setCandidateFilters] = useState({
    status: undefined as CandidateStatus | undefined,
    currentStage: undefined as ApplicationStage | undefined,
    page: 1,
    limit: 20,
  });

  // Fetch job details
  const {
    data: job,
    isLoading: jobLoading,
    isError: jobError,
    error: jobErrorObj,
    refetch: refetchJob,
  } = useQuery<JobOpening>({
    queryKey: ['recruitment', 'job', jobId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<JobOpening>>(`/api/v1/recruitment/jobs/${jobId}`);
      return response.data.data;
    },
    enabled: !!jobId,
  });

  // Fetch candidates for this job
  const {
    data: candidatesData,
    isLoading: candidatesLoading,
    refetch: refetchCandidates,
  } = useQuery<PaginatedResponse<Candidate>>({
    queryKey: ['recruitment', 'candidates', { appliedFor: jobId, ...candidateFilters }],
    queryFn: async (): Promise<PaginatedResponse<Candidate>> => {
      const params = new URLSearchParams();
      params.append('appliedFor', jobId!);
      if (candidateFilters.status) params.append('status', candidateFilters.status);
      if (candidateFilters.currentStage) params.append('currentStage', candidateFilters.currentStage);
      if (candidateFilters.page) params.append('page', candidateFilters.page.toString());
      if (candidateFilters.limit) params.append('limit', candidateFilters.limit.toString());

      const response = await apiClient.get<ApiResponse<Candidate[]> & { pagination: PaginationInfo }>(
        `/api/v1/recruitment/candidates?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Candidate[];
        pagination: PaginationInfo;
      };

      return {
        data: responseData?.data || [],
        pagination: responseData?.pagination || {
          page: candidateFilters.page || 1,
          limit: candidateFilters.limit || 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    enabled: !!jobId,
  });

  const candidates = candidatesData?.data || [];
  const candidatesPagination = candidatesData?.pagination;

  // Calculate pipeline stats
  const pipelineStats = {
    applied: candidates.filter((c) => c.currentStage === 'applied').length,
    screening: candidates.filter((c) => c.currentStage === 'screening').length,
    'phone-interview': candidates.filter((c) => c.currentStage === 'phone-interview').length,
    'technical-interview': candidates.filter((c) => c.currentStage === 'technical-interview').length,
    'hr-interview': candidates.filter((c) => c.currentStage === 'hr-interview').length,
    'final-interview': candidates.filter((c) => c.currentStage === 'final-interview').length,
    offer: candidates.filter((c) => c.currentStage === 'offer').length,
    onboarding: candidates.filter((c) => c.currentStage === 'onboarding').length,
    hired: candidates.filter((c) => c.currentStage === 'hired').length,
    rejected: candidates.filter((c) => c.currentStage === 'rejected').length,
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getStatusBadgeVariant = (status: CandidateStatus | ApplicationStage) => {
    if (status === 'rejected' || status === 'hired') return 'active' as const;
    if (status === 'offered' || status === 'onboarding') return 'info' as const;
    if (status === 'interview' || status.includes('interview')) return 'warning' as const;
    return 'info' as const;
  };

  const formatStageName = (stage: ApplicationStage) => {
    return stage
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const handleCandidateClick = (candidate: Candidate) => {
    navigate(`/admin/recruitment/candidates/${candidate._id}`);
  };

  if (jobLoading) {
    return (
      <PageShell title="Job Details">
        <div className="p-6">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (jobError || !job) {
    return (
      <PageShell title="Job Details">
        <div className="p-6">
          <ErrorState
            message={jobErrorObj?.message || 'Failed to load job details'}
            onRetry={() => refetchJob()}
          />
        </div>
      </PageShell>
    );
  }

  const getDepartmentName = (job: JobOpening) => {
    if (typeof job.department === 'object' && job.department !== null) {
      return job.department.name;
    }
    return job.department || 'N/A';
  };

  const candidateColumns = [
    {
      header: 'Name',
      accessor: (candidate: Candidate) => (
        <div>
          <div className="text-sm font-medium text-gray-900">
            {candidate.firstName} {candidate.lastName}
          </div>
          <div className="text-xs text-gray-500">{candidate.email}</div>
        </div>
      ),
    },
    {
      header: 'Source',
      accessor: (candidate: Candidate) => (
        <span className="text-sm text-gray-900 capitalize">{candidate.source.replace('-', ' ')}</span>
      ),
    },
    {
      header: 'Stage',
      accessor: (candidate: Candidate) => (
        <StatusBadge status={formatStageName(candidate.currentStage)} variant={getStatusBadgeVariant(candidate.currentStage)} />
      ),
    },
    {
      header: 'Status',
      accessor: (candidate: Candidate) => (
        <StatusBadge
          status={candidate.status.charAt(0).toUpperCase() + candidate.status.slice(1).replace('-', ' ')}
          variant={getStatusBadgeVariant(candidate.status)}
        />
      ),
    },
    {
      header: 'Applied',
      accessor: (candidate: Candidate) => <span className="text-sm text-gray-600">{formatDate(candidate.appliedDate)}</span>,
    },
  ];

  return (
    <PageShell title={`${job.title} - ${job.code}`}>
      <div className="p-6 w-full max-w-full">
        {/* Job Header */}
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{job.title}</h1>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span>{job.code}</span>
                <span>•</span>
                <span>{getDepartmentName(job)}</span>
                <span>•</span>
                <span>{job.location || 'Remote'}</span>
                <span>•</span>
                <span className="capitalize">{job.employmentType.replace('-', ' ')}</span>
              </div>
            </div>
            <StatusBadge
              status={job.status === 'on-hold' ? 'In review' : job.status.charAt(0).toUpperCase() + job.status.slice(1)}
              variant={job.status === 'open' ? 'active' : job.status === 'on-hold' ? 'warning' : 'info'}
            />
          </div>
          <div className="flex items-center gap-6 text-sm">
            <div>
              <span className="text-gray-600">Posted:</span>{' '}
              <span className="font-medium">{job.postedDate ? formatDate(job.postedDate) : 'N/A'}</span>
            </div>
            <div>
              <span className="text-gray-600">Total Applicants:</span>{' '}
              <span className="font-medium">{candidates.length}</span>
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <Tabs
            tabs={[
              { id: 'pipeline', label: 'Pipeline' },
              { id: 'candidates', label: 'Candidates' },
              { id: 'details', label: 'Details' },
            ]}
            activeTab={activeTab}
            onTabChange={(tab) => setActiveTab(tab as any)}
          />
        </div>

        {/* Pipeline Tab */}
        {activeTab === 'pipeline' && (
          <div className="space-y-6">
            {/* Pipeline Overview Cards */}
            <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
              {[
                { key: 'applied', label: 'Applied' },
                { key: 'screening', label: 'Screening' },
                { key: 'phone-interview', label: 'Phone Interview' },
                { key: 'technical-interview', label: 'Technical Interview' },
                { key: 'hr-interview', label: 'HR Interview' },
                { key: 'final-interview', label: 'Final Interview' },
                { key: 'offer', label: 'Offer' },
                { key: 'onboarding', label: 'Onboarding' },
                { key: 'hired', label: 'Hired' },
                { key: 'rejected', label: 'Rejected' },
              ].map(({ key, label }) => (
                <div key={key} onClick={() => {
                  setActiveTab('candidates');
                  setCandidateFilters((prev) => ({ ...prev, currentStage: key as ApplicationStage, page: 1 }));
                }}>
                  <InfoCard title={label} className="cursor-pointer hover:shadow-md">
                    <p className="text-2xl font-bold text-gray-900">{pipelineStats[key as keyof typeof pipelineStats] || 0}</p>
                  </InfoCard>
                </div>
              ))}
            </div>

            {/* Candidates Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-4 border-b border-gray-200">
                <h3 className="text-lg font-semibold text-gray-900">All Candidates</h3>
              </div>
              {candidatesLoading ? (
                <div className="p-12 flex justify-center">
                  <Spinner size="lg" />
                </div>
              ) : (
                <>
                  <DataTable
                    columns={candidateColumns}
                    data={candidates}
                    onRowClick={handleCandidateClick}
                    emptyMessage="No candidates found"
                  />
                  {candidatesPagination && candidatesPagination.totalPages > 1 && (
                    <div className="px-4 py-4 border-t border-gray-200 flex items-center justify-between">
                      <div className="text-sm text-gray-700">
                        Showing {((candidatesPagination.page - 1) * candidatesPagination.limit) + 1}-
                        {Math.min(candidatesPagination.page * candidatesPagination.limit, candidatesPagination.total)} of{' '}
                        {candidatesPagination.total}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            setCandidateFilters((prev) => ({
                              ...prev,
                              page: Math.max(1, prev.page - 1),
                            }))
                          }
                          disabled={candidatesPagination.page === 1}
                          className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() =>
                            setCandidateFilters((prev) => ({
                              ...prev,
                              page: prev.page + 1,
                            }))
                          }
                          disabled={candidatesPagination.page >= candidatesPagination.totalPages}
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
        )}

        {/* Candidates Tab */}
        {activeTab === 'candidates' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200">
            <div className="p-4 border-b border-gray-200 flex items-center justify-between">
              <h3 className="text-lg font-semibold text-gray-900">Candidates</h3>
              <div className="flex gap-2">
                <select
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                  value={candidateFilters.status || ''}
                  onChange={(e) =>
                    setCandidateFilters((prev) => ({
                      ...prev,
                      status: (e.target.value || undefined) as CandidateStatus | undefined,
                      page: 1,
                    }))
                  }
                >
                  <option value="">All Status</option>
                  <option value="applied">Applied</option>
                  <option value="in-review">In Review</option>
                  <option value="interview">Interview</option>
                  <option value="offered">Offered</option>
                  <option value="hired">Hired</option>
                  <option value="rejected">Rejected</option>
                </select>
                <select
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
                  value={candidateFilters.currentStage || ''}
                  onChange={(e) =>
                    setCandidateFilters((prev) => ({
                      ...prev,
                      currentStage: (e.target.value || undefined) as ApplicationStage | undefined,
                      page: 1,
                    }))
                  }
                >
                  <option value="">All Stages</option>
                  <option value="applied">Applied</option>
                  <option value="screening">Screening</option>
                  <option value="phone-interview">Phone Interview</option>
                  <option value="technical-interview">Technical Interview</option>
                  <option value="hr-interview">HR Interview</option>
                  <option value="final-interview">Final Interview</option>
                  <option value="offer">Offer</option>
                  <option value="onboarding">Onboarding</option>
                  <option value="hired">Hired</option>
                  <option value="rejected">Rejected</option>
                </select>
              </div>
            </div>
            {candidatesLoading ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <>
                <DataTable
                  columns={candidateColumns}
                  data={candidates}
                  onRowClick={handleCandidateClick}
                  emptyMessage="No candidates found"
                />
                {candidatesPagination && candidatesPagination.totalPages > 1 && (
                  <div className="px-4 py-4 border-t border-gray-200 flex items-center justify-between">
                    <div className="text-sm text-gray-700">
                      Showing {((candidatesPagination.page - 1) * candidatesPagination.limit) + 1}-
                      {Math.min(candidatesPagination.page * candidatesPagination.limit, candidatesPagination.total)} of{' '}
                      {candidatesPagination.total}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() =>
                          setCandidateFilters((prev) => ({
                            ...prev,
                            page: Math.max(1, prev.page - 1),
                          }))
                        }
                        disabled={candidatesPagination.page === 1}
                        className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() =>
                          setCandidateFilters((prev) => ({
                            ...prev,
                            page: prev.page + 1,
                          }))
                        }
                        disabled={candidatesPagination.page >= candidatesPagination.totalPages}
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
        )}

        {/* Details Tab */}
        {activeTab === 'details' && (
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 space-y-6">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Job Description</h3>
              <p className="text-sm text-gray-700 whitespace-pre-wrap">{job.description || 'No description provided.'}</p>
            </div>

            {job.requirements && job.requirements.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Requirements</h3>
                <ul className="list-disc list-inside space-y-2">
                  {job.requirements.map((req, index) => (
                    <li key={index} className="text-sm text-gray-700">
                      {req}
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {job.responsibilities && job.responsibilities.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-900 mb-4">Responsibilities</h3>
                <ul className="list-disc list-inside space-y-2">
                  {job.responsibilities.map((resp, index) => (
                    <li key={index} className="text-sm text-gray-700">
                      {resp}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </PageShell>
  );
}

export default JobDetailPage;

