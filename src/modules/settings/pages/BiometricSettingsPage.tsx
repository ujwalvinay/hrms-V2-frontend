import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Modal } from '../../../shared/components/Modal';
import type {
  BiometricDevice,
  CreateBiometricDeviceRequest,
  UpdateBiometricDeviceRequest,
  BiometricDeviceType,
  BiometricDeviceStatus,
} from '../../../shared/types/biometric';

export default function BiometricSettingsPage() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingDevice, setEditingDevice] = useState<BiometricDevice | null>(null);
  const [formData, setFormData] = useState<CreateBiometricDeviceRequest>({
    name: '',
    type: 'ZKTECO',
    host: '',
    port: 4370,
    isActive: true,
    syncIntervalMinutes: 15,
    connectionConfig: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [testingDeviceId, setTestingDeviceId] = useState<string | null>(null);

  // Fetch devices
  const {
    data: devices,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<BiometricDevice[]>({
    queryKey: ['biometric', 'devices'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<BiometricDevice[]>>('/api/v1/biometric/devices');
      return response.data.data || [];
    },
  });

  // Create mutation
  const createMutation = useMutation({
    mutationFn: async (data: CreateBiometricDeviceRequest) => {
      const response = await apiClient.post<ApiResponse<BiometricDevice>>('/api/v1/biometric/devices', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['biometric', 'devices'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateBiometricDeviceRequest }) => {
      const response = await apiClient.patch<ApiResponse<BiometricDevice>>(`/api/v1/biometric/devices/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['biometric', 'devices'] });
      setIsModalOpen(false);
      setEditingDevice(null);
      resetForm();
    },
  });

  // Delete mutation
  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/biometric/devices/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['biometric', 'devices'] });
    },
  });

  // Test connection mutation
  const testConnectionMutation = useMutation({
    mutationFn: async (id: string) => {
      const response = await apiClient.post<ApiResponse<{ success: boolean; message: string }>>(
        `/api/v1/biometric/devices/${id}/test-connection`
      );
      return response.data.data;
    },
    onSuccess: (data) => {
      alert(`Connection test: ${data.message || (data.success ? 'Success' : 'Failed')}`);
      setTestingDeviceId(null);
      refetch();
    },
    onError: (error: any) => {
      alert(`Connection test failed: ${error.message || 'Unknown error'}`);
      setTestingDeviceId(null);
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      type: 'ZKTECO',
      host: '',
      port: 4370,
      isActive: true,
      syncIntervalMinutes: 15,
      connectionConfig: '',
    });
    setErrors({});
  };

  const handleOpenModal = (device?: BiometricDevice) => {
    if (device) {
      setEditingDevice(device);
      setFormData({
        name: device.name,
        type: device.type,
        host: device.host,
        port: device.port,
        isActive: device.isActive,
        syncIntervalMinutes: device.syncIntervalMinutes,
        connectionConfig:
          typeof device.connectionConfig === 'string'
            ? device.connectionConfig
            : JSON.stringify(device.connectionConfig || {}, null, 2),
      });
    } else {
      setEditingDevice(null);
      resetForm();
    }
    setIsModalOpen(true);
  };

  const validateForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!formData.name.trim()) newErrors.name = 'Name is required';
    if (!formData.host.trim()) newErrors.host = 'Host/IP is required';
    if (!formData.port || formData.port < 1 || formData.port > 65535) {
      newErrors.port = 'Port must be between 1 and 65535';
    }
    if (!formData.syncIntervalMinutes || formData.syncIntervalMinutes < 1) {
      newErrors.syncIntervalMinutes = 'Sync interval must be at least 1 minute';
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSave = () => {
    if (!validateForm()) return;

    const submitData = {
      ...formData,
      connectionConfig:
        typeof formData.connectionConfig === 'string' &&
        formData.connectionConfig.trim() &&
        (formData.connectionConfig.startsWith('{') || formData.connectionConfig.startsWith('['))
          ? JSON.parse(formData.connectionConfig)
          : typeof formData.connectionConfig === 'string'
          ? formData.connectionConfig
          : formData.connectionConfig,
    };

    if (editingDevice) {
      updateMutation.mutate({ id: editingDevice._id, data: submitData });
    } else {
      createMutation.mutate(submitData);
    }
  };

  const handleTestConnection = (deviceId: string) => {
    setTestingDeviceId(deviceId);
    testConnectionMutation.mutate(deviceId);
  };

  const getStatusBadgeVariant = (status?: BiometricDeviceStatus) => {
    if (!status) return 'info';
    if (status === 'active') return 'active';
    if (status === 'error') return 'error';
    return 'info';
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'Never';
    return new Date(dateString).toLocaleString();
  };

  const columns = [
    {
      header: 'Name',
      accessor: (device: BiometricDevice) => <span className="text-sm font-medium text-gray-900">{device.name}</span>,
    },
    {
      header: 'Type',
      accessor: (device: BiometricDevice) => <span className="text-sm text-gray-700">{device.type}</span>,
    },
    {
      header: 'Host/IP',
      accessor: (device: BiometricDevice) => <span className="text-sm text-gray-700">{device.host}</span>,
    },
    {
      header: 'Port',
      accessor: (device: BiometricDevice) => <span className="text-sm text-gray-700">{device.port}</span>,
    },
    {
      header: 'Sync interval',
      accessor: (device: BiometricDevice) => (
        <span className="text-sm text-gray-700">{device.syncIntervalMinutes} min</span>
      ),
    },
    {
      header: 'Status',
      accessor: (device: BiometricDevice) => (
        <StatusBadge
          status={device.status || (device.isActive ? 'active' : 'inactive')}
          variant={getStatusBadgeVariant(device.status)}
        />
      ),
    },
    {
      header: 'Last tested',
      accessor: (device: BiometricDevice) => (
        <span className="text-sm text-gray-600">{formatDate(device.lastTestedAt)}</span>
      ),
    },
    {
      header: 'Actions',
      accessor: (device: BiometricDevice) => (
        <div className="flex gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleOpenModal(device);
            }}
            className="text-primary-600 hover:text-primary-700 text-sm font-medium"
          >
            Edit
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleTestConnection(device._id);
            }}
            disabled={testingDeviceId === device._id || testConnectionMutation.isPending}
            className="text-blue-600 hover:text-blue-700 text-sm font-medium disabled:opacity-50"
          >
            Test
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm(`Delete device "${device.name}"?`)) {
                deleteMutation.mutate(device._id);
              }
            }}
            className="text-red-600 hover:text-red-700 text-sm font-medium"
          >
            Delete
          </button>
        </div>
      ),
    },
  ];

  if (isError) {
    return (
      <PageShell title="Biometric devices">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load biometric devices'} onRetry={() => refetch()} />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Biometric devices">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Biometric devices.</h1>
              <p className="text-sm text-gray-600 mt-1">Configure biometric devices for attendance ingestion.</p>
            </div>
            <button
              onClick={() => handleOpenModal()}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
            >
              + Add device
            </button>
          </div>
        </div>

        {/* Devices Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200">
          {isLoading ? (
            <div className="p-12 flex justify-center">
              <Spinner size="lg" />
            </div>
          ) : (
            <DataTable columns={columns} data={devices || []} emptyMessage="No biometric devices configured" />
          )}
        </div>
      </div>

      {/* Device Modal */}
      <Modal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingDevice(null);
          resetForm();
        }}
        title={editingDevice ? 'Edit Device' : 'Add Device'}
        size="lg"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Type *</label>
            <select
              value={formData.type}
              onChange={(e) => setFormData((prev) => ({ ...prev, type: e.target.value as BiometricDeviceType }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="ZKTECO">ZKTECO</option>
              <option value="ANVIZ">ANVIZ</option>
              <option value="GENERIC_HTTP">GENERIC_HTTP</option>
              <option value="OTHER">OTHER</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Host/IP *</label>
              <input
                type="text"
                value={formData.host}
                onChange={(e) => setFormData((prev) => ({ ...prev, host: e.target.value }))}
                placeholder="192.168.1.100"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              {errors.host && <p className="text-xs text-red-600 mt-1">{errors.host}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Port *</label>
              <input
                type="number"
                min="1"
                max="65535"
                value={formData.port}
                onChange={(e) => setFormData((prev) => ({ ...prev, port: parseInt(e.target.value, 10) || 4370 }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
              {errors.port && <p className="text-xs text-red-600 mt-1">{errors.port}</p>}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Sync interval (minutes) *</label>
            <input
              type="number"
              min="1"
              value={formData.syncIntervalMinutes}
              onChange={(e) =>
                setFormData((prev) => ({ ...prev, syncIntervalMinutes: parseInt(e.target.value, 10) || 15 }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {errors.syncIntervalMinutes && <p className="text-xs text-red-600 mt-1">{errors.syncIntervalMinutes}</p>}
          </div>

          <div>
            <label className="flex items-center">
              <input
                type="checkbox"
                checked={formData.isActive}
                onChange={(e) => setFormData((prev) => ({ ...prev, isActive: e.target.checked }))}
                className="mr-2"
              />
              <span className="text-sm font-medium text-gray-700">Is active</span>
            </label>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Connection config (JSON)</label>
            <textarea
              value={typeof formData.connectionConfig === 'string' ? formData.connectionConfig : JSON.stringify(formData.connectionConfig || {}, null, 2)}
              onChange={(e) => setFormData((prev) => ({ ...prev, connectionConfig: e.target.value }))}
              rows={6}
              placeholder='{"username": "admin", "password": "password123"}'
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 font-mono text-xs"
            />
            <p className="text-xs text-gray-500 mt-1">Enter JSON configuration or leave empty for defaults</p>
          </div>

          {editingDevice && (
            <div className="pt-4 border-t border-gray-200">
              <button
                onClick={() => handleTestConnection(editingDevice._id)}
                disabled={testingDeviceId === editingDevice._id || testConnectionMutation.isPending}
                className="w-full px-4 py-2 border border-blue-300 text-blue-700 rounded-lg hover:bg-blue-50 disabled:opacity-50 text-sm font-medium transition-colors"
              >
                {testingDeviceId === editingDevice._id || testConnectionMutation.isPending
                  ? 'Testing...'
                  : 'Test Connection'}
              </button>
            </div>
          )}

          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setIsModalOpen(false);
                setEditingDevice(null);
                resetForm();
              }}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium transition-colors"
            >
              {createMutation.isPending || updateMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

