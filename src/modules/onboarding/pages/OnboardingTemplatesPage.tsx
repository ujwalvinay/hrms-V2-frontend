import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import type { OnboardingTemplate, TaskDefinition } from '../../../shared/types/onboarding';

export default function OnboardingTemplatesPage() {
  const queryClient = useQueryClient();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<OnboardingTemplate | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    description: '',
    applicableDepartments: [] as string[],
    applicableRoles: [] as string[],
    tasks: [] as TaskDefinition[],
    isActive: true,
  });
  const [taskForm, setTaskForm] = useState<TaskDefinition>({
    title: '',
    ownerType: 'HR',
    relativeDueDays: 0,
    instructions: '',
  });

  const { data, isLoading, isError, error } = useQuery<{ data: OnboardingTemplate[] }>({
    queryKey: ['onboarding', 'templates'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<OnboardingTemplate[]>>('/api/v1/onboarding/templates');
      return { data: response.data.data || [] };
    },
  });

  const createMutation = useMutation({
    mutationFn: async (data: any) => {
      const response = await apiClient.post<ApiResponse<OnboardingTemplate>>('/api/v1/onboarding/templates', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'templates'] });
      setIsModalOpen(false);
      resetForm();
    },
  });

  const updateMutation = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const response = await apiClient.patch<ApiResponse<OnboardingTemplate>>(`/api/v1/onboarding/templates/${id}`, data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['onboarding', 'templates'] });
      setIsModalOpen(false);
      setEditingTemplate(null);
      resetForm();
    },
  });

  const resetForm = () => {
    setFormData({
      name: '',
      description: '',
      applicableDepartments: [],
      applicableRoles: [],
      tasks: [],
      isActive: true,
    });
    setTaskForm({
      title: '',
      ownerType: 'HR',
      relativeDueDays: 0,
      instructions: '',
    });
  };

  const handleOpenModal = (template?: OnboardingTemplate) => {
    if (template) {
      setEditingTemplate(template);
      setFormData({
        name: template.name,
        description: template.description || '',
        applicableDepartments:
          template.applicableDepartments?.map((d) => (typeof d === 'object' ? d._id : d)) || [],
        applicableRoles: template.applicableRoles || [],
        tasks: template.tasks || [],
        isActive: template.isActive,
      });
    } else {
      setEditingTemplate(null);
      resetForm();
    }
    setIsModalOpen(true);
  };

  const handleAddTask = () => {
    if (taskForm.title && taskForm.relativeDueDays >= 0) {
      setFormData({
        ...formData,
        tasks: [...formData.tasks, { ...taskForm }],
      });
      setTaskForm({
        title: '',
        ownerType: 'HR',
        relativeDueDays: 0,
        instructions: '',
      });
    }
  };

  const handleRemoveTask = (index: number) => {
    setFormData({
      ...formData,
      tasks: formData.tasks.filter((_, i) => i !== index),
    });
  };

  const columns = [
    {
      header: 'Name',
      accessor: (row: OnboardingTemplate) => row.name,
    },
    {
      header: 'Departments',
      accessor: (row: OnboardingTemplate) => {
        const depts = row.applicableDepartments || [];
        if (depts.length === 0) return 'All';
        return depts.length.toString();
      },
    },
    {
      header: 'Active',
      accessor: (row: OnboardingTemplate) => <StatusBadge status={row.isActive ? 'Active' : 'Inactive'} variant={row.isActive ? 'active' : 'inactive'} />,
    },
    {
      header: 'Tasks',
      accessor: (row: OnboardingTemplate) => row.tasks.length,
    },
    {
      header: 'Actions',
      accessor: (row: OnboardingTemplate) => (
        <button
          onClick={(e) => {
            e.stopPropagation();
            handleOpenModal(row);
          }}
          className="text-primary-600 hover:text-primary-700 text-sm font-medium"
        >
          Edit
        </button>
      ),
    },
  ];

  if (isLoading) {
    return (
      <PageShell title="Onboarding Templates" headerActions={<></>}>
        <Spinner />
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Onboarding Templates" headerActions={<></>}>
        <ErrorState message={error?.message || 'Failed to load templates'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Onboarding Templates"
      headerActions={
        <button
          onClick={() => handleOpenModal()}
          className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700"
        >
          Create Template
        </button>
      }
    >
      <div className="bg-white rounded-lg shadow">
        <DataTable columns={columns} data={data?.data || []} emptyMessage="No templates found" />
      </div>

      {/* Template Modal */}
      <Modal isOpen={isModalOpen} onClose={() => setIsModalOpen(false)} title={editingTemplate ? 'Edit Template' : 'Create Template'} size="lg">
        <div className="space-y-6">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={formData.name}
              onChange={(e) => setFormData({ ...formData, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData({ ...formData, description: e.target.value })}
              rows={3}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Tasks</label>
            <div className="space-y-4 border border-gray-200 rounded-md p-4">
              {formData.tasks.map((task, index) => (
                <div key={index} className="flex items-start justify-between bg-gray-50 p-3 rounded">
                  <div className="flex-1">
                    <p className="font-medium">{task.title}</p>
                    <p className="text-sm text-gray-600">
                      {task.ownerType} - Due in {task.relativeDueDays} days
                    </p>
                  </div>
                  <button
                    onClick={() => handleRemoveTask(index)}
                    className="text-red-600 hover:text-red-700 text-sm"
                  >
                    Remove
                  </button>
                </div>
              ))}

              <div className="border-t border-gray-200 pt-4 space-y-3">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Task Title *</label>
                  <input
                    type="text"
                    value={taskForm.title}
                    onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Owner Type *</label>
                    <select
                      value={taskForm.ownerType}
                      onChange={(e) => setTaskForm({ ...taskForm, ownerType: e.target.value as any })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                    >
                      <option value="HR">HR</option>
                      <option value="MANAGER">Manager</option>
                      <option value="IT">IT</option>
                      <option value="FINANCE">Finance</option>
                      <option value="EMPLOYEE">Employee</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Due Days *</label>
                    <input
                      type="number"
                      value={taskForm.relativeDueDays}
                      onChange={(e) => setTaskForm({ ...taskForm, relativeDueDays: parseInt(e.target.value) || 0 })}
                      className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                      min="0"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Instructions</label>
                  <textarea
                    value={taskForm.instructions}
                    onChange={(e) => setTaskForm({ ...taskForm, instructions: e.target.value })}
                    rows={2}
                    className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
                  />
                </div>
                <button
                  onClick={handleAddTask}
                  className="w-full px-4 py-2 border border-primary-600 text-primary-600 rounded-md hover:bg-primary-50"
                >
                  Add Task
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isActive"
              checked={formData.isActive}
              onChange={(e) => setFormData({ ...formData, isActive: e.target.checked })}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor="isActive" className="text-sm font-medium text-gray-700">
              Active
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => setIsModalOpen(false)}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (editingTemplate) {
                  updateMutation.mutate({ id: editingTemplate._id, data: formData });
                } else {
                  createMutation.mutate(formData);
                }
              }}
              disabled={!formData.name || createMutation.isPending || updateMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {editingTemplate ? 'Update' : 'Create'}
            </button>
          </div>
        </div>
      </Modal>
    </PageShell>
  );
}

