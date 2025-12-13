import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { Modal } from '../../../shared/components/Modal';
import { clsx } from 'clsx';
import type {
  Candidate,
  JobOpening,
  ApplicationStageHistory,
  ApplicationStage,
  CandidateStatus,
  EmploymentType,
} from '../../../shared/types/recruitment';
import type { CurrentUser } from '../../../shared/types/auth';

function CandidateProfilePage() {
  const { candidateId } = useParams<{ candidateId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'details' | 'documents' | 'performance' | 'resignation'>('details');
  const [isMoveStageModalOpen, setIsMoveStageModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [isOfferModalOpen, setIsOfferModalOpen] = useState(false);
  const [isHireModalOpen, setIsHireModalOpen] = useState(false);
  const [rejectRemarks, setRejectRemarks] = useState('');
  const [moveStageData, setMoveStageData] = useState<{ toStage: ApplicationStage; remarks: string }>({
    toStage: 'applied',
    remarks: '',
  });
  const [offerRemarks, setOfferRemarks] = useState('');
  const [hireData, setHireData] = useState({
    employeeCode: '',
    department: '',
    designation: '',
    joinDate: new Date().toISOString().split('T')[0],
    manager: '',
    employmentType: 'full-time' as EmploymentType,
    remarks: '',
  });

  // Fetch candidate details
  const {
    data: candidate,
    isLoading,
    isError,
    error,
    refetch: refetchCandidate,
  } = useQuery<Candidate>({
    queryKey: ['recruitment', 'candidate', candidateId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Candidate>>(`/api/v1/recruitment/candidates/${candidateId}`);
      return response.data.data;
    },
    enabled: !!candidateId,
  });

  // Fetch candidate stage history
  const { data: stageHistory } = useQuery<ApplicationStageHistory[]>({
    queryKey: ['recruitment', 'candidate', candidateId, 'history'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<ApplicationStageHistory[]>>(
        `/api/v1/recruitment/candidates/${candidateId}/history`
      );
      return response.data.data || [];
    },
    enabled: !!candidateId,
  });

  // Fetch departments and designations for hire form
  const { data: departments } = useQuery<Array<{ _id: string; name: string }>>({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<{ _id: string; name: string }>>>('/api/v1/core/departments');
      return response.data.data || [];
    },
  });

  const { data: designations } = useQuery<Array<{ _id: string; name: string }>>({
    queryKey: ['designations'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<{ _id: string; name: string }>>>('/api/v1/core/designations');
      return response.data.data || [];
    },
  });

  // Move stage mutation
  const moveStageMutation = useMutation({
    mutationFn: async (data: { toStage: ApplicationStage; remarks?: string }) => {
      const response = await apiClient.post<ApiResponse<Candidate>>(
        `/api/v1/recruitment/candidates/${candidateId}/move-stage`,
        { toStage: data.toStage, remarks: data.remarks }
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidate', candidateId] });
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidates'] });
      setIsMoveStageModalOpen(false);
      setMoveStageData({ toStage: 'applied', remarks: '' });
    },
  });

  // Offer mutation
  const offerMutation = useMutation({
    mutationFn: async (remarks?: string) => {
      const response = await apiClient.post<ApiResponse<Candidate>>(`/api/v1/recruitment/candidates/${candidateId}/offer`, {
        remarks,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidate', candidateId] });
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidates'] });
      setIsOfferModalOpen(false);
      setOfferRemarks('');
    },
  });

  // Reject mutation
  const rejectMutation = useMutation({
    mutationFn: async (remarks?: string) => {
      const response = await apiClient.post<ApiResponse<Candidate>>(`/api/v1/recruitment/candidates/${candidateId}/reject`, {
        remarks,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidate', candidateId] });
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidates'] });
      setIsRejectModalOpen(false);
      setRejectRemarks('');
    },
  });

  // Hire mutation
  const hireMutation = useMutation({
    mutationFn: async (data: typeof hireData) => {
      const response = await apiClient.post<
        ApiResponse<{
          candidate: Candidate;
          employee: { _id: string };
          onboardingInstance: { _id: string };
        }>
      >(`/api/v1/recruitment/candidates/${candidateId}/hire`, {
        employeeCode: data.employeeCode,
        department: data.department,
        designation: data.designation,
        joinDate: new Date(data.joinDate).toISOString(),
        manager: data.manager || undefined,
        employmentType: data.employmentType,
        remarks: data.remarks,
      });
      return response.data.data;
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidate', candidateId] });
      queryClient.invalidateQueries({ queryKey: ['recruitment', 'candidates'] });
      setIsHireModalOpen(false);
      // Navigate to employee or show success message
      if (data.employee?._id) {
        navigate(`/admin/employees/${data.employee._id}`);
      }
    },
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const formatStageName = (stage: ApplicationStage) => {
    return stage
      .split('-')
      .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
      .join(' ');
  };

  const getStatusBadgeVariant = (status: CandidateStatus | ApplicationStage) => {
    if (status === 'rejected') return 'error' as const;
    if (status === 'hired') return 'active' as const;
    if (status === 'offered' || status === 'offer' || status === 'onboarding') return 'info' as const;
    if (status === 'interview' || status.includes('interview')) return 'warning' as const;
    return 'info' as const;
  };

  const getJobOpening = (candidate: Candidate): JobOpening | null => {
    if (candidate.appliedFor && typeof candidate.appliedFor === 'object') {
      return candidate.appliedFor as JobOpening;
    }
    return null;
  };

  if (isLoading) {
    return (
      <PageShell title="Candidate Profile">
        <div className="p-6">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (isError || !candidate) {
    return (
      <PageShell title="Candidate Profile">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load candidate'} onRetry={() => refetchCandidate()} />
        </div>
      </PageShell>
    );
  }

  const jobOpening = getJobOpening(candidate);

  return (
    <PageShell title={`${candidate.firstName} ${candidate.lastName}`}>
      <div className="p-6 w-full max-w-full">
        {/* Candidate Header */}
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-start justify-between mb-4">
            <div className="flex items-start gap-4">
              <div className="w-16 h-16 rounded-full bg-primary-100 flex items-center justify-center text-primary-600 text-2xl font-semibold">
                {candidate.firstName.charAt(0)}{candidate.lastName.charAt(0)}
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 mb-2">
                  {candidate.firstName} {candidate.lastName}
                </h1>
                <div className="flex items-center gap-4 text-sm text-gray-600 mb-2">
                  <span className="capitalize">{candidate.source.replace('-', ' ')}</span>
                  {jobOpening && (
                    <>
                      <span>•</span>
                      <span>
                        {jobOpening.title} • {jobOpening.code}
                      </span>
                      {jobOpening.location && (
                        <>
                          <span>•</span>
                          <span>{jobOpening.location}</span>
                        </>
                      )}
                    </>
                  )}
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>Applied: {formatDate(candidate.appliedDate)}</span>
                  <span>•</span>
                  <span>Last activity: {formatDate(candidate.updatedAt)}</span>
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <StatusBadge
                status={formatStageName(candidate.currentStage)}
                variant={getStatusBadgeVariant(candidate.currentStage)}
              />
              <StatusBadge
                status={candidate.status.charAt(0).toUpperCase() + candidate.status.slice(1).replace('-', ' ')}
                variant={getStatusBadgeVariant(candidate.status)}
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                // Determine next stage
                const stages: ApplicationStage[] = [
                  'applied',
                  'screening',
                  'phone-interview',
                  'technical-interview',
                  'hr-interview',
                  'final-interview',
                  'offer',
                  'onboarding',
                  'hired',
                ];
                const currentIndex = stages.indexOf(candidate.currentStage);
                if (currentIndex < stages.length - 1 && candidate.currentStage !== 'rejected') {
                  setMoveStageData({ toStage: stages[currentIndex + 1], remarks: '' });
                  setIsMoveStageModalOpen(true);
                }
              }}
              disabled={candidate.currentStage === 'hired' || candidate.currentStage === 'rejected'}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Move to next stage
            </button>
            <button
              onClick={() => setIsOfferModalOpen(true)}
              disabled={candidate.currentStage === 'offer' || candidate.currentStage === 'hired' || candidate.currentStage === 'rejected'}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Send offer
            </button>
            <button
              onClick={() => setIsRejectModalOpen(true)}
              disabled={candidate.currentStage === 'rejected'}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Reject
            </button>
            <button
              onClick={() => setIsHireModalOpen(true)}
              disabled={candidate.currentStage !== 'offer'}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              Hire
            </button>
            {candidate.currentStage === 'hired' && candidate.employeeId && (
              <button
                onClick={() => navigate(`/admin/employees/${candidate.employeeId}`)}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium"
              >
                View Employee Profile
              </button>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="mb-6">
          <div className="flex gap-2 border-b border-gray-200">
            {[
              { id: 'details', label: 'Details' },
              { id: 'documents', label: 'Documents' },
              { id: 'performance', label: 'Performance' },
              { id: 'resignation', label: 'Resignation' },
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={clsx(
                  'px-4 py-2 text-sm font-medium border-b-2 transition-colors',
                  activeTab === tab.id
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-gray-600 hover:text-gray-900'
                )}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Details */}
          <div className="lg:col-span-2 space-y-6">
            {activeTab === 'details' && (
              <>
                {/* Personal & Contact Information */}
                <InfoCard title="Personal & contact information">
                  <KeyValueList
                    items={[
                      { label: 'Full name', value: `${candidate.firstName} ${candidate.lastName}` },
                      { label: 'Email', value: candidate.email },
                      { label: 'Phone', value: candidate.phone || 'N/A' },
                      { label: 'Source', value: candidate.source.charAt(0).toUpperCase() + candidate.source.slice(1) },
                    ]}
                  />
                </InfoCard>

                {/* Application & Role */}
                <InfoCard title="Application & role">
                  <KeyValueList
                    items={[
                      {
                        label: 'Applied for',
                        value: jobOpening ? `${jobOpening.title} (${jobOpening.code})` : 'N/A',
                      },
                      { label: 'Source', value: candidate.source.charAt(0).toUpperCase() + candidate.source.slice(1) },
                      { label: 'Applied on', value: formatDate(candidate.appliedDate) },
                      { label: 'Current stage', value: formatStageName(candidate.currentStage) },
                      { label: 'Status', value: candidate.status.charAt(0).toUpperCase() + candidate.status.slice(1) },
                    ]}
                  />
                </InfoCard>

                {/* Description / Cover Letter */}
                {candidate.coverLetter && (
                  <InfoCard title="Cover Letter">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{candidate.coverLetter}</p>
                  </InfoCard>
                )}

                {/* Notes */}
                {candidate.notes && (
                  <InfoCard title="Notes">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{candidate.notes}</p>
                  </InfoCard>
                )}

                {/* Stage History */}
                {stageHistory && stageHistory.length > 0 && (
                  <InfoCard title="Stage History">
                    <div className="space-y-4">
                      {stageHistory.map((history) => (
                        <div key={history._id} className="border-l-2 border-gray-200 pl-4 pb-4">
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-sm font-medium text-gray-900">
                              {formatStageName(history.fromStage)} → {formatStageName(history.toStage)}
                            </span>
                            <span className="text-xs text-gray-500">{formatDate(history.createdAt)}</span>
                          </div>
                          {history.changedBy && typeof history.changedBy === 'object' && (
                            <div className="text-xs text-gray-600 mb-1">
                              Changed by: {history.changedBy.email}
                            </div>
                          )}
                          {history.remarks && (
                            <p className="text-sm text-gray-700 mt-2">{history.remarks}</p>
                          )}
                        </div>
                      ))}
                    </div>
                  </InfoCard>
                )}
              </>
            )}

            {activeTab === 'documents' && (
              <InfoCard title="Documents & attachments">
                {candidate.resumeURL ? (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between p-3 border border-gray-200 rounded-lg">
                      <div>
                        <div className="text-sm font-medium text-gray-900">Resume</div>
                        <div className="text-xs text-gray-500">{candidate.resumeURL}</div>
                      </div>
                      <div className="flex gap-2">
                        <a
                          href={candidate.resumeURL}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                          View
                        </a>
                        <a
                          href={candidate.resumeURL}
                          download
                          className="px-3 py-1 text-xs border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
                        >
                          Download
                        </a>
                      </div>
                    </div>
                  </div>
                ) : (
                  <p className="text-sm text-gray-500">No documents uploaded</p>
                )}
              </InfoCard>
            )}

            {activeTab === 'performance' && (
              <InfoCard title="Performance">
                <p className="text-sm text-gray-500">Performance data will be available after interviews are completed.</p>
              </InfoCard>
            )}

            {activeTab === 'resignation' && (
              <InfoCard title="Resignation">
                <p className="text-sm text-gray-500">No resignation information available for candidates.</p>
              </InfoCard>
            )}
          </div>

          {/* Right Column - Actions & Status */}
          <div className="lg:col-span-1 space-y-6">
            {/* Status & Stage */}
            <InfoCard title="Status & stage">
              <div className="space-y-3">
                <div>
                  <div className="text-xs text-gray-500 mb-1">Current Stage</div>
                  <StatusBadge
                    status={formatStageName(candidate.currentStage)}
                    variant={getStatusBadgeVariant(candidate.currentStage)}
                  />
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Status</div>
                  <StatusBadge
                    status={candidate.status.charAt(0).toUpperCase() + candidate.status.slice(1).replace('-', ' ')}
                    variant={getStatusBadgeVariant(candidate.status)}
                  />
                </div>
                {candidate.currentStage !== 'hired' && candidate.currentStage !== 'rejected' && (
                  <div>
                    <div className="text-xs text-gray-500 mb-1">Next Step</div>
                    <p className="text-sm text-gray-900">
                      {(() => {
                        const stages: ApplicationStage[] = [
                          'applied',
                          'screening',
                          'phone-interview',
                          'technical-interview',
                          'hr-interview',
                          'final-interview',
                          'offer',
                          'onboarding',
                          'hired',
                        ];
                        const currentIndex = stages.indexOf(candidate.currentStage);
                        if (currentIndex < stages.length - 1) {
                          return formatStageName(stages[currentIndex + 1]);
                        }
                        return 'Complete';
                      })()}
                    </p>
                  </div>
                )}
              </div>
            </InfoCard>

            {/* Admin Actions */}
            <InfoCard title="Admin actions">
              <div className="space-y-2">
                <button
                  onClick={() => setIsMoveStageModalOpen(true)}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  Update status / move stage
                </button>
                <button
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  Request more documents
                </button>
                <button
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  Add internal evaluation
                </button>
                <button
                  onClick={() => setIsOfferModalOpen(true)}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  Start offer process
                </button>
                <button
                  onClick={() => setIsRejectModalOpen(true)}
                  className="w-full text-left px-3 py-2 text-sm text-red-600 hover:bg-red-50 rounded"
                >
                  Reject with template
                </button>
              </div>
            </InfoCard>
          </div>
        </div>
      </div>

      {/* Move Stage Modal */}
      <Modal
        isOpen={isMoveStageModalOpen}
        onClose={() => setIsMoveStageModalOpen(false)}
        title="Move to Stage"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Target Stage</label>
            <select
              value={moveStageData.toStage}
              onChange={(e) => setMoveStageData((prev) => ({ ...prev, toStage: e.target.value as ApplicationStage }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              {[
                'applied',
                'screening',
                'phone-interview',
                'technical-interview',
                'hr-interview',
                'final-interview',
                'offer',
                'onboarding',
                'hired',
              ].map((stage) => (
                <option key={stage} value={stage}>
                  {formatStageName(stage as ApplicationStage)}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
            <textarea
              value={moveStageData.remarks}
              onChange={(e) => setMoveStageData((prev) => ({ ...prev, remarks: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Add remarks about this stage change..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsMoveStageModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => moveStageMutation.mutate(moveStageData)}
              disabled={moveStageMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
            >
              {moveStageMutation.isPending ? 'Moving...' : 'Move Stage'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Reject Modal */}
      <Modal isOpen={isRejectModalOpen} onClose={() => setIsRejectModalOpen(false)} title="Reject Candidate">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Rejection Reason</label>
            <textarea
              value={rejectRemarks}
              onChange={(e) => setRejectRemarks(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Enter rejection reason..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsRejectModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => rejectMutation.mutate(rejectRemarks || undefined)}
              disabled={rejectMutation.isPending}
              className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 text-sm font-medium disabled:opacity-50"
            >
              {rejectMutation.isPending ? 'Rejecting...' : 'Reject Candidate'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Offer Modal */}
      <Modal isOpen={isOfferModalOpen} onClose={() => setIsOfferModalOpen(false)} title="Send Job Offer">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Offer Remarks</label>
            <textarea
              value={offerRemarks}
              onChange={(e) => setOfferRemarks(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Add offer details and remarks..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsOfferModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => offerMutation.mutate(offerRemarks || undefined)}
              disabled={offerMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
            >
              {offerMutation.isPending ? 'Sending...' : 'Send Offer'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Hire Modal */}
      <Modal isOpen={isHireModalOpen} onClose={() => setIsHireModalOpen(false)} title="Hire Candidate">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee Code *</label>
            <input
              type="text"
              value={hireData.employeeCode}
              onChange={(e) => setHireData((prev) => ({ ...prev, employeeCode: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department *</label>
            <select
              value={hireData.department}
              onChange={(e) => setHireData((prev) => ({ ...prev, department: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
            >
              <option value="">Select department</option>
              {departments?.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Designation *</label>
            <select
              value={hireData.designation}
              onChange={(e) => setHireData((prev) => ({ ...prev, designation: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
            >
              <option value="">Select designation</option>
              {designations?.map((desg) => (
                <option key={desg._id} value={desg._id}>
                  {desg.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Join Date *</label>
            <input
              type="date"
              value={hireData.joinDate}
              onChange={(e) => setHireData((prev) => ({ ...prev, joinDate: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employment Type</label>
            <select
              value={hireData.employmentType}
              onChange={(e) => setHireData((prev) => ({ ...prev, employmentType: e.target.value as EmploymentType }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
            >
              <option value="full-time">Full-time</option>
              <option value="part-time">Part-time</option>
              <option value="contract">Contract</option>
              <option value="intern">Intern</option>
              <option value="consultant">Consultant</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Remarks</label>
            <textarea
              value={hireData.remarks}
              onChange={(e) => setHireData((prev) => ({ ...prev, remarks: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Add remarks..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsHireModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => hireMutation.mutate(hireData)}
              disabled={hireMutation.isPending || !hireData.employeeCode || !hireData.department || !hireData.designation}
              className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium disabled:opacity-50"
            >
              {hireMutation.isPending ? 'Hiring...' : 'Hire Candidate'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

export default CandidateProfilePage;

