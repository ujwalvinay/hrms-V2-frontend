import { useState, useMemo, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { clsx } from 'clsx';
import type { Asset, AssetCategory, AssetAssignment, AssetRequest, PaginatedResponse, AssetStatus } from '../../../shared/types/assets';
import type { Employee } from '../../../shared/types/employee';
import type { PaginationInfo } from '../../../shared/types/employee';

export default function AssetsInventoryPage() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [filters, setFilters] = useState({
    type: '',
    location: '',
    owner: '',
    status: 'all' as 'all' | AssetStatus,
    page: 1,
    limit: 20,
  });
  const [isAssignModalOpen, setIsAssignModalOpen] = useState(false);
  const [isReturnModalOpen, setIsReturnModalOpen] = useState(false);
  const [isAddAssetModalOpen, setIsAddAssetModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isAddCategoryModalOpen, setIsAddCategoryModalOpen] = useState(false);
  const [isApproveModalOpen, setIsApproveModalOpen] = useState(false);
  const [isRejectModalOpen, setIsRejectModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<AssetRequest | null>(null);
  const [approveData, setApproveData] = useState({ assetId: '', reviewNotes: '' });
  const [rejectData, setRejectData] = useState({ reviewNotes: '' });
  const [assignData, setAssignData] = useState({ employeeId: '', condition: 'Good condition' });
  const [returnData, setReturnData] = useState({ condition: 'Good condition', notes: '' });
  const [assetForm, setAssetForm] = useState({
    name: '',
    categoryId: '',
    assetTag: '',
    purchaseDate: '',
    cost: '',
    vendor: '',
    location: '',
    status: 'available' as AssetStatus,
    serialNumber: '',
    warrantyExpiry: '',
    notes: '',
  });
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    code: '',
    description: '',
  });
  const [importFile, setImportFile] = useState<File | null>(null);

  const canManageAssets = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('asset', 'manage');

  // Fetch categories
  const { data: categoriesData } = useQuery<Array<AssetCategory>>({
    queryKey: ['assets', 'categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Array<AssetCategory>>>('/api/v1/assets/categories');
      return response.data.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch employees for assignment
  const { data: employeesData } = useQuery({
    queryKey: ['employees', 'list'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/core/employees?limit=100');
      return response.data.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Fetch assets
  const {
    data: assetsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<Asset>>({
    queryKey: ['assets', 'items', filters],
    queryFn: async (): Promise<PaginatedResponse<Asset>> => {
      const params = new URLSearchParams();
      if (filters.status !== 'all') params.append('status', filters.status);
      if (filters.type) params.append('categoryId', filters.type);
      if (filters.location) params.append('location', filters.location);
      if (filters.owner) params.append('employeeId', filters.owner);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());

      const response = await apiClient.get<ApiResponse<Asset[]> & { pagination: PaginationInfo }>(
        `/api/v1/assets/items?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Asset[];
        pagination: PaginationInfo;
      };

      // Fetch assignments for each asset to get current assignment
      const assetsWithAssignments = await Promise.all(
        (responseData?.data || []).map(async (asset) => {
          try {
            const historyResponse = await apiClient.get<ApiResponse<AssetAssignment[]>>(
              `/api/v1/assets/items/${asset._id}/history`
            );
            const history = historyResponse.data.data || [];
            const activeAssignment = history.find((a: any) => !a.returnedOn);
            return { ...asset, currentAssignment: activeAssignment };
          } catch {
            return { ...asset, currentAssignment: null };
          }
        })
      );

      return {
        data: assetsWithAssignments,
        pagination: responseData?.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 },
      };
    },
    staleTime: 30 * 1000,
  });

  // Fetch selected asset details
  const { data: assetDetails } = useQuery<Asset>({
    queryKey: ['assets', 'item', selectedAsset?._id],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Asset>>(`/api/v1/assets/items/${selectedAsset!._id}`);
      return response.data.data;
    },
    enabled: !!selectedAsset?._id,
  });

  // Fetch asset history
  const { data: assetHistory } = useQuery<AssetAssignment[]>({
    queryKey: ['assets', 'item', selectedAsset?._id, 'history'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetAssignment[]>>(
        `/api/v1/assets/items/${selectedAsset!._id}/history`
      );
      return response.data.data || [];
    },
    enabled: !!selectedAsset?._id,
  });

  // Fetch asset requests
  const { data: assetRequestsData } = useQuery<PaginatedResponse<AssetRequest>>({
    queryKey: ['assets', 'requests'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetRequest[]> & { pagination: PaginationInfo }>(
        '/api/v1/assets/requests?limit=20'
      );
      return {
        data: response.data.data || [],
        pagination: response.data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 },
      };
    },
    staleTime: 30 * 1000,
  });

  // Handle requestId from URL query parameter (from notification click)
  useEffect(() => {
    const requestId = searchParams.get('requestId');
    if (requestId && assetRequestsData?.data) {
      const request = assetRequestsData.data.find((r) => r._id === requestId);
      if (request && request.status === 'pending') {
        setSelectedRequest(request);
        setIsApproveModalOpen(true);
        // Remove requestId from URL after opening modal
        searchParams.delete('requestId');
        setSearchParams(searchParams, { replace: true });
      }
    }
  }, [searchParams, assetRequestsData, setSearchParams]);

  // Fetch available assets for the selected request's category
  const { data: availableAssetsData } = useQuery<Asset[]>({
    queryKey: ['assets', 'available', selectedRequest?.assetType],
    queryFn: async () => {
      if (!selectedRequest?.assetType) return [];
      
      // Find category by name
      const category = categoriesData?.find((c) => c.name.toLowerCase() === selectedRequest.assetType?.toLowerCase());
      if (!category) return [];

      const response = await apiClient.get<ApiResponse<Asset[]>>(
        `/api/v1/assets/items?categoryId=${category._id}&status=available&limit=100`
      );
      return response.data.data || [];
    },
    enabled: !!selectedRequest && isApproveModalOpen,
  });

  // Approve asset request mutation
  const approveRequestMutation = useMutation({
    mutationFn: async (data: { assetId?: string; reviewNotes?: string }) => {
      await apiClient.post(`/api/v1/assets/requests/${selectedRequest!._id}/approve`, data);
    },
    onSuccess: () => {
      setIsApproveModalOpen(false);
      setSelectedRequest(null);
      setApproveData({ assetId: '', reviewNotes: '' });
      queryClient.invalidateQueries({ queryKey: ['assets', 'requests'] });
      queryClient.invalidateQueries({ queryKey: ['assets', 'items'] });
    },
  });

  // Reject asset request mutation
  const rejectRequestMutation = useMutation({
    mutationFn: async (reviewNotes: string) => {
      await apiClient.post(`/api/v1/assets/requests/${selectedRequest!._id}/reject`, { reviewNotes });
    },
    onSuccess: () => {
      setIsRejectModalOpen(false);
      setSelectedRequest(null);
      setRejectData({ reviewNotes: '' });
      queryClient.invalidateQueries({ queryKey: ['assets', 'requests'] });
    },
  });

  // Fetch recent asset activity
  const { data: recentActivity } = useQuery<AssetAssignment[]>({
    queryKey: ['assets', 'activities'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetAssignment[]>>('/api/v1/assets/activities?limit=5');
      return response.data.data || [];
    },
    staleTime: 30 * 1000,
  });

  // Assign asset mutation
  const assignMutation = useMutation({
    mutationFn: async (data: { assetId: string; employeeId: string; condition: string }) => {
      const response = await apiClient.post<ApiResponse<any>>('/api/v1/assets/assign', {
        assetId: data.assetId,
        employeeId: data.employeeId,
        conditionOnAssign: data.condition,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets', 'items'] });
      queryClient.invalidateQueries({ queryKey: ['assets', 'item', selectedAsset?._id] });
      setIsAssignModalOpen(false);
      setAssignData({ employeeId: '', condition: 'Good condition' });
      setSelectedAsset(null);
    },
  });

  // Return asset mutation
  const returnMutation = useMutation({
    mutationFn: async (data: { assignmentId: string; condition: string; notes?: string }) => {
      const response = await apiClient.post<ApiResponse<any>>('/api/v1/assets/return', {
        assignmentId: data.assignmentId,
        conditionOnReturn: data.condition,
        remarks: data.notes,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets', 'items'] });
      queryClient.invalidateQueries({ queryKey: ['assets', 'item', selectedAsset?._id] });
      setIsReturnModalOpen(false);
      setReturnData({ condition: 'Good condition', notes: '' });
      setSelectedAsset(null);
    },
  });

  // Create asset mutation
  const createAssetMutation = useMutation({
    mutationFn: async (data: typeof assetForm) => {
      const response = await apiClient.post<ApiResponse<Asset>>('/api/v1/assets/items', {
        name: data.name,
        categoryId: data.categoryId,
        assetTag: data.assetTag,
        purchaseDate: data.purchaseDate ? new Date(data.purchaseDate).toISOString() : undefined,
        cost: data.cost ? parseFloat(data.cost) : undefined,
        vendor: data.vendor || undefined,
        location: data.location || undefined,
        status: data.status,
        serialNumber: data.serialNumber || undefined,
        warrantyExpiry: data.warrantyExpiry ? new Date(data.warrantyExpiry).toISOString() : undefined,
        notes: data.notes || undefined,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['assets', 'items'] });
      setIsAddAssetModalOpen(false);
      setAssetForm({
        name: '',
        categoryId: '',
        assetTag: '',
        purchaseDate: '',
        cost: '',
        vendor: '',
        location: '',
        status: 'available',
        serialNumber: '',
        warrantyExpiry: '',
        notes: '',
      });
      window.alert('Asset created successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to create asset');
    },
  });

  // Import assets mutation
  const importAssetsMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      try {
        const response = await apiClient.post<ApiResponse<{ imported: number; failed: number; errors?: string[] }>>(
          '/api/v1/assets/import',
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
      queryClient.invalidateQueries({ queryKey: ['assets', 'items'] });
      setIsImportModalOpen(false);
      setImportFile(null);
      window.alert(
        `Import completed: ${result.imported} assets imported${result.failed > 0 ? `, ${result.failed} failed` : ''}`
      );
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to import assets');
    },
  });

  // Create category mutation
  const createCategoryMutation = useMutation({
    mutationFn: async (data: typeof categoryForm) => {
      const response = await apiClient.post<ApiResponse<AssetCategory>>('/api/v1/assets/categories', {
        name: data.name,
        code: data.code,
        description: data.description || undefined,
      });
      return response.data.data;
    },
    onSuccess: (newCategory) => {
      queryClient.invalidateQueries({ queryKey: ['assets', 'categories'] });
      setIsAddCategoryModalOpen(false);
      setCategoryForm({ name: '', code: '', description: '' });
      // Automatically select the newly created category
      setAssetForm({ ...assetForm, categoryId: newCategory._id });
      window.alert('Category created successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to create category');
    },
  });

  // Export assets function
  const handleExportAssets = () => {
    const assetsToExport = assetsData?.data || [];
    if (assetsToExport.length === 0) {
      window.alert('No assets to export');
      return;
    }

    // Create CSV headers
    const headers = [
      'Asset Tag',
      'Name',
      'Category',
      'Status',
      'Location',
      'Assigned To',
      'Purchase Date',
      'Cost',
      'Vendor',
      'Serial Number',
      'Warranty Expiry',
    ];
    const rows = assetsToExport.map((asset: Asset & { currentAssignment?: AssetAssignment | null }) => [
      asset.assetTag,
      asset.name,
      getCategoryName(asset),
      asset.status,
      asset.location || '',
      getAssignedEmployee(asset),
      asset.purchaseDate || '',
      asset.cost?.toString() || '',
      asset.vendor || '',
      (asset as any).serialNumber || '',
      asset.warrantyExpiry || '',
    ]);

    // Combine headers and rows
    const csvContent = [headers, ...rows].map((row) => row.map((cell) => `"${cell}"`).join(',')).join('\n');

    // Create blob and download
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `assets-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const assets = assetsData?.data || [];
  const pagination = assetsData?.pagination;
  const categories = categoriesData || [];

  // Calculate KPIs - need to get totals from pagination, not just current page
  const kpis = useMemo(() => {
    // For accurate counts, we'd need separate endpoint, but use current page data as approximation
    const totalAssets = pagination?.total || assets.length;
    const allocated = assets.filter((a: any) => a.status === 'assigned' && a.currentAssignment).length;
    const allocatedEmployees = new Set(
      assets.filter((a: any) => a.status === 'assigned' && a.currentAssignment).map((a: any) => 
        typeof a.currentAssignment?.employeeId === 'object' 
          ? a.currentAssignment.employeeId._id 
          : a.currentAssignment?.employeeId
      )
    ).size;
    const available = assets.filter((a: any) => a.status === 'available').length;
    const repairLost = assets.filter((a: any) => a.status === 'maintenance' || a.status === 'lost').length;

    return {
      totalAssets,
      allocated,
      allocatedEmployees,
      available,
      repairLost,
    };
  }, [assets, pagination]);

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getCategoryName = (asset: Asset) => {
    if (typeof asset.categoryId === 'object' && asset.categoryId !== null) {
      return asset.categoryId.name;
    }
    return 'N/A';
  };

  const getAssignedEmployee = (asset: Asset & { currentAssignment?: AssetAssignment | null }) => {
    if (asset.currentAssignment && typeof asset.currentAssignment.employeeId === 'object') {
      return `${asset.currentAssignment.employeeId.firstName} ${asset.currentAssignment.employeeId.lastName}`;
    }
    return '-';
  };

  const getStatusBadgeVariant = (status: AssetStatus) => {
    if (status === 'assigned') return 'active' as const;
    if (status === 'available') return 'info' as const;
    if (status === 'maintenance' || status === 'lost') return 'warning' as const;
    return 'info' as const;
  };

  const handleRowClick = (asset: Asset) => {
    setSelectedAsset(asset);
  };

  const handleAssign = () => {
    if (!selectedAsset || !assignData.employeeId) return;
    assignMutation.mutate({
      assetId: selectedAsset._id,
      employeeId: assignData.employeeId,
      condition: assignData.condition,
    });
  };

  const handleReturn = () => {
    if (!selectedAsset || !assetHistory) return;
    const activeAssignment = assetHistory.find((a) => !a.returnedOn);
    if (!activeAssignment?._id) return;
    returnMutation.mutate({
      assignmentId: activeAssignment._id,
      condition: returnData.condition,
      notes: returnData.notes,
    });
  };

  const columns = [
    {
      header: 'Asset code',
      accessor: (asset: Asset) => (
        <span className="text-sm font-medium text-gray-900">{asset.assetTag}</span>
      ),
    },
    {
      header: 'Type',
      accessor: (asset: Asset) => <span className="text-sm text-gray-700">{getCategoryName(asset)}</span>,
    },
    {
      header: 'Model / spec',
      accessor: (asset: Asset) => <span className="text-sm text-gray-700">{asset.name}</span>,
    },
    {
      header: 'Assigned to',
      accessor: (asset: Asset & { currentAssignment?: AssetAssignment | null }) => (
        <span className="text-sm text-gray-700">{getAssignedEmployee(asset)}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (asset: Asset) => (
        <StatusBadge
          status={asset.status.charAt(0).toUpperCase() + asset.status.slice(1)}
          variant={getStatusBadgeVariant(asset.status)}
        />
      ),
    },
    {
      header: 'Location',
      accessor: (asset: Asset) => <span className="text-sm text-gray-700">{asset.location || 'N/A'}</span>,
    },
    {
      header: 'Purchased on',
      accessor: (asset: Asset) => <span className="text-sm text-gray-600">{formatDate(asset.purchaseDate)}</span>,
    },
    {
      header: 'Actions',
      accessor: (asset: Asset) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleRowClick(asset);
          }}
          className="px-3 py-1 text-xs font-medium border border-gray-300 rounded text-gray-700 hover:bg-gray-50"
        >
          {asset.status === 'available' ? 'Allocate' : 'View details'}
        </button>
      ),
    },
  ];

  if (isError) {
    return (
      <PageShell title="Asset management.">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load assets'} onRetry={() => refetch()} />
        </div>
      </PageShell>
    );
  }

  const activeAsset = selectedAsset || assetDetails;
  const activeAssignment = assetHistory?.find((a) => !a.returnedOn);

  return (
    <PageShell title="Asset management.">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Asset management.</h1>
              <p className="text-sm text-gray-600 mt-1">Track company assets, allocations, and employee requests.</p>
            </div>
            <div className="flex items-center gap-3">
              {canManageAssets && (
                <>
                  <button
                    onClick={() => setIsImportModalOpen(true)}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Import assets
                  </button>
                  <button
                    onClick={handleExportAssets}
                    className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                  >
                    Export
                  </button>
                  <button
                    onClick={() => setIsAddAssetModalOpen(true)}
                    className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
                  >
                    + Add asset
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Filters & Views */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Filters & views.</h2>
              <p className="text-sm text-gray-600 mt-1">Filter by status, type, owner, and location.</p>
            </div>
            <button
              onClick={() =>
                setFilters({
                  type: '',
                  location: '',
                  owner: '',
                  status: 'all',
                  page: 1,
                  limit: 20,
                })
              }
              className="text-sm text-gray-600 hover:text-gray-900 font-medium transition-colors"
            >
              Reset filters
            </button>
          </div>

          {/* Filter Pills */}
          <div className="flex gap-2 mb-4">
            {[
              { value: 'all', label: 'All assets' },
              { value: 'assigned', label: 'Allocated' },
              { value: 'available', label: 'Available' },
              { value: 'maintenance', label: 'Repair / Lost' },
            ].map(({ value, label }) => (
              <button
                key={value}
                onClick={() =>
                  setFilters((prev) => ({
                    ...prev,
                    status: value === 'all' ? 'all' : (value as AssetStatus),
                    page: 1,
                  }))
                }
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  (filters.status === value || (value === 'all' && filters.status === 'all'))
                    ? 'bg-primary-600 text-white'
                    : 'border border-gray-300 text-gray-700 hover:bg-gray-50'
                )}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Filter Dropdowns */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              placeholder="Type"
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={categories.find(c => c._id === filters.type)?.name || ''}
              onChange={(e) => {
                const category = categories.find(c => c.name.toLowerCase().includes(e.target.value.toLowerCase()));
                setFilters((prev) => ({ ...prev, type: category?._id || '', page: 1 }));
              }}
              list="type-options"
            />
            <datalist id="type-options">
              {categories.map((cat) => (
                <option key={cat._id} value={cat.name} />
              ))}
            </datalist>

            <select
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={filters.location}
              onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value, page: 1 }))}
            >
              <option value="">Location</option>
              {/* Location options would come from API */}
            </select>

            <select
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={filters.owner}
              onChange={(e) => setFilters((prev) => ({ ...prev, owner: e.target.value, page: 1 }))}
            >
              <option value="">Owner</option>
              {employeesData?.map((emp: any) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName}
                </option>
              ))}
            </select>

            <select
              className="px-3 py-2 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              value={filters.status}
              onChange={(e) => setFilters((prev) => ({ ...prev, status: e.target.value as any, page: 1 }))}
            >
              <option value="all">Status</option>
              <option value="available">Available</option>
              <option value="assigned">Allocated</option>
              <option value="maintenance">Repair / Lost</option>
              <option value="lost">Lost</option>
            </select>
          </div>
        </div>

        {/* KPI Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-600 mb-2">Total assets</h3>
            <p className="text-2xl font-bold text-gray-900 mb-1">{kpis.totalAssets}</p>
            <p className="text-sm text-gray-600">across all categories.</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-600 mb-2">Allocated</h3>
            <p className="text-2xl font-bold text-green-600 mb-1">{kpis.allocated}</p>
            <p className="text-sm text-gray-600">to {kpis.allocatedEmployees} employees.</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-600 mb-2">Available in stock</h3>
            <p className="text-2xl font-bold text-blue-600 mb-1">{kpis.available}</p>
            <p className="text-sm text-gray-600">ready to allocate.</p>
          </div>
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
            <h3 className="text-sm font-medium text-gray-600 mb-2">In repair / lost</h3>
            <p className="text-2xl font-bold text-orange-600 mb-1">{kpis.repairLost}</p>
            <p className="text-sm text-gray-600">needs follow-up.</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          {/* Main Content Area */}
          <div className="lg:col-span-3 space-y-6">
            {/* Asset Inventory Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Asset inventory.</h3>
                  <p className="text-sm text-gray-600 mt-1">Full list of hardware and other assets.</p>
                </div>
                <div className="text-sm text-gray-600">
                  {pagination?.total || 0} assets | Bulk actions: allocate, mark returned, change status
                </div>
              </div>
              {isLoading ? (
                <div className="p-12 flex justify-center">
                  <Spinner size="lg" />
                </div>
              ) : (
                <>
                  <DataTable
                    columns={columns}
                    data={assets}
                    onRowClick={handleRowClick}
                    emptyMessage="No assets found"
                  />
                  {pagination && pagination.totalPages > 1 && (
                    <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                      <div className="text-sm text-gray-700">
                        Showing {((pagination.page - 1) * pagination.limit) + 1}-
                        {Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                      </div>
                      <div className="flex gap-2">
                        <button
                          onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                          disabled={pagination.page === 1}
                          className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                        >
                          Previous
                        </button>
                        <button
                          onClick={() => setFilters((prev) => ({ ...prev, page: prev.page + 1 }))}
                          disabled={pagination.page >= pagination.totalPages}
                          className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                        >
                          Next
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Employee Asset Requests Table */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200">
              <div className="p-6 border-b border-gray-200 flex items-center justify-between">
                <div>
                  <h3 className="text-lg font-semibold text-gray-900">Employee asset requests.</h3>
                  <p className="text-sm text-gray-600 mt-1">Approve or reject new requests and returns.</p>
                </div>
              </div>
              {assetRequestsData?.data && assetRequestsData.data.length > 0 ? (
                <div className="overflow-x-auto">
                  <table className="w-full">
                    <thead className="bg-gray-50 border-b border-gray-200">
                      <tr>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Employee name
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Asset type
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Request date
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Status
                        </th>
                        <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                          Actions
                        </th>
                      </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                      {assetRequestsData.data.map((request: AssetRequest & { employeeId?: Employee | string }) => {
                        const employee: Employee | null = typeof request.employeeId === 'object' && request.employeeId && 'firstName' in request.employeeId ? request.employeeId as Employee : null;
                        return (
                        <tr key={request._id} className="hover:bg-gray-50">
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                            {employee
                              ? `${employee.firstName} ${employee.lastName}`
                              : 'Employee'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-700">
                            {request.assetType || 'N/A'}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                            {formatDate(request.requestedDate)}
                          </td>
                          <td className="px-6 py-4 whitespace-nowrap">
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
                          <td className="px-6 py-4 whitespace-nowrap text-sm">
                            {request.status === 'pending' ? (
                              <div className="flex gap-2">
                                <button
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setIsApproveModalOpen(true);
                                  }}
                                  className="text-primary-600 hover:text-primary-700 font-medium"
                                >
                                  Approve
                                </button>
                                <button
                                  onClick={() => {
                                    setSelectedRequest(request);
                                    setIsRejectModalOpen(true);
                                  }}
                                  className="text-red-600 hover:text-red-700 font-medium"
                                >
                                  Reject
                                </button>
                              </div>
                            ) : (
                              <span className="text-gray-400 text-sm">No actions</span>
                            )}
                          </td>
                        </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              ) : (
                <div className="p-12 text-center">
                  <p className="text-gray-600">No asset requests at the moment.</p>
                  <p className="text-sm text-gray-500 mt-2">Employee asset requests will appear here.</p>
                </div>
              )}
            </div>
          </div>

          {/* Right Sidebar */}
          <div className="lg:col-span-1 space-y-6">
            {/* Quick Actions */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Quick actions.</h3>
              <div className="space-y-2">
                <button
                  onClick={() => navigate('/admin/assets/requests')}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded transition-colors"
                >
                  Request new asset
                </button>
                <button
                  onClick={() => {
                    if (selectedAsset && selectedAsset.status === 'assigned') {
                      if (activeAssignment) {
                        setIsReturnModalOpen(true);
                      }
                    }
                  }}
                  disabled={!selectedAsset || selectedAsset?.status !== 'assigned'}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  Mark as returned
                </button>
                <button
                  onClick={() => {
                    // TODO: Implement report lost/damaged
                  }}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded transition-colors"
                >
                  Report lost / damaged
                </button>
                <button
                  onClick={() => {
                    if (activeAssignment && typeof activeAssignment.employeeId === 'object') {
                      navigate(`/admin/employees/${activeAssignment.employeeId._id}`);
                    }
                  }}
                  disabled={!activeAssignment}
                  className="w-full text-left px-3 py-2 text-sm text-gray-700 hover:bg-gray-50 rounded transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  View employee asset history
                </button>
              </div>
            </div>

            {/* Recent Asset Activity */}
            <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6">
              <h3 className="text-lg font-semibold text-gray-900 mb-4">Recent asset activity.</h3>
              {recentActivity && recentActivity.length > 0 ? (
                <div className="space-y-4">
                  <p className="text-xs text-gray-500 mb-3">Last 5 changes across all assets</p>
                  {recentActivity.map((assignment: AssetAssignment) => (
                    <div key={assignment._id} className="border-l-2 border-gray-200 pl-3 pb-3 last:pb-0">
                      <p className="text-xs text-gray-600 mb-1">
                        {assignment.returnedOn ? 'Returned' : 'Allocated'} to{' '}
                        {typeof assignment.employeeId === 'object'
                          ? `${assignment.employeeId.firstName} ${assignment.employeeId.lastName}`
                          : 'Employee'}
                      </p>
                      <p className="text-xs text-gray-500">
                        {formatDate(assignment.assignedOn)}
                        {assignment.returnedOn && ` • Returned ${formatDate(assignment.returnedOn)}`}
                      </p>
                      {typeof assignment.assetId === 'object' && (
                        <p className="text-xs text-gray-400 mt-1">
                          Asset: {assignment.assetId.name || assignment.assetId.assetTag}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              ) : (
                <div>
                  <p className="text-xs text-gray-500 mb-3">Recent asset activity</p>
                  <p className="text-sm text-gray-600">No recent activity to display.</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Asset Details Modal */}
      <Modal
        isOpen={!!selectedAsset}
        onClose={() => {
          setSelectedAsset(null);
        }}
        title={`Asset Details: ${activeAsset?.assetTag || ''}`}
        size="xl"
      >
        {activeAsset && (
          <div className="space-y-6">
            {/* Asset Information */}
            <div className="grid grid-cols-2 gap-6">
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Asset Information</h4>
                <KeyValueList
                  items={[
                    { label: 'Asset code', value: activeAsset.assetTag },
                    { label: 'Type', value: getCategoryName(activeAsset) },
                    { label: 'Model / Spec', value: activeAsset.name },
                    {
                      label: 'Status',
                      value: (
                        <StatusBadge
                          status={activeAsset.status.charAt(0).toUpperCase() + activeAsset.status.slice(1)}
                          variant={getStatusBadgeVariant(activeAsset.status)}
                        />
                      ),
                    },
                    { label: 'Location', value: activeAsset.location || 'N/A' },
                    { label: 'Vendor', value: activeAsset.vendor || 'N/A' },
                  ]}
                />
              </div>

              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Assignment & Dates</h4>
                <KeyValueList
                  items={[
                    {
                      label: 'Assigned to',
                      value:
                        activeAssignment && typeof activeAssignment.employeeId === 'object'
                          ? `${activeAssignment.employeeId.firstName} ${activeAssignment.employeeId.lastName} - ${activeAssignment.employeeId.employeeCode}`
                          : 'Unassigned',
                    },
                    {
                      label: 'Assigned date',
                      value: activeAssignment ? formatDate(activeAssignment.assignedOn) : 'N/A',
                    },
                    { label: 'Purchase date', value: formatDate(activeAsset.purchaseDate) },
                    {
                      label: 'Warranty expiry',
                      value: activeAsset.warrantyExpiry ? formatDate(activeAsset.warrantyExpiry) : 'N/A',
                    },
                    { label: 'Cost', value: activeAsset.cost ? `₹${activeAsset.cost.toLocaleString()}` : 'N/A' },
                  ]}
                />
              </div>
            </div>

            {/* Notes */}
            {activeAsset.notes && (
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Notes</h4>
                <p className="text-sm text-gray-700 whitespace-pre-wrap">{activeAsset.notes}</p>
              </div>
            )}

            {/* Recent Activity */}
            {assetHistory && assetHistory.length > 0 && (
              <div className="bg-white rounded-lg border border-gray-200 p-6">
                <h4 className="text-lg font-semibold text-gray-900 mb-4">Asset History</h4>
                <div className="space-y-3">
                  {assetHistory.map((assignment: AssetAssignment) => (
                    <div key={assignment._id} className="border-l-2 border-gray-200 pl-4 pb-4 last:pb-0">
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-sm font-medium text-gray-900">
                          {assignment.returnedOn ? 'Returned' : 'Allocated'} to{' '}
                          {typeof assignment.employeeId === 'object'
                            ? `${assignment.employeeId.firstName} ${assignment.employeeId.lastName}`
                            : 'Employee'}
                        </span>
                        <span className="text-xs text-gray-500">{formatDate(assignment.assignedOn)}</span>
                      </div>
                      {assignment.returnedOn && (
                        <p className="text-xs text-gray-500">Returned: {formatDate(assignment.returnedOn)}</p>
                      )}
                      {assignment.remarks && (
                        <p className="text-xs text-gray-600 mt-1">{assignment.remarks}</p>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center gap-3 pt-4 border-t border-gray-200">
              <button
                onClick={() => {
                  if (activeAsset.status === 'available') {
                    setIsAssignModalOpen(true);
                  } else if (activeAsset.status === 'assigned' && activeAssignment) {
                    setIsReturnModalOpen(true);
                  }
                }}
                disabled={
                  (activeAsset.status !== 'available' && activeAsset.status !== 'assigned') ||
                  (activeAsset.status === 'assigned' && !activeAssignment)
                }
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {activeAsset.status === 'available' ? 'Assign to Employee' : 'Mark as Returned'}
              </button>
              <button
                onClick={() => {
                  // TODO: Implement edit asset
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Edit Details
              </button>
              {activeAssignment && typeof activeAssignment.employeeId === 'object' && activeAssignment.employeeId && (
                <button
                  onClick={() => navigate(`/admin/employees/${typeof activeAssignment.employeeId === 'object' && '_id' in activeAssignment.employeeId ? activeAssignment.employeeId._id : ''}`)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  View Employee
                </button>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Assign Modal */}
      <Modal isOpen={isAssignModalOpen} onClose={() => setIsAssignModalOpen(false)} title="Assign Asset">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Employee *</label>
            <select
              value={assignData.employeeId}
              onChange={(e) => setAssignData((prev) => ({ ...prev, employeeId: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            >
              <option value="">Select employee</option>
              {employeesData?.map((emp: any) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName} - {emp.employeeCode}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Condition *</label>
            <select
              value={assignData.condition}
              onChange={(e) => setAssignData((prev) => ({ ...prev, condition: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            >
              <option value="Good condition">Good condition</option>
              <option value="Fair condition">Fair condition</option>
              <option value="New">New</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsAssignModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleAssign}
              disabled={!assignData.employeeId || assignMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {assignMutation.isPending ? 'Assigning...' : 'Assign Asset'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Return Modal */}
      <Modal isOpen={isReturnModalOpen} onClose={() => setIsReturnModalOpen(false)} title="Return Asset">
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Condition on Return *</label>
            <select
              value={returnData.condition}
              onChange={(e) => setReturnData((prev) => ({ ...prev, condition: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              required
            >
              <option value="Good condition">Good condition</option>
              <option value="Fair condition">Fair condition</option>
              <option value="Damaged">Damaged</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={returnData.notes}
              onChange={(e) => setReturnData((prev) => ({ ...prev, notes: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="Add return notes..."
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => setIsReturnModalOpen(false)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleReturn}
              disabled={returnMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium disabled:opacity-50 transition-colors"
            >
              {returnMutation.isPending ? 'Returning...' : 'Return Asset'}
            </button>
          </div>
          </div>
        </Modal>

      {/* Add Asset Modal */}
      <Modal
        isOpen={isAddAssetModalOpen}
        onClose={() => setIsAddAssetModalOpen(false)}
        title="Add New Asset"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Asset Name *</label>
            <input
              type="text"
              value={assetForm.name}
              onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., MacBook Pro 16"
              required
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Asset Code/Tag *</label>
              <input
                type="text"
                value={assetForm.assetTag}
                onChange={(e) => setAssetForm({ ...assetForm, assetTag: e.target.value.toUpperCase() })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="e.g., ASSET-001"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
              <div className="flex gap-2">
                <select
                  value={assetForm.categoryId}
                  onChange={(e) => setAssetForm({ ...assetForm, categoryId: e.target.value })}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  required
                >
                  <option value="">Select Category</option>
                  {categories.map((cat) => (
                    <option key={cat._id} value={cat._id}>
                      {cat.name}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() => setIsAddCategoryModalOpen(true)}
                  className="px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 text-gray-700 whitespace-nowrap"
                  title="Add new category"
                >
                  + New
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Purchase Date</label>
              <input
                type="date"
                value={assetForm.purchaseDate}
                onChange={(e) => setAssetForm({ ...assetForm, purchaseDate: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cost</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={assetForm.cost}
                onChange={(e) => setAssetForm({ ...assetForm, cost: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="0.00"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Vendor</label>
              <input
                type="text"
                value={assetForm.vendor}
                onChange={(e) => setAssetForm({ ...assetForm, vendor: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="Vendor name"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
              <input
                type="text"
                value={assetForm.location}
                onChange={(e) => setAssetForm({ ...assetForm, location: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="e.g., Office, Warehouse"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Serial Number</label>
              <input
                type="text"
                value={assetForm.serialNumber}
                onChange={(e) => setAssetForm({ ...assetForm, serialNumber: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                placeholder="Serial number"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Warranty Expiry</label>
              <input
                type="date"
                value={assetForm.warrantyExpiry}
                onChange={(e) => setAssetForm({ ...assetForm, warrantyExpiry: e.target.value })}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status *</label>
            <select
              value={assetForm.status}
              onChange={(e) => setAssetForm({ ...assetForm, status: e.target.value as AssetStatus })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="available">Available</option>
              <option value="assigned">Assigned</option>
              <option value="maintenance">Maintenance</option>
              <option value="lost">Lost</option>
              <option value="retired">Retired</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Notes</label>
            <textarea
              value={assetForm.notes}
              onChange={(e) => setAssetForm({ ...assetForm, notes: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Additional notes..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsAddAssetModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createAssetMutation.mutate(assetForm)}
              disabled={!assetForm.name || !assetForm.assetTag || !assetForm.categoryId || createAssetMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createAssetMutation.isPending ? 'Creating...' : 'Create Asset'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Import Assets Modal */}
      <Modal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        title="Import Assets"
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600 mb-3">
              Download the sample CSV template, fill it with asset data, and upload it here.
            </p>
            <a
              href="/sample-assets-import.csv"
              download="sample-assets-import.csv"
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
                  importAssetsMutation.mutate(importFile);
                } else {
                  window.alert('Please select a file to import');
                }
              }}
              disabled={!importFile || importAssetsMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {importAssetsMutation.isPending ? 'Importing...' : 'Import Assets'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Category Modal */}
      <Modal
        isOpen={isAddCategoryModalOpen}
        onClose={() => {
          setIsAddCategoryModalOpen(false);
          setCategoryForm({ name: '', code: '', description: '' });
        }}
        title="Add New Asset Category"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category Name *</label>
            <input
              type="text"
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Laptops, Furniture, Equipment"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category Code *</label>
            <input
              type="text"
              value={categoryForm.code}
              onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., LAPTOP, FURN, EQPT"
              required
            />
            <p className="text-xs text-gray-500 mt-1">Code will be automatically converted to uppercase</p>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={categoryForm.description}
              onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Optional description for this category..."
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setIsAddCategoryModalOpen(false);
                setCategoryForm({ name: '', code: '', description: '' });
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createCategoryMutation.mutate(categoryForm)}
              disabled={!categoryForm.name || !categoryForm.code || createCategoryMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createCategoryMutation.isPending ? 'Creating...' : 'Create Category'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Approve Asset Request Modal */}
      <Modal
        isOpen={isApproveModalOpen}
        onClose={() => {
          setIsApproveModalOpen(false);
          setSelectedRequest(null);
          setApproveData({ assetId: '', reviewNotes: '' });
        }}
        title="Approve Asset Request"
      >
        <div className="space-y-4">
          {selectedRequest && (
            <>
              <div className="bg-gray-50 p-3 rounded-md">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Employee:</span>{' '}
                  {(() => {
                    const emp: Employee | null = typeof selectedRequest.employeeId === 'object' && selectedRequest.employeeId && 'firstName' in selectedRequest.employeeId ? selectedRequest.employeeId as Employee : null;
                    return emp ? `${emp.firstName} ${emp.lastName}` : 'Employee';
                  })()}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="font-medium">Requested:</span> {selectedRequest.assetType || 'N/A'}
                </p>
                {selectedRequest.reason && (
                  <p className="text-sm text-gray-600 mt-1">
                    <span className="font-medium">Reason:</span> {selectedRequest.reason}
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Select Asset <span className="text-gray-500">(optional)</span>
                </label>
                <select
                  value={approveData.assetId}
                  onChange={(e) => setApproveData((prev) => ({ ...prev, assetId: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                >
                  <option value="">No specific asset (approve request only)</option>
                  {availableAssetsData?.map((asset) => (
                    <option key={asset._id} value={asset._id}>
                      {asset.name} ({asset.assetTag}) - {asset.status}
                    </option>
                  ))}
                </select>
                {availableAssetsData && availableAssetsData.length === 0 && (
                  <p className="text-xs text-gray-500 mt-1">
                    No available assets in this category. You can still approve the request without assigning an asset.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Notes (optional)</label>
                <textarea
                  value={approveData.reviewNotes}
                  onChange={(e) => setApproveData((prev) => ({ ...prev, reviewNotes: e.target.value }))}
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Add any notes about this approval"
                />
              </div>

              {approveRequestMutation.isError && (
                <div className="text-sm text-red-600">
                  {(approveRequestMutation.error as Error)?.message || 'Failed to approve request.'}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsApproveModalOpen(false);
                    setSelectedRequest(null);
                    setApproveData({ assetId: '', reviewNotes: '' });
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    approveRequestMutation.mutate({
                      assetId: approveData.assetId || undefined,
                      reviewNotes: approveData.reviewNotes || undefined,
                    });
                  }}
                  disabled={approveRequestMutation.isPending}
                  className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
                >
                  {approveRequestMutation.isPending ? 'Approving...' : 'Approve Request'}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>

      {/* Reject Asset Request Modal */}
      <Modal
        isOpen={isRejectModalOpen}
        onClose={() => {
          setIsRejectModalOpen(false);
          setSelectedRequest(null);
          setRejectData({ reviewNotes: '' });
        }}
        title="Reject Asset Request"
      >
        <div className="space-y-4">
          {selectedRequest && (
            <>
              <div className="bg-gray-50 p-3 rounded-md">
                <p className="text-sm text-gray-600">
                  <span className="font-medium">Employee:</span>{' '}
                  {(() => {
                    const emp: Employee | null = typeof selectedRequest.employeeId === 'object' && selectedRequest.employeeId && 'firstName' in selectedRequest.employeeId ? selectedRequest.employeeId as Employee : null;
                    return emp ? `${emp.firstName} ${emp.lastName}` : 'Employee';
                  })()}
                </p>
                <p className="text-sm text-gray-600 mt-1">
                  <span className="font-medium">Requested:</span> {selectedRequest.assetType || 'N/A'}
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  Rejection Reason <span className="text-red-500">*</span>
                </label>
                <textarea
                  value={rejectData.reviewNotes}
                  onChange={(e) => setRejectData((prev) => ({ ...prev, reviewNotes: e.target.value }))}
                  rows={4}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-primary-500"
                  placeholder="Please provide a reason for rejecting this request"
                  required
                />
              </div>

              {rejectRequestMutation.isError && (
                <div className="text-sm text-red-600">
                  {(rejectRequestMutation.error as Error)?.message || 'Failed to reject request.'}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  onClick={() => {
                    setIsRejectModalOpen(false);
                    setSelectedRequest(null);
                    setRejectData({ reviewNotes: '' });
                  }}
                  className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  onClick={() => {
                    if (!rejectData.reviewNotes.trim()) {
                      window.alert('Please provide a rejection reason');
                      return;
                    }
                    rejectRequestMutation.mutate(rejectData.reviewNotes);
                  }}
                  disabled={!rejectData.reviewNotes.trim() || rejectRequestMutation.isPending}
                  className="px-4 py-2 text-sm bg-red-600 text-white rounded-md hover:bg-red-700 disabled:opacity-50"
                >
                  {rejectRequestMutation.isPending ? 'Rejecting...' : 'Reject Request'}
                </button>
              </div>
            </>
          )}
        </div>
      </Modal>
    </PageShell>
  );
}
