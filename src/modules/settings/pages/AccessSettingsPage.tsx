import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Modal } from '../../../shared/components/Modal';
import type { UserRole } from '../../../shared/types/auth';
import { clsx } from 'clsx';
import { useAuth } from '../../../shared/hooks/useAuth';

interface Permission {
  _id: string;
  module: string;
  action: string;
  description?: string;
}

export default function AccessSettingsPage() {
  const { currentUser } = useAuth();
  const queryClient = useQueryClient();
  const [selectedRoleId, setSelectedRoleId] = useState<string | null>(null);
  const [isRoleModalOpen, setIsRoleModalOpen] = useState(false);
  const [editingRole, setEditingRole] = useState<UserRole | null>(null);
  const [roleForm, setRoleForm] = useState({ name: '', description: '', permissionIds: [] as string[] });
  const [errors, setErrors] = useState<Record<string, string>>({});

  const isSuperAdmin = currentUser?.roles.some((r) => r.name === 'SUPER_ADMIN') || false;

  // Fetch roles with permissions
  const {
    data: roles,
    isLoading,
    isError,
    error,
  } = useQuery<UserRole[]>({
    queryKey: ['auth', 'roles'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<UserRole[]>>('/api/v1/auth/roles');
      return response.data.data || [];
    },
  });

  // Fetch all permissions
  const { data: allPermissions } = useQuery<Permission[]>({
    queryKey: ['auth', 'permissions'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Permission[]>>('/api/v1/auth/permissions');
      return response.data.data || [];
    },
    enabled: isSuperAdmin,
  });

  const selectedRole = roles?.find((r) => r.id === selectedRoleId) || roles?.[0];

  // Group permissions by module
  const groupedPermissions = selectedRole
    ? selectedRole.permissions.reduce((acc, perm) => {
        if (!acc[perm.module]) {
          acc[perm.module] = [];
        }
        acc[perm.module].push(perm.action);
        return acc;
      }, {} as Record<string, string[]>)
    : {};

  // Group all permissions by module for editing
  const allPermissionsByModule = useMemo(() => {
    if (!allPermissions) return {};
    return allPermissions.reduce((acc, perm) => {
      if (!acc[perm.module]) {
        acc[perm.module] = [];
      }
      acc[perm.module].push(perm);
      return acc;
    }, {} as Record<string, Permission[]>);
  }, [allPermissions]);

  const modules = [
    'employee',
    'attendance',
    'leave',
    'payroll',
    'recruitment',
    'onboarding',
    'project',
    'asset',
    'helpdesk',
    'pms',
    'reports',
    'biometric',
    'settings',
  ];

  // Create role mutation
  const createRoleMutation = useMutation({
    mutationFn: async (data: { name: string; description: string; permissionIds: string[] }) => {
      const response = await apiClient.post<ApiResponse<UserRole>>('/api/v1/auth/roles', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'roles'] });
      setIsRoleModalOpen(false);
      setEditingRole(null);
      resetRoleForm();
    },
  });

  // Update role mutation
  const updateRoleMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: { name?: string; description?: string; permissionIds?: string[] } }) => {
      const response = await apiClient.patch<ApiResponse<UserRole>>(`/api/v1/auth/roles/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'roles'] });
      setIsRoleModalOpen(false);
      setEditingRole(null);
      resetRoleForm();
    },
  });

  // Delete role mutation
  const deleteRoleMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/auth/roles/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'roles'] });
      if (selectedRoleId === roles?.find((r) => r.id === selectedRoleId)?.id) {
        setSelectedRoleId(null);
      }
    },
  });

  const resetRoleForm = () => {
    setRoleForm({ name: '', description: '', permissionIds: [] });
    setErrors({});
  };

  const handleOpenRoleModal = (role?: UserRole) => {
    if (role) {
      setEditingRole(role);
      setRoleForm({
        name: role.name,
        description: (role as any).description || '',
        permissionIds: role.permissions.map((p) => {
          // Find permission ID by module and action
          const perm = allPermissions?.find((ap) => ap.module === p.module && ap.action === p.action);
          return perm?._id || '';
        }).filter(Boolean),
      });
    } else {
      setEditingRole(null);
      resetRoleForm();
    }
    setIsRoleModalOpen(true);
  };

  const validateRoleForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!roleForm.name.trim()) newErrors.name = 'Name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveRole = () => {
    if (!validateRoleForm()) return;
    if (editingRole) {
      updateRoleMutation.mutate({ id: editingRole.id, data: roleForm });
    } else {
      createRoleMutation.mutate(roleForm);
    }
  };

  const togglePermission = (permissionId: string) => {
    setRoleForm((prev) => ({
      ...prev,
      permissionIds: prev.permissionIds.includes(permissionId)
        ? prev.permissionIds.filter((id) => id !== permissionId)
        : [...prev.permissionIds, permissionId],
    }));
  };

  if (isLoading) {
    return (
      <PageShell title="Access control">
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
      <PageShell title="Access control">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load roles and permissions'} />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Access control">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">Access control.</h1>
              <p className="text-sm text-gray-600 mt-1">
                {isSuperAdmin ? 'Manage roles and permissions.' : 'View roles and permissions (read-only).'}
              </p>
            </div>
            {isSuperAdmin && (
              <button
                onClick={() => handleOpenRoleModal()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
              >
                + Create Role
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Roles List */}
          <div className="lg:col-span-1">
            <InfoCard title="Roles">
              <div className="space-y-2">
                {roles?.map((role) => {
                  const isSelected = selectedRoleId === role.id || (!selectedRoleId && role === roles[0]);
                  const isReserved = role.name === 'SUPER_ADMIN';
                  return (
                    <div key={role.id} className="flex items-center gap-2">
                      <button
                        onClick={() => setSelectedRoleId(role.id)}
                        className={clsx(
                          'flex-1 text-left px-4 py-3 rounded-lg border transition-colors',
                          isSelected
                            ? 'bg-primary-50 border-primary-200 text-primary-900'
                            : 'bg-white border-gray-200 text-gray-700 hover:bg-gray-50'
                        )}
                      >
                        <div className="font-medium">{role.name}</div>
                        <div className="text-xs text-gray-500 mt-1">{role.permissions.length} permissions</div>
                      </button>
                      {isSuperAdmin && !isReserved && (
                        <div className="flex gap-1">
                          <button
                            onClick={() => handleOpenRoleModal(role)}
                            className="p-2 text-primary-600 hover:bg-primary-50 rounded"
                            title="Edit role"
                          >
                            ✏️
                          </button>
                          <button
                            onClick={() => {
                              if (confirm(`Delete role "${role.name}"?`)) {
                                deleteRoleMutation.mutate(role.id);
                              }
                            }}
                            className="p-2 text-red-600 hover:bg-red-50 rounded"
                            title="Delete role"
                          >
                            🗑️
                          </button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </InfoCard>
          </div>

          {/* Permissions for Selected Role */}
          <div className="lg:col-span-2">
            {selectedRole ? (
              <InfoCard title={`Permissions: ${selectedRole.name}`}>
                <div className="space-y-6">
                  {modules.map((module) => {
                    const modulePerms = groupedPermissions[module] || [];
                    if (modulePerms.length === 0 && !isSuperAdmin) return null;

                    return (
                      <div key={module} className="border-b border-gray-200 pb-4 last:border-0 last:pb-0">
                        <h3 className="text-sm font-semibold text-gray-900 mb-3 capitalize">{module}</h3>
                        <div className="flex flex-wrap gap-2">
                          {modulePerms.map((action) => (
                            <span
                              key={action}
                              className="px-3 py-1 bg-gray-100 text-gray-700 rounded-full text-xs font-medium"
                            >
                              {action}
                            </span>
                          ))}
                          {modulePerms.length === 0 && <span className="text-xs text-gray-400">No permissions</span>}
                        </div>
                      </div>
                    );
                  })}
                  {Object.keys(groupedPermissions).length === 0 && (
                    <p className="text-sm text-gray-500">No permissions assigned to this role.</p>
                  )}
                </div>
              </InfoCard>
            ) : (
              <InfoCard title="Select a role">
                <p className="text-sm text-gray-500">Select a role from the list to view its permissions.</p>
              </InfoCard>
            )}
          </div>
        </div>
      </div>

      {/* Role Modal */}
      {isSuperAdmin && (
        <Modal
          isOpen={isRoleModalOpen}
          onClose={() => {
            setIsRoleModalOpen(false);
            setEditingRole(null);
            resetRoleForm();
          }}
          title={editingRole ? 'Edit Role' : 'Create Role'}
          size="xl"
        >
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Role Name *</label>
              <input
                type="text"
                value={roleForm.name}
                onChange={(e) => setRoleForm((prev) => ({ ...prev, name: e.target.value.toUpperCase().replace(/\s+/g, '_') }))}
                disabled={!!editingRole && editingRole.name === 'SUPER_ADMIN'}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50"
                placeholder="ROLE_NAME"
              />
              {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
              <textarea
                value={roleForm.description}
                onChange={(e) => setRoleForm((prev) => ({ ...prev, description: e.target.value }))}
                rows={2}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Permissions</label>
              <div className="max-h-96 overflow-y-auto space-y-4 border border-gray-200 rounded-lg p-4">
                {modules.map((module) => {
                  const modulePerms = allPermissionsByModule[module] || [];
                  if (modulePerms.length === 0) return null;

                  return (
                    <div key={module} className="border-b border-gray-100 pb-3 last:border-0 last:pb-0">
                      <h4 className="text-sm font-semibold text-gray-900 mb-2 capitalize">{module}</h4>
                      <div className="flex flex-wrap gap-2">
                        {modulePerms.map((perm) => {
                          const isSelected = roleForm.permissionIds.includes(perm._id);
                          return (
                            <button
                              key={perm._id}
                              type="button"
                              onClick={() => togglePermission(perm._id)}
                              className={clsx(
                                'px-3 py-1 rounded-full text-xs font-medium transition-colors',
                                isSelected
                                  ? 'bg-primary-600 text-white'
                                  : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                              )}
                            >
                              {perm.action}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-3 mt-6 pt-4 border-t border-gray-200">
              <button
                onClick={() => {
                  setIsRoleModalOpen(false);
                  setEditingRole(null);
                  resetRoleForm();
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSaveRole}
                disabled={createRoleMutation.isPending || updateRoleMutation.isPending}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium transition-colors"
              >
                {createRoleMutation.isPending || updateRoleMutation.isPending ? 'Saving...' : 'Save'}
              </button>
            </div>
          </div>
        </Modal>
      )}
    </PageShell>
  );
}
