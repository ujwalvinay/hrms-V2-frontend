import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useSearchParams } from 'react-router-dom';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { useAssetCategories } from '../../../shared/hooks/useAssetCategories';
import type { AssetRequest, AssetAssignment } from '../../../shared/types/assets';
import { apiClient, type ApiResponse } from '../../../shared/api/client';

type Props = {
  employeeId: string;
  requestId?: string; // Optional requestId from URL to highlight/show details
};

export function ProfileAssetsTab({ employeeId, requestId }: Props) {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const [requestOpen, setRequestOpen] = useState(false);
  const [detailsModalOpen, setDetailsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<AssetRequest | null>(null);
  const [selectedCategoryId, setSelectedCategoryId] = useState('');
  const [assetName, setAssetName] = useState('');
  const [reason, setReason] = useState('');
  // Fetch assigned assets
  const {
    data: assignedAssetsData,
    isLoading: isLoadingAssets,
    isError: isErrorAssets,
    error: errorAssets,
    refetch: refetchAssets,
  } = useQuery<{ data: AssetAssignment[] }>({
    queryKey: ['assets', 'my', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetAssignment[]>>('/api/v1/assets/my');
      return { data: Array.isArray(response.data.data) ? response.data.data : [] };
    },
  });

  // Fetch asset requests
  const {
    data: requestsData,
    isLoading: isLoadingRequests,
    isError: isErrorRequests,
    error: errorRequests,
    refetch: refetchRequests,
  } = useQuery<{ data: AssetRequest[] }>({
    queryKey: ['assets', 'requests', employeeId],
    enabled: !!employeeId,
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetRequest[]>>('/api/v1/assets/requests/my');
      return { data: Array.isArray(response.data.data) ? response.data.data : [] };
    },
  });

  const isLoading = isLoadingAssets || isLoadingRequests;
  const isError = isErrorAssets || isErrorRequests;
  const error = errorAssets || errorRequests;
  const refetch = () => {
    refetchAssets();
    refetchRequests();
  };

  const requestMutation = useMutation({
    mutationFn: async () => {
      await apiClient.post('/api/v1/assets/requests', {
        requestType: 'request',
        assetType: selectedCategoryId
          ? categories?.find((c) => c._id === selectedCategoryId)?.name
          : undefined,
        reason: assetName
          ? `${assetName}${reason ? ` - ${reason}` : ''}`
          : reason || undefined,
      });
    },
    onSuccess: () => {
      setRequestOpen(false);
      setSelectedCategoryId('');
      setAssetName('');
      setReason('');
      queryClient.invalidateQueries({ queryKey: ['assets', 'my', employeeId] });
      queryClient.invalidateQueries({ queryKey: ['assets', 'requests', employeeId] });
    },
  });

  const formatDate = (date?: string) =>
    date ? new Date(date).toLocaleDateString('en-US', { year: 'numeric', month: 'short', day: 'numeric' }) : '—';

  const { data: categories = [], isLoading: isLoadingCategories } = useAssetCategories();

  // Handle requestId from URL - show details modal for specific request
  useEffect(() => {
    if (requestId && requestsData?.data) {
      const request = requestsData.data.find((r) => r._id === requestId);
      if (request) {
        setSelectedRequest(request);
        setDetailsModalOpen(true);
      }
    }
  }, [requestId, requestsData]);

  if (isLoading) {
    return (
      <div className="p-4 flex justify-center">
        <Spinner size="md" />
      </div>
    );
  }

  if (isError) {
    return <ErrorState message={(error as Error)?.message || 'Failed to load assets.'} onRetry={() => refetch()} />;
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-gray-900">My assets</h2>
        <button
          onClick={() => setRequestOpen(true)}
          className="px-3 py-2 text-sm bg-primary-600 text-white rounded hover:bg-primary-700"
        >
          Request asset
        </button>
      </div>

      <InfoCard title="Assigned / requested assets">
        {(assignedAssetsData?.data.length === 0 && requestsData?.data.length === 0) ? (
          <div className="text-sm text-gray-500">No assets assigned or requested.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Asset</th>
                  <th className="px-4 py-2 text-left text-gray-600">Category</th>
                  <th className="px-4 py-2 text-left text-gray-600">Type</th>
                  <th className="px-4 py-2 text-left text-gray-600">Status</th>
                  <th className="px-4 py-2 text-left text-gray-600">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {/* Assigned assets */}
                {assignedAssetsData?.data.map((assignment) => {
                  const asset = assignment.assetId as any;
                  return (
                    <tr key={assignment._id}>
                      <td className="px-4 py-2 text-gray-800">
                        {asset?.name || '—'} {asset?.assetTag ? `(${asset.assetTag})` : ''}
                      </td>
                      <td className="px-4 py-2 text-gray-800">
                        {asset?.categoryId?.name || asset?.categoryId || '—'}
                      </td>
                      <td className="px-4 py-2 text-gray-800">Assigned</td>
                      <td className="px-4 py-2 text-gray-800">
                        <StatusBadge status="Assigned" variant="active" />
                      </td>
                      <td className="px-4 py-2 text-gray-800">{formatDate(assignment.assignedOn)}</td>
                    </tr>
                  );
                })}
                {/* Asset requests */}
                {requestsData?.data.map((request) => (
                  <tr 
                    key={request._id}
                    className={requestId === request._id ? 'bg-blue-50' : ''}
                    onClick={() => {
                      setSelectedRequest(request);
                      setDetailsModalOpen(true);
                    }}
                    style={{ cursor: 'pointer' }}
                  >
                    <td className="px-4 py-2 text-gray-800">
                      {request.assetId && typeof request.assetId === 'object'
                        ? `${(request.assetId as any).name || '—'} (${(request.assetId as any).assetTag || ''})`
                        : request.assetType || '—'}
                    </td>
                    <td className="px-4 py-2 text-gray-800">
                      {request.assetId && typeof request.assetId === 'object' && (request.assetId as any).categoryId
                        ? (request.assetId as any).categoryId.name || '—'
                        : request.assetType || '—'}
                    </td>
                    <td className="px-4 py-2 text-gray-800">Request</td>
                    <td className="px-4 py-2 text-gray-800">
                      <StatusBadge
                        status={request.status.charAt(0).toUpperCase() + request.status.slice(1)}
                        variant={
                          request.status === 'approved'
                            ? 'active'
                            : request.status === 'rejected'
                            ? 'error'
                            : 'warning'
                        }
                      />
                    </td>
                    <td className="px-4 py-2 text-gray-800">{formatDate(request.requestedDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </InfoCard>

      <Modal isOpen={requestOpen} onClose={() => setRequestOpen(false)} title="Request an asset">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category</label>
            <select
              value={selectedCategoryId}
              onChange={(e) => setSelectedCategoryId(e.target.value)}
              disabled={isLoadingCategories || !categories.length}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-50 disabled:text-gray-500"
            >
              <option value="">Select category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
            {!categories.length && !isLoadingCategories && (
              <p className="text-xs text-gray-500 mt-1">No asset categories configured. Please contact admin.</p>
            )}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requested item</label>
            <input
              type="text"
              value={assetName}
              onChange={(e) => setAssetName(e.target.value)}
              placeholder={'e.g., MacBook Pro, 24" Monitor'}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Describe why you need this asset"
            />
          </div>
          {requestMutation.isError && (
            <div className="text-sm text-red-600">
              {(requestMutation.error as Error)?.message || 'Failed to submit request.'}
            </div>
          )}
          <div className="flex justify-end gap-2">
            <button
              onClick={() => setRequestOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => requestMutation.mutate()}
              disabled={!selectedCategoryId || requestMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {requestMutation.isPending ? 'Submitting...' : 'Submit request'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Asset Request Details Modal */}
      <Modal 
        isOpen={detailsModalOpen} 
        onClose={() => {
          setDetailsModalOpen(false);
          setSelectedRequest(null);
          // Clean up URL parameter
          if (searchParams.get('requestId')) {
            searchParams.delete('requestId');
            setSearchParams(searchParams, { replace: true });
          }
        }} 
        title="Asset Request Details"
      >
        {selectedRequest && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Request Type</label>
                <p className="text-sm text-gray-900 capitalize">{selectedRequest.requestType || '—'}</p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
                <div>
                  <StatusBadge
                    status={selectedRequest.status.charAt(0).toUpperCase() + selectedRequest.status.slice(1)}
                    variant={
                      selectedRequest.status === 'approved'
                        ? 'active'
                        : selectedRequest.status === 'rejected'
                        ? 'error'
                        : 'warning'
                    }
                  />
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Requested Item</label>
                <p className="text-sm text-gray-900">
                  {selectedRequest.assetId && typeof selectedRequest.assetId === 'object'
                    ? `${(selectedRequest.assetId as any).name || '—'} ${(selectedRequest.assetId as any).assetTag ? `(${(selectedRequest.assetId as any).assetTag})` : ''}`
                    : selectedRequest.assetType || '—'}
                </p>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Requested Date</label>
                <p className="text-sm text-gray-900">{formatDate(selectedRequest.requestedDate)}</p>
              </div>
              {selectedRequest.reviewedDate && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Reviewed Date</label>
                  <p className="text-sm text-gray-900">{formatDate(selectedRequest.reviewedDate)}</p>
                </div>
              )}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Reason</label>
              <p className="text-sm text-gray-900 whitespace-pre-wrap">{selectedRequest.reason || '—'}</p>
            </div>
            {(selectedRequest as any).reviewNotes && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Review Notes</label>
                <p className="text-sm text-gray-900 whitespace-pre-wrap">{(selectedRequest as any).reviewNotes}</p>
              </div>
            )}
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setDetailsModalOpen(false);
                  setSelectedRequest(null);
                  // Clean up URL parameter
                  if (searchParams.get('requestId')) {
                    searchParams.delete('requestId');
                    setSearchParams(searchParams, { replace: true });
                  }
                }}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}


