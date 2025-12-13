import { useState, useEffect } from 'react';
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
import type { Review, CompetencyRating } from '../../../shared/types/pms';

export default function ReviewDetailPage() {
  const { reviewId } = useParams<{ reviewId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [isManagerSubmitModalOpen, setIsManagerSubmitModalOpen] = useState(false);
  const [managerReviewData, setManagerReviewData] = useState<{
    overallRating: number;
    managerComment: string;
    competencies: CompetencyRating[];
  }>({
    overallRating: 0,
    managerComment: '',
    competencies: [],
  });

  // Fetch review details
  const {
    data: review,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<Review>({
    queryKey: ['pms', 'review', reviewId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Review>>(`/api/v1/pms/reviews/${reviewId}`);
      return response.data.data;
    },
    enabled: !!reviewId,
  });

  useEffect(() => {
    if (review) {
      setManagerReviewData({
        overallRating: review.overallRating || 0,
        managerComment: review.managerComment || '',
        competencies: review.competencies || [],
      });
    }
  }, [review]);

  // Submit manager review mutation
  const submitManagerReviewMutation = useMutation({
    mutationFn: async (data: typeof managerReviewData) => {
      const response = await apiClient.post<ApiResponse<Review>>(`/api/v1/pms/reviews/${reviewId}/manager-submit`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pms', 'review', reviewId] });
      queryClient.invalidateQueries({ queryKey: ['pms', 'reviews'] });
      setIsManagerSubmitModalOpen(false);
    },
  });

  // Finalize review mutation
  const finalizeReviewMutation = useMutation({
    mutationFn: async () => {
      const response = await apiClient.post<ApiResponse<Review>>(`/api/v1/pms/reviews/${reviewId}/finalize`, {});
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['pms', 'review', reviewId] });
      queryClient.invalidateQueries({ queryKey: ['pms', 'reviews'] });
    },
  });

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getEmployeeName = (review: Review) => {
    if (typeof review.employeeId === 'object') {
      return `${review.employeeId.firstName} ${review.employeeId.lastName}`;
    }
    return 'N/A';
  };

  const getCycleName = (review: Review) => {
    if (typeof review.cycleId === 'object') {
      return review.cycleId.name;
    }
    return 'N/A';
  };

  const getStatusBadgeVariant = (status: Review['status']) => {
    if (status === 'finalized') return 'active' as const;
    if (status === 'manager-submitted') return 'info' as const;
    if (status === 'self-submitted') return 'warning' as const;
    return 'error' as const;
  };

  if (isLoading) {
    return (
      <PageShell title="Review Details">
        <div className="p-6">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (isError || !review) {
    return (
      <PageShell title="Review Details">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load review'} onRetry={() => refetch()} />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title={`Review: ${getEmployeeName(review)}`}>
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6 bg-white rounded-lg shadow-sm border border-gray-200 p-6">
          <div className="flex items-start justify-between mb-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 mb-2">{getEmployeeName(review)}</h1>
              <div className="flex items-center gap-4 text-sm text-gray-600">
                <span>Cycle: {getCycleName(review)}</span>
                <span>•</span>
                <span>Overall Rating: {review.overallRating ? `${review.overallRating}/10` : 'Not rated'}</span>
              </div>
            </div>
            <StatusBadge
              status={review.status.replace('-', ' ').charAt(0).toUpperCase() + review.status.replace('-', ' ').slice(1)}
              variant={getStatusBadgeVariant(review.status)}
            />
          </div>

          {/* Actions */}
          <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
            {review.status === 'self-submitted' && (
              <button
                onClick={() => setIsManagerSubmitModalOpen(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
              >
                Submit Manager Review
              </button>
            )}
            {review.status === 'manager-submitted' && (
              <button
                onClick={() => {
                  if (confirm('Are you sure you want to finalize this review? This action cannot be undone.')) {
                    finalizeReviewMutation.mutate();
                  }
                }}
                disabled={finalizeReviewMutation.isPending}
                className="px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 text-sm font-medium disabled:opacity-50"
              >
                {finalizeReviewMutation.isPending ? 'Finalizing...' : 'Finalize Review'}
              </button>
            )}
            <button
              onClick={() => navigate('/admin/performance')}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Back to Performance
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left Column - Review Details */}
          <div className="lg:col-span-2 space-y-6">
            {/* Employee & Cycle Info */}
            <InfoCard title="Employee & Cycle Information">
              <KeyValueList
                items={[
                  { label: 'Employee', value: getEmployeeName(review) },
                  { label: 'Cycle', value: getCycleName(review) },
                  { label: 'Status', value: review.status.replace('-', ' ').charAt(0).toUpperCase() + review.status.replace('-', ' ').slice(1) },
                  { label: 'Overall Rating', value: review.overallRating ? `${review.overallRating}/10` : 'Not rated' },
                ]}
              />
            </InfoCard>

            {/* Competency Ratings */}
            <InfoCard title="Competency Ratings">
              {review.competencies && review.competencies.length > 0 ? (
                <div className="space-y-4">
                  {review.competencies.map((comp, index) => (
                    <div key={index} className="border-b border-gray-200 pb-4 last:border-0 last:pb-0">
                      <div className="flex items-center justify-between mb-2">
                        <span className="text-sm font-medium text-gray-900">{comp.name}</span>
                        <span className="text-sm font-semibold text-gray-900">{comp.rating}/10</span>
                      </div>
                      {comp.comment && (
                        <p className="text-sm text-gray-700 mt-2">{comp.comment}</p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-gray-500">No competency ratings available</p>
              )}
            </InfoCard>

            {/* Employee Comments */}
            {review.employeeComment && (
              <InfoCard title="Employee Self-Review Comments">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{review.employeeComment}</p>
                {review.selfSubmittedAt && (
                  <p className="text-xs text-gray-500 mt-2">Submitted: {formatDate(review.selfSubmittedAt)}</p>
                )}
              </InfoCard>
            )}

            {/* Manager Comments */}
            {review.managerComment && (
              <InfoCard title="Manager Review Comments">
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{review.managerComment}</p>
                {review.managerSubmittedAt && (
                  <p className="text-xs text-gray-500 mt-2">Submitted: {formatDate(review.managerSubmittedAt)}</p>
                )}
              </InfoCard>
            )}

            {/* Timeline */}
            <InfoCard title="Review Timeline">
              <KeyValueList
                items={[
                  { label: 'Created', value: formatDate(review.createdAt) },
                  { label: 'Self Review Submitted', value: formatDate(review.selfSubmittedAt) },
                  { label: 'Manager Review Submitted', value: formatDate(review.managerSubmittedAt) },
                  { label: 'Finalized', value: formatDate(review.finalizedAt) },
                ]}
              />
            </InfoCard>
          </div>

          {/* Right Column - Actions & Summary */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Actions */}
            <InfoCard title="Quick Actions">
              <div className="space-y-2">
                {review.status === 'self-submitted' && (
                  <button
                    onClick={() => setIsManagerSubmitModalOpen(true)}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                  >
                    Submit manager review
                  </button>
                )}
                {review.status === 'manager-submitted' && (
                  <button
                    onClick={() => {
                      if (confirm('Are you sure you want to finalize this review?')) {
                        finalizeReviewMutation.mutate();
                      }
                    }}
                    disabled={finalizeReviewMutation.isPending}
                    className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded disabled:opacity-50"
                  >
                    Finalize review
                  </button>
                )}
                <button
                  onClick={() => navigate('/admin/performance')}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded"
                >
                  Back to performance
                </button>
              </div>
            </InfoCard>

            {/* Status Summary */}
            <InfoCard title="Status Summary">
              <div className="space-y-3">
                <div>
                  <div className="text-xs text-gray-500 mb-1">Current Status</div>
                  <StatusBadge
                    status={review.status.replace('-', ' ').charAt(0).toUpperCase() + review.status.replace('-', ' ').slice(1)}
                    variant={getStatusBadgeVariant(review.status)}
                  />
                </div>
                <div>
                  <div className="text-xs text-gray-500 mb-1">Overall Rating</div>
                  <p className="text-lg font-semibold text-gray-900">
                    {review.overallRating ? `${review.overallRating}/10` : 'Not rated'}
                  </p>
                </div>
              </div>
            </InfoCard>
          </div>
        </div>
      </div>

      {/* Manager Review Submit Modal */}
      <Modal
        isOpen={isManagerSubmitModalOpen}
        onClose={() => setIsManagerSubmitModalOpen(false)}
        title="Submit Manager Review"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Overall Rating *</label>
            <input
              type="number"
              min="1"
              max="10"
              value={managerReviewData.overallRating || ''}
              onChange={(e) =>
                setManagerReviewData((prev) => ({
                  ...prev,
                  overallRating: parseInt(e.target.value, 10) || 0,
                }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Rate from 1 to 10</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Manager Comment</label>
            <textarea
              value={managerReviewData.managerComment}
              onChange={(e) =>
                setManagerReviewData((prev) => ({
                  ...prev,
                  managerComment: e.target.value,
                }))
              }
              rows={4}
              className="w-full px-3 py-2 border border-gray-300 rounded-md"
              placeholder="Add your review comments..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Competency Ratings</label>
            <div className="space-y-3">
              {review.competencies.map((comp, index) => (
                <div key={index} className="border border-gray-200 rounded p-3">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-sm font-medium text-gray-900">{comp.name}</span>
                  </div>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={managerReviewData.competencies[index]?.rating || comp.rating || ''}
                    onChange={(e) => {
                      const newCompetencies = [...managerReviewData.competencies];
                      if (!newCompetencies[index]) {
                        newCompetencies[index] = { name: comp.name, rating: 0 };
                      }
                      newCompetencies[index].rating = parseInt(e.target.value, 10) || 0;
                      setManagerReviewData((prev) => ({ ...prev, competencies: newCompetencies }));
                    }}
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm"
                    placeholder="1-10"
                  />
                  <textarea
                    value={managerReviewData.competencies[index]?.comment || ''}
                    onChange={(e) => {
                      const newCompetencies = [...managerReviewData.competencies];
                      if (!newCompetencies[index]) {
                        newCompetencies[index] = { name: comp.name, rating: comp.rating || 0 };
                      }
                      newCompetencies[index].comment = e.target.value;
                      setManagerReviewData((prev) => ({ ...prev, competencies: newCompetencies }));
                    }}
                    rows={2}
                    className="w-full px-2 py-1 border border-gray-300 rounded text-sm mt-2"
                    placeholder="Add comment..."
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsManagerSubmitModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (!managerReviewData.overallRating || managerReviewData.overallRating < 1 || managerReviewData.overallRating > 10) {
                  alert('Please enter a valid overall rating (1-10)');
                  return;
                }
                submitManagerReviewMutation.mutate(managerReviewData);
              }}
              disabled={submitManagerReviewMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50"
            >
              {submitManagerReviewMutation.isPending ? 'Submitting...' : 'Submit Review'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

