import { useMemo, useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { Modal } from '../../../shared/components/Modal';
import { clsx } from 'clsx';
import { usePermissions } from '../../../shared/hooks/usePermissions';

type Holiday = {
  _id: string;
  name: string;
  date: string;
  type?: string;
  location?: string;
  isRecurring?: boolean;
};

type HolidayFilters = {
  year?: string;
  search?: string;
  location?: string;
};

export default function HolidaysPage() {
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const [filters, setFilters] = useState<HolidayFilters>({
    year: new Date().getFullYear().toString(),
  });
  const [isFormOpen, setIsFormOpen] = useState(false);
  const [editingHoliday, setEditingHoliday] = useState<Holiday | null>(null);
  const [form, setForm] = useState<Partial<Holiday>>({
    name: '',
    date: '',
    type: 'public',
    location: '',
    isRecurring: false,
  });
  const [formError, setFormError] = useState<string | null>(null);

  const { data, isLoading, isError, error } = useQuery<{ data: Holiday[] }>({
    queryKey: ['holidays', filters],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (filters.year) params.append('year', filters.year);
      if (filters.search) params.append('search', filters.search);
      if (filters.location) params.append('location', filters.location);
      const response = await apiClient.get<ApiResponse<Holiday[]>>(`/api/v1/holidays?${params.toString()}`);
      return { data: response.data.data || [] };
    },
    staleTime: 60000,
  });

  const holidays = data?.data || [];

  const canManage = useMemo(() => {
    const adminRoles = ['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR'];
    return hasAnyRole(adminRoles) || can('settings', 'manage');
  }, [hasAnyRole, can]);

  const resetForm = () => {
    setForm({
      name: '',
      date: '',
      type: 'public',
      location: '',
      isRecurring: false,
    });
    setEditingHoliday(null);
    setFormError(null);
  };

  const openCreate = () => {
    if (!canManage) return;
    resetForm();
    setIsFormOpen(true);
  };

  const openEdit = (holiday: Holiday) => {
    if (!canManage) return;
    setEditingHoliday(holiday);
    setForm({
      name: holiday.name,
      date: holiday.date ? holiday.date.split('T')[0] : '',
      type: holiday.type || 'public',
      location: holiday.location || '',
      isRecurring: !!holiday.isRecurring,
    });
    setIsFormOpen(true);
  };

  const closeForm = () => {
    setIsFormOpen(false);
    resetForm();
  };

  const upsertMutation = useMutation({
    mutationFn: async () => {
      if (!form.name || !form.date) {
        throw new Error('Name and date are required');
      }
      const payload = {
        name: form.name,
        date: form.date,
        type: form.type,
        location: form.location,
        isRecurring: form.isRecurring,
      };
      if (editingHoliday?._id) {
        const response = await apiClient.patch<ApiResponse<Holiday>>(`/api/v1/holidays/${editingHoliday._id}`, payload);
        return response.data.data;
      }
      const response = await apiClient.post<ApiResponse<Holiday>>('/api/v1/holidays', payload);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holidays'] });
      closeForm();
    },
    onError: (err: any) => {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to save holiday';
      if (err?.response?.status === 403) {
        setFormError("You don't have permission to manage holidays");
      } else {
        setFormError(message);
      }
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async (id: string) => {
      await apiClient.delete(`/api/v1/holidays/${id}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['holidays'] });
    },
    onError: (err: any) => {
      const message =
        err?.response?.data?.message ||
        err?.message ||
        'Failed to delete holiday';
      window.alert(message);
    },
  });

  const columns = useMemo(
    () => [
      { header: 'Date', accessor: (row: Holiday) => new Date(row.date).toLocaleDateString() },
      { header: 'Name', accessor: (row: Holiday) => row.name },
      { header: 'Type', accessor: (row: Holiday) => row.type || '—' },
      { header: 'Location', accessor: (row: Holiday) => row.location || '—' },
      { header: 'Recurring', accessor: (row: Holiday) => (row.isRecurring ? 'Yes' : 'No') },
      {
        header: 'Actions',
        accessor: (row: Holiday) => (
          canManage ? (
            <div className="flex items-center gap-2">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  openEdit(row);
                }}
                className="text-sm text-primary-600 hover:text-primary-800"
              >
                Edit
              </button>
              <span className="text-gray-300">|</span>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  if (window.confirm('Delete this holiday?')) {
                    deleteMutation.mutate(row._id);
                  }
                }}
                className="text-sm text-red-600 hover:text-red-800"
              >
                Delete
              </button>
            </div>
          ) : (
            <span className="text-xs text-gray-400">View only</span>
          )
        ),
      },
    ],
    [canManage]
  );

  if (isLoading) {
    return (
      <PageShell title="Holidays">
        <div className="p-12 flex justify-center">
          <Spinner size="lg" />
        </div>
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Holidays">
        <ErrorState message={(error as Error)?.message || 'Failed to load holidays'} onRetry={() => window.location.reload()} />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Holidays"
      headerActions={
        canManage && (
          <button
            onClick={openCreate}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
          >
            Add holiday
          </button>
        )
      }
    >
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-4 flex flex-wrap gap-3">
        <select
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white"
          value={filters.year || ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, year: e.target.value || undefined }))}
        >
          {Array.from({ length: 5 }).map((_, idx) => {
            const year = new Date().getFullYear() - 2 + idx;
            return (
              <option key={year} value={year}>
                {year}
              </option>
            );
          })}
        </select>
        <input
          type="text"
          placeholder="Search name"
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700"
          value={filters.search || ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value || undefined }))}
        />
        <input
          type="text"
          placeholder="Location"
          className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700"
          value={filters.location || ''}
          onChange={(e) => setFilters((prev) => ({ ...prev, location: e.target.value || undefined }))}
        />
        <button
          onClick={() => setFilters({ year: new Date().getFullYear().toString() })}
          className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900"
        >
          Clear
        </button>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <DataTable columns={columns} data={holidays} emptyMessage="No holidays found" />
      </div>

      {isFormOpen && (
        <Modal
          isOpen={isFormOpen}
          onClose={closeForm}
          title={editingHoliday ? 'Edit holiday' : 'Add holiday'}
          size="md"
        >
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <div className="col-span-2">
                <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
                <input
                  type="text"
                  value={form.name || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Date *</label>
                <input
                  type="date"
                  value={form.date || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, date: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Type</label>
                <select
                  value={form.type || 'public'}
                  onChange={(e) => setForm((prev) => ({ ...prev, type: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 bg-white"
                >
                  <option value="public">Public</option>
                  <option value="company">Company</option>
                  <option value="regional">Regional</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Location</label>
                <input
                  type="text"
                  value={form.location || ''}
                  onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                />
              </div>
              <div className="col-span-2 flex items-center gap-2">
                <input
                  id="isRecurring"
                  type="checkbox"
                  checked={!!form.isRecurring}
                  onChange={(e) => setForm((prev) => ({ ...prev, isRecurring: e.target.checked }))}
                  className="h-4 w-4 text-primary-600 border-gray-300 rounded"
                />
                <label htmlFor="isRecurring" className="text-sm text-gray-700">
                  Recurring every year
                </label>
              </div>
            </div>

            {formError && (
              <div className="p-3 bg-red-50 border border-red-200 rounded text-sm text-red-700">
                {formError}
              </div>
            )}

            <div className="flex justify-end gap-2">
              <button
                onClick={closeForm}
                className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                onClick={() => upsertMutation.mutate()}
                className={clsx(
                  'px-4 py-2 text-sm text-white rounded-md',
                  upsertMutation.isLoading ? 'bg-primary-400' : 'bg-primary-600 hover:bg-primary-700'
                )}
                disabled={upsertMutation.isLoading}
              >
                {upsertMutation.isLoading ? 'Saving...' : 'Save'}
              </button>
            </div>
            {upsertMutation.isError && (
              <p className="text-sm text-red-600">Failed to save. Please check required fields.</p>
            )}
          </div>
        </Modal>
      )}
    </PageShell>
  );
}

