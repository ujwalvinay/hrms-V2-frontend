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
  Department,
  Designation,
  CreateDepartmentRequest,
  UpdateDepartmentRequest,
  CreateDesignationRequest,
  UpdateDesignationRequest,
} from '../../../shared/types/settings';

export default function OrgSettingsPage() {
  const queryClient = useQueryClient();
  const [isDeptModalOpen, setIsDeptModalOpen] = useState(false);
  const [isDesigModalOpen, setIsDesigModalOpen] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [editingDesig, setEditingDesig] = useState<Designation | null>(null);
  const [deptForm, setDeptForm] = useState<CreateDepartmentRequest>({
    name: '',
    code: '',
    status: 'active',
  });
  const [desigForm, setDesigForm] = useState<CreateDesignationRequest>({
    name: '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [desigPagination, setDesigPagination] = useState({ page: 1, limit: 10 });

  // Fetch all departments
  const {
    data: departments,
    isLoading: isLoadingDepts,
    isError: isErrorDepts,
    error: errorDepts,
  } = useQuery<Department[]>({
    queryKey: ['departments'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Department[]>>('/api/v1/org/departments');
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
  });

  // Fetch all designations
  const {
    data: designations,
    isLoading: isLoadingDesigs,
    isError: isErrorDesigs,
    error: errorDesigs,
  } = useQuery<Designation[]>({
    queryKey: ['designations'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Designation[]>>('/api/v1/org/designations');
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
  });

  const departmentsList = departments || [];
  const allDesignationsList = designations || [];

  // Client-side pagination for designations only
  const desigStartIndex = (desigPagination.page - 1) * desigPagination.limit;
  const desigEndIndex = desigStartIndex + desigPagination.limit;
  const designationsList = allDesignationsList.slice(desigStartIndex, desigEndIndex);
  const desigTotalPages = Math.ceil(allDesignationsList.length / desigPagination.limit);

  // Department mutations
  const createDeptMutation = useMutation({
    mutationFn: async (data: CreateDepartmentRequest) => {
      const response = await apiClient.post<ApiResponse<Department>>('/api/v1/org/departments', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setIsDeptModalOpen(false);
      resetDeptForm();
    },
  });

  const updateDeptMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDepartmentRequest }) => {
      const response = await apiClient.patch<ApiResponse<Department>>(`/api/v1/org/departments/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
      setIsDeptModalOpen(false);
      setEditingDept(null);
      resetDeptForm();
    },
  });

  const deleteDeptMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/org/departments/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['departments'] });
    },
  });

  // Designation mutations
  const createDesigMutation = useMutation({
    mutationFn: async (data: CreateDesignationRequest) => {
      const response = await apiClient.post<ApiResponse<Designation>>('/api/v1/org/designations', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['designations'] });
      setDesigPagination({ page: 1, limit: 10 }); // Reset to first page to show newly created item
      setIsDesigModalOpen(false);
      resetDesigForm();
    },
  });

  const updateDesigMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: UpdateDesignationRequest }) => {
      const response = await apiClient.patch<ApiResponse<Designation>>(`/api/v1/org/designations/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      // Invalidate all designation queries
      queryClient.invalidateQueries({ queryKey: ['designations'] });
      setIsDesigModalOpen(false);
      setEditingDesig(null);
      resetDesigForm();
    },
  });

  const deleteDesigMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/org/designations/${id}`);
    },
    onSuccess: () => {
      // Invalidate all designation queries
      queryClient.invalidateQueries({ queryKey: ['designations'] });
    },
  });

  const resetDeptForm = () => {
    setDeptForm({ name: '', code: '', status: 'active' });
    setErrors({});
  };

  const resetDesigForm = () => {
    setDesigForm({ name: '', level: undefined, departmentId: undefined, description: undefined });
    setErrors({});
  };

  const handleOpenDeptModal = (dept?: Department) => {
    if (dept) {
      setEditingDept(dept);
      // Handle parent department - could be string ID, object, or undefined
      let parentId: string | undefined;
      const parentField = dept.parentDepartmentId || (dept as Department & { parentDept?: string | Department }).parentDept;
      if (parentField) {
        parentId = typeof parentField === 'object' && parentField._id ? parentField._id : (typeof parentField === 'string' ? parentField : undefined);
      }
      setDeptForm({
        name: dept.name || '',
        code: dept.code || '',
        parentDepartmentId: parentId,
        status: dept.status || 'active',
      });
      setErrors({}); // Clear previous errors
    } else {
      setEditingDept(null);
      resetDeptForm();
    }
    setIsDeptModalOpen(true);
  };

  const handleOpenDesigModal = (desig?: Designation) => {
    if (desig) {
      setEditingDesig(desig);
      const deptId = desig.departmentId || (desig as Designation & { departmentRef?: string | Department }).departmentRef;
      setDesigForm({
        name: desig.name,
        level: desig.level,
        departmentId: typeof deptId === 'object' ? deptId._id : deptId,
        description: desig.description,
      });
    } else {
      setEditingDesig(null);
      resetDesigForm();
    }
    setIsDesigModalOpen(true);
  };

  const validateDeptForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!deptForm.name.trim()) newErrors.name = 'Name is required';
    if (!deptForm.code.trim()) newErrors.code = 'Code is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const validateDesigForm = (): boolean => {
    const newErrors: Record<string, string> = {};
    if (!desigForm.name.trim()) newErrors.name = 'Name is required';
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSaveDept = () => {
    if (!validateDeptForm()) return;
    if (editingDept) {
      updateDeptMutation.mutate({ id: editingDept._id, data: deptForm });
    } else {
      createDeptMutation.mutate(deptForm);
    }
  };

  const handleSaveDesig = () => {
    if (!validateDesigForm()) return;
    if (editingDesig) {
      updateDesigMutation.mutate({ id: editingDesig._id, data: desigForm });
    } else {
      createDesigMutation.mutate(desigForm);
    }
  };

  const getParentDeptName = (dept: Department & { parentDept?: Department | string }) => {
    const parentId = dept.parentDepartmentId || dept.parentDept;
    if (!parentId) return '-';
    if (typeof parentId === 'object') {
      return parentId.name;
    }
    const parent = departmentsList.find((d) => d._id === parentId);
    return parent?.name || '-';
  };

  const getDeptName = (desig: Designation & { departmentRef?: Department | string }) => {
    const deptId = desig.departmentId || desig.departmentRef;
    if (!deptId) return '-';
    if (typeof deptId === 'object') {
      return deptId.name;
    }
    const dept = departmentsList.find((d) => d._id === deptId);
    return dept?.name || '-';
  };

  const deptColumns = [
    {
      header: 'Name',
      accessor: (dept: Department) => <span className="text-sm font-medium text-gray-900">{dept.name}</span>,
    },
    {
      header: 'Code',
      accessor: (dept: Department) => <span className="text-sm text-gray-700">{dept.code}</span>,
    },
    {
      header: 'Parent department',
      accessor: (dept: Department) => <span className="text-sm text-gray-700">{getParentDeptName(dept)}</span>,
    },
    {
      header: 'Status',
      accessor: (dept: Department) => (
        <StatusBadge
          status={dept.status.charAt(0).toUpperCase() + dept.status.slice(1)}
          variant={dept.status === 'active' ? 'active' : 'info'}
        />
      ),
    },
    {
      header: 'Actions',
      accessor: (dept: Department) => (
        <div className="flex gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDeptModal(dept);
            }}
            className="text-primary-600 hover:text-primary-700 text-sm font-medium"
          >
            Edit
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm(`Delete department "${dept.name}"?`)) {
                deleteDeptMutation.mutate(dept._id);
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

  const desigColumns = [
    {
      header: 'Name',
      accessor: (desig: Designation) => <span className="text-sm font-medium text-gray-900">{desig.name}</span>,
    },
    {
      header: 'Level',
      accessor: (desig: Designation) => <span className="text-sm text-gray-700">{desig.level || '-'}</span>,
    },
    {
      header: 'Department',
      accessor: (desig: Designation) => <span className="text-sm text-gray-700">{getDeptName(desig)}</span>,
    },
    {
      header: 'Description',
      accessor: (desig: Designation) => (
        <span className="text-sm text-gray-700">{desig.description || '-'}</span>
      ),
    },
    {
      header: 'Actions',
      accessor: (desig: Designation) => (
        <div className="flex gap-2">
          <button
            onClick={(e) => {
              e.stopPropagation();
              handleOpenDesigModal(desig);
            }}
            className="text-primary-600 hover:text-primary-700 text-sm font-medium"
          >
            Edit
          </button>
          <button
            onClick={(e) => {
              e.stopPropagation();
              if (confirm(`Delete designation "${desig.name}"?`)) {
                deleteDesigMutation.mutate(desig._id);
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

  if (isErrorDepts || isErrorDesigs) {
    return (
      <PageShell title="Organization settings">
        <div className="p-6">
          <ErrorState message={(errorDepts || errorDesigs)?.message || 'Failed to load organization settings'} />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Organization settings">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Organization settings.</h1>
          <p className="text-sm text-gray-600 mt-1">Manage departments and designations.</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Departments Section */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Departments</h2>
                <p className="text-sm text-gray-600 mt-1">Manage organizational departments</p>
              </div>
              <button
                onClick={() => handleOpenDeptModal()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
              >
                + Add department
              </button>
            </div>
            {isLoadingDepts ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <DataTable columns={deptColumns} data={departmentsList} emptyMessage="No departments found" />
            )}
          </div>

          {/* Designations Section */}
          <div className="bg-white rounded-lg shadow-sm border border-gray-200 flex flex-col">
            <div className="p-6 border-b border-gray-200 flex items-center justify-between">
              <div>
                <h2 className="text-lg font-semibold text-gray-900">Designations</h2>
                <p className="text-sm text-gray-600 mt-1">Manage job titles and roles</p>
              </div>
              <button
                onClick={() => handleOpenDesigModal()}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium transition-colors"
              >
                + Add designation
              </button>
            </div>
            {isLoadingDesigs ? (
              <div className="p-12 flex justify-center">
                <Spinner size="lg" />
              </div>
            ) : (
              <>
                <DataTable columns={desigColumns} data={designationsList} emptyMessage="No designations found" />
                {allDesignationsList.length > 10 && (
                  <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                    <div className="text-sm text-gray-700">
                      Showing {desigStartIndex + 1}-{Math.min(desigEndIndex, allDesignationsList.length)} of {allDesignationsList.length}
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => setDesigPagination((prev) => ({ ...prev, page: Math.max(1, prev.page - 1) }))}
                        disabled={desigPagination.page === 1}
                        className="px-3 py-1 border border-gray-300 rounded-lg text-sm font-medium disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50 transition-colors"
                      >
                        Previous
                      </button>
                      <button
                        onClick={() => setDesigPagination((prev) => ({ ...prev, page: prev.page + 1 }))}
                        disabled={desigPagination.page >= desigTotalPages}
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
        </div>
      </div>

      {/* Department Modal */}
      <Modal
        isOpen={isDeptModalOpen}
        onClose={() => {
          setIsDeptModalOpen(false);
          setEditingDept(null);
          resetDeptForm();
        }}
        title={editingDept ? 'Edit Department' : 'Add Department'}
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={deptForm.name}
              onChange={(e) => setDeptForm((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
            <input
              type="text"
              value={deptForm.code}
              onChange={(e) => setDeptForm((prev) => ({ ...prev, code: e.target.value.toUpperCase() }))}
              disabled={!!editingDept}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:bg-gray-100 disabled:cursor-not-allowed"
            />
            {errors.code && <p className="text-xs text-red-600 mt-1">{errors.code}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Parent department</label>
            <select
              value={deptForm.parentDepartmentId || ''}
              onChange={(e) => setDeptForm((prev) => ({ ...prev, parentDepartmentId: e.target.value || undefined }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">None</option>
              {departmentsList
                .filter((d) => !editingDept || d._id !== editingDept._id)
                .map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name}
                  </option>
                ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Status</label>
            <select
              value={deptForm.status}
              onChange={(e) => setDeptForm((prev) => ({ ...prev, status: e.target.value as 'active' | 'inactive' }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
            </select>
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setIsDeptModalOpen(false);
                setEditingDept(null);
                resetDeptForm();
              }}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveDept}
              disabled={createDeptMutation.isPending || updateDeptMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium transition-colors"
            >
              {createDeptMutation.isPending || updateDeptMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Designation Modal */}
      <Modal
        isOpen={isDesigModalOpen}
        onClose={() => {
          setIsDesigModalOpen(false);
          setEditingDesig(null);
          resetDesigForm();
        }}
        title={editingDesig ? 'Edit Designation' : 'Add Designation'}
        size="md"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={desigForm.name}
              onChange={(e) => setDesigForm((prev) => ({ ...prev, name: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            {errors.name && <p className="text-xs text-red-600 mt-1">{errors.name}</p>}
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Level</label>
            <input
              type="number"
              min="1"
              value={desigForm.level || ''}
              onChange={(e) =>
                setDesigForm((prev) => ({ ...prev, level: e.target.value ? parseInt(e.target.value, 10) : undefined }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Department</label>
            <select
              value={desigForm.departmentId || ''}
              onChange={(e) => setDesigForm((prev) => ({ ...prev, departmentId: e.target.value || undefined }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">All departments</option>
              {departmentsList.map((dept) => (
                <option key={dept._id} value={dept._id}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={desigForm.description || ''}
              onChange={(e) => setDesigForm((prev) => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>
          <div className="flex justify-end gap-3 mt-6">
            <button
              onClick={() => {
                setIsDesigModalOpen(false);
                setEditingDesig(null);
                resetDesigForm();
              }}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSaveDesig}
              disabled={createDesigMutation.isPending || updateDesigMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 text-sm font-medium transition-colors"
            >
              {createDesigMutation.isPending || updateDesigMutation.isPending ? 'Saving...' : 'Save'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

