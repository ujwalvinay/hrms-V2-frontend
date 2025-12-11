import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import type { LeaveType } from '../../../shared/types/leave';
import { usePermissions } from '../../../shared/hooks/usePermissions';

export default function LeaveSettingsPage() {
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [editingLeaveType, setEditingLeaveType] = useState<LeaveType | null>(null);
  const [formData, setFormData] = useState({
    daysPerYear: '',
    canCarryForward: false,
    carryForwardCap: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const canManageLeaveSettings =
    hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR']) || can('leave', 'manage') || can('settings', 'manage');

  // Fetch leave types
  const {
    data: leaveTypes,
    isLoading,
    isError,
    error,
  } = useQuery<LeaveType[]>({
    queryKey: ['leave-types', 'all'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<LeaveType[]>>('/api/v1/leave/types?limit=100');
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
  });

  // Update leave type mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: Partial<LeaveType> }) => {
      const response = await apiClient.patch<ApiResponse<LeaveType>>(`/api/v1/leave/types/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['leave-types'] });
      setIsEditModalOpen(false);
      setEditingLeaveType(null);
      resetForm();
    },
  });

  const resetForm = () => {
    setFormData({
      daysPerYear: '',
      canCarryForward: false,
      carryForwardCap: '',
    });
    setErrors({});
  };

  const handleEdit = (leaveType: LeaveType) => {
    setEditingLeaveType(leaveType);
    setFormData({
      daysPerYear: leaveType.daysPerYear?.toString() || '',
      canCarryForward: !!leaveType.maxCarryForward,
      carryForwardCap: leaveType.maxCarryForward?.toString() || '',
    });
    setIsEditModalOpen(true);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.daysPerYear || parseFloat(formData.daysPerYear) < 0) {
      newErrors.daysPerYear = 'Entitlement days per year must be a positive number';
    }
    if (formData.canCarryForward && (!formData.carryForwardCap || parseFloat(formData.carryForwardCap) < 0)) {
      newErrors.carryForwardCap = 'Carry-forward cap must be a positive number';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validateForm() || !editingLeaveType) return;

    const updateData: any = {
      daysPerYear: parseFloat(formData.daysPerYear),
    };

    if (formData.canCarryForward) {
      updateData.maxCarryForward = parseFloat(formData.carryForwardCap);
    } else {
      updateData.maxCarryForward = null;
    }

    updateMutation.mutate({ id: editingLeaveType._id, data: updateData });
  };

  const columns = [
    {
      header: 'Name',
      accessor: (type: LeaveType) => (
        <div>
          <div className="text-sm font-medium text-gray-900">{type.name}</div>
          <div className="text-xs text-gray-500">{type.code}</div>
        </div>
      ),
    },
    {
      header: 'Entitlement Days/Year',
      accessor: (type: LeaveType) => (
        <span className="text-sm">{type.daysPerYear ?? 'Not set'}</span>
      ),
    },
    {
      header: 'Can Carry Forward',
      accessor: (type: LeaveType) => (
        <span className="text-sm">{type.maxCarryForward !== null && type.maxCarryForward !== undefined ? 'Yes' : 'No'}</span>
      ),
    },
    {
      header: 'Carry-Forward Cap',
      accessor: (type: LeaveType) => (
        <span className="text-sm">{type.maxCarryForward ?? '-'}</span>
      ),
    },
    {
      header: 'Status',
      accessor: (type: LeaveType) => (
        <span className={`text-xs px-2 py-1 rounded-full ${type.status === 'active' ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-800'}`}>
          {type.status}
        </span>
      ),
    },
    {
      header: 'Actions',
      accessor: (type: LeaveType) => (
        <button
          onClick={() => handleEdit(type)}
          disabled={!canManageLeaveSettings}
          className="text-sm text-primary-600 hover:text-primary-800 font-medium disabled:opacity-50 disabled:cursor-not-allowed"
        >
          Edit
        </button>
      ),
    },
  ];

  if (isLoading) {
    return (
      <PageShell title="Leave Settings">
        <div className="p-6">
          <div className="flex justify-center items-center h-64">
            <Spinner size="lg" />
          </div>
        </div>
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Leave Settings">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load leave types'} />
        </div>
      </PageShell>
    );
  }

  if (!canManageLeaveSettings) {
    return (
      <PageShell title="Leave Settings">
        <div className="p-6">
          <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-4">
            <p className="text-sm text-yellow-800">
              You don't have permission to manage leave settings. Please contact your administrator.
            </p>
          </div>
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Leave Settings">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Leave Type Configuration</h1>
          <p className="text-sm text-gray-600">
            Configure entitlement days per year and carry-forward settings for each leave type.
          </p>
        </div>

        {/* Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          <DataTable columns={columns} data={leaveTypes || []} emptyMessage="No leave types found" />
        </div>
      </div>

      {/* Edit Modal */}
      <Modal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setEditingLeaveType(null);
          resetForm();
        }}
        title={`Edit Leave Type: ${editingLeaveType?.name || ''}`}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Entitlement Days per Year <span className="text-red-500">*</span>
            </label>
            <input
              type="number"
              min="0"
              step="0.5"
              value={formData.daysPerYear}
              onChange={(e) => setFormData((prev) => ({ ...prev, daysPerYear: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              placeholder="e.g., 15"
            />
            {errors.daysPerYear && <p className="text-xs text-red-600 mt-1">{errors.daysPerYear}</p>}
          </div>

          <div>
            <label className="flex items-center gap-2">
              <input
                type="checkbox"
                checked={formData.canCarryForward}
                onChange={(e) => setFormData((prev) => ({ ...prev, canCarryForward: e.target.checked }))}
                className="w-4 h-4 text-primary-600 border-gray-300 rounded focus:ring-primary-500"
              />
              <span className="text-sm font-medium text-gray-700">Can carry forward</span>
            </label>
            <p className="text-xs text-gray-500 mt-1 ml-6">
              Allow unused days to be carried forward to the next period
            </p>
          </div>

          {formData.canCarryForward && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Carry-Forward Cap (days)
              </label>
              <input
                type="number"
                min="0"
                step="0.5"
                value={formData.carryForwardCap}
                onChange={(e) => setFormData((prev) => ({ ...prev, carryForwardCap: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                placeholder="e.g., 5"
              />
              {errors.carryForwardCap && <p className="text-xs text-red-600 mt-1">{errors.carryForwardCap}</p>}
              <p className="text-xs text-gray-500 mt-1">
                Maximum number of days that can be carried forward. Leave empty for no limit.
              </p>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-200">
            <button
              onClick={() => {
                setIsEditModalOpen(false);
                setEditingLeaveType(null);
                resetForm();
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={updateMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updateMutation.isPending ? 'Saving...' : 'Save Changes'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

