import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Tabs } from '../../../shared/components/Tabs';
import { TicketDetailDrawer } from '../components/TicketDetailDrawer';
import { Modal } from '../../../shared/components/Modal';
import type { Ticket, TicketFilters, TicketCategory, PaginatedResponse } from '../../../shared/types/helpdesk';
import type { PaginationInfo } from '../../../shared/types/employee';

export function HelpdeskMyTicketsPage() {
  const queryClient = useQueryClient();
  const [activeTab, setActiveTab] = useState<'all' | 'open' | 'in-progress' | 'waiting' | 'resolved' | 'closed'>('all');
  const [filters, setFilters] = useState<TicketFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNewTicketModalOpen, setIsNewTicketModalOpen] = useState(false);
  const [newTicketForm, setNewTicketForm] = useState({
    subject: '',
    description: '',
    categoryId: '',
    priority: 'medium' as 'low' | 'medium' | 'high' | 'urgent',
  });
  const [uploadedFiles, setUploadedFiles] = useState<Array<{ url: string; filename: string; originalName: string }>>([]);
  const [isUploading, setIsUploading] = useState(false);

  // Fetch categories
  const { data: categoriesData } = useQuery<TicketCategory[]>({
    queryKey: ['helpdesk', 'categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TicketCategory[]> & { pagination?: any }>(
        '/api/v1/helpdesk/categories?limit=100'
      );
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    staleTime: 5 * 60 * 1000,
  });

  // Adjust filters based on active tab
  const queryFilters = { ...filters };
  if (activeTab === 'open') {
    queryFilters.status = 'open';
  } else if (activeTab === 'in-progress') {
    queryFilters.status = 'in-progress';
  } else if (activeTab === 'waiting') {
    queryFilters.status = 'waiting';
  } else if (activeTab === 'resolved') {
    queryFilters.status = 'resolved';
  } else if (activeTab === 'closed') {
    queryFilters.status = 'closed';
  }

  // Fetch my tickets
  const {
    data: ticketsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<Ticket>>({
    queryKey: ['helpdesk', 'myTickets', queryFilters],
    queryFn: async (): Promise<PaginatedResponse<Ticket>> => {
      const params = new URLSearchParams();
      if (queryFilters.status) params.append('status', queryFilters.status);
      if (queryFilters.priority) params.append('priority', queryFilters.priority);
      if (queryFilters.categoryId) params.append('categoryId', queryFilters.categoryId);
      if (queryFilters.page) params.append('page', queryFilters.page.toString());
      if (queryFilters.limit) params.append('limit', queryFilters.limit.toString());
      if (queryFilters.sort) params.append('sort', queryFilters.sort);

      const response = await apiClient.get<ApiResponse<Ticket[]> & { pagination: PaginationInfo }>(
        `/api/v1/helpdesk/tickets/my?${params.toString()}`
      );

      const responseData = response.data as unknown as {
        success: boolean;
        data: Ticket[];
        pagination: PaginationInfo;
      };

      // Sort tickets by priority: urgent > high > medium > low
      const priorityOrder: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };
      const sortedTickets = Array.isArray(responseData?.data)
        ? [...responseData.data].sort((a, b) => {
            const priorityA = priorityOrder[a.priority] ?? 4;
            const priorityB = priorityOrder[b.priority] ?? 4;
            return priorityA - priorityB;
          })
        : [];

      return {
        data: sortedTickets,
        pagination: responseData?.pagination || {
          page: filters.page || 1,
          limit: filters.limit || 20,
          total: 0,
          totalPages: 0,
        },
      };
    },
    staleTime: 30000,
  });

  // File upload mutation
  const uploadFileMutation = useMutation({
    mutationFn: async (file: File) => {
      const formData = new FormData();
      formData.append('file', file);
      const token = localStorage.getItem('accessToken');
      const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
      const response = await fetch(`${baseURL}/api/v1/helpdesk/upload`, {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });
      const data = await response.json();
      if (!data.success) {
        throw new Error(data.message || 'File upload failed');
      }
      return data.data;
    },
  });

  // Create ticket mutation
  const createTicketMutation = useMutation({
    mutationFn: async (ticketData: {
      subject: string;
      description: string;
      categoryId: string;
      priority: 'low' | 'medium' | 'high' | 'urgent';
      attachments?: string[];
    }) => {
      const response = await apiClient.post<ApiResponse<Ticket>>('/api/v1/helpdesk/tickets', ticketData);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'myTickets'] });
      setIsNewTicketModalOpen(false);
      setNewTicketForm({
        subject: '',
        description: '',
        categoryId: '',
        priority: 'medium',
      });
      setUploadedFiles([]);
      refetch();
    },
  });

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setIsUploading(true);
    try {
      const uploadPromises = Array.from(files).map((file) => uploadFileMutation.mutateAsync(file));
      const results = await Promise.all(uploadPromises);
      setUploadedFiles((prev) => [...prev, ...results]);
    } catch (error) {
      alert((error as Error).message || 'Failed to upload file(s)');
    } finally {
      setIsUploading(false);
      // Reset input
      e.target.value = '';
    }
  };

  const handleRemoveFile = (index: number) => {
    setUploadedFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleCreateTicket = () => {
    if (!newTicketForm.subject.trim() || !newTicketForm.description.trim() || !newTicketForm.categoryId) {
      alert('Please fill in all required fields');
      return;
    }
    createTicketMutation.mutate({
      ...newTicketForm,
      attachments: uploadedFiles.map((f) => f.url),
    });
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffHours < 24) {
      return `Today · ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 2) {
      return `Yesterday · ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 7) {
      return `${Math.floor(diffDays)} days ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  const getCategory = (ticket: Ticket) => {
    if (typeof ticket.categoryId === 'object' && ticket.categoryId !== null) {
      return ticket.categoryId;
    }
    return null;
  };

  const getAssignee = (ticket: Ticket) => {
    if (ticket.assignedTo && typeof ticket.assignedTo === 'object') {
      if ('firstName' in ticket.assignedTo && ticket.assignedTo.firstName) {
        return `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName || ''}`.trim();
      }
      return ticket.assignedTo.email || 'Unassigned';
    }
    return 'Unassigned';
  };

  const handleRowClick = (ticket: Ticket) => {
    setSelectedTicketId(ticket._id);
    setIsDrawerOpen(true);
  };

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false);
    setSelectedTicketId(null);
  };

  if (isError) {
    return (
      <div className="p-6">
        <ErrorState message={error?.message || 'Failed to load tickets'} onRetry={() => refetch()} />
      </div>
    );
  }

  const tickets = ticketsData?.data || [];
  const pagination = ticketsData?.pagination;
  const categories = categoriesData || [];

  const tabs = [
    { id: 'all', label: 'All' },
    { id: 'open', label: 'Open' },
    { id: 'in-progress', label: 'In Progress' },
    { id: 'waiting', label: 'Waiting' },
    { id: 'resolved', label: 'Resolved' },
    { id: 'closed', label: 'Closed' },
  ];

  const columns = [
    {
      header: 'ID',
      accessor: (ticket: Ticket) => <span className="text-sm font-medium text-gray-900">#{ticket._id.slice(-4)}</span>,
    },
    {
      header: 'Subject',
      accessor: (ticket: Ticket) => (
        <span className="text-sm text-gray-900 truncate max-w-xs inline-block" title={ticket.subject}>
          {ticket.subject}
        </span>
      ),
    },
    {
      header: 'Category',
      accessor: (ticket: Ticket) => {
        const category = getCategory(ticket);
        return (
          <span className="text-sm text-gray-900">
            {category && 'name' in category ? `${category.name} - ${category.relatedModule}` : 'N/A'}
          </span>
        );
      },
    },
    {
      header: 'Priority',
      accessor: (ticket: Ticket) => (
        <StatusBadge
          status={ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
          variant={ticket.priority === 'urgent' || ticket.priority === 'high' ? 'error' : ticket.priority === 'medium' ? 'warning' : 'info'}
        />
      ),
    },
    {
      header: 'Status',
      accessor: (ticket: Ticket) => {
        const statusLabels: Record<string, string> = {
          'open': 'Open',
          'in-progress': 'In Progress',
          'waiting': 'Waiting',
          'resolved': 'Resolved',
          'closed': 'Closed',
        };
        return (
          <StatusBadge
            status={statusLabels[ticket.status] || ticket.status}
            variant={
              ticket.status === 'resolved' || ticket.status === 'closed'
                ? 'active'
                : ticket.status === 'in-progress'
                ? 'info'
                : ticket.status === 'waiting'
                ? 'warning'
                : 'warning'
            }
          />
        );
      },
    },
    {
      header: 'Last Updated',
      accessor: (ticket: Ticket) => <span className="text-sm text-gray-600">{formatDate(ticket.updatedAt)}</span>,
    },
    {
      header: 'Assignee',
      accessor: (ticket: Ticket) => <span className="text-sm text-gray-900">{getAssignee(ticket)}</span>,
    },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">My Tickets</h1>
            <p className="text-sm text-gray-600">Submit and track your helpdesk tickets</p>
          </div>
          <button
            onClick={() => setIsNewTicketModalOpen(true)}
            className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
          >
            + New ticket
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200 mb-6">
        <Tabs tabs={tabs} activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab as any)} />
      </div>

      {/* Tickets Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <DataTable columns={columns} data={tickets} onRowClick={handleRowClick} emptyMessage="No tickets found" />

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: Math.max(1, (prev.page || 1) - 1) }))}
                    disabled={pagination.page === 1}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Previous
                  </button>
                  <button
                    onClick={() => setFilters((prev) => ({ ...prev, page: (prev.page || 1) + 1 }))}
                    disabled={pagination.page >= pagination.totalPages}
                    className="px-3 py-1 border border-gray-300 rounded-lg text-sm disabled:opacity-50 disabled:cursor-not-allowed hover:bg-gray-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {/* New Ticket Modal */}
      <Modal
        isOpen={isNewTicketModalOpen}
        onClose={() => {
          setIsNewTicketModalOpen(false);
          setNewTicketForm({
            subject: '',
            description: '',
            categoryId: '',
            priority: 'medium',
          });
          setUploadedFiles([]);
        }}
        title="Create New Ticket"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Category <span className="text-red-500">*</span>
            </label>
            <select
              value={newTicketForm.categoryId}
              onChange={(e) => setNewTicketForm((prev) => ({ ...prev, categoryId: e.target.value }))}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="">Select category</option>
              {categories.map((category) => (
                <option key={category._id} value={category._id}>
                  {category.name} - {category.relatedModule}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Subject <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={newTicketForm.subject}
              onChange={(e) => setNewTicketForm((prev) => ({ ...prev, subject: e.target.value }))}
              placeholder="Brief description of your issue"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Description <span className="text-red-500">*</span>
            </label>
            <textarea
              value={newTicketForm.description}
              onChange={(e) => setNewTicketForm((prev) => ({ ...prev, description: e.target.value }))}
              placeholder="Provide detailed information about your issue"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              rows={6}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Priority</label>
            <select
              value={newTicketForm.priority}
              onChange={(e) =>
                setNewTicketForm((prev) => ({ ...prev, priority: e.target.value as 'low' | 'medium' | 'high' | 'urgent' }))
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Attachments (Optional)</label>
            <div className="border-2 border-dashed border-gray-300 rounded-lg p-4 text-center hover:border-primary-400 transition-colors cursor-pointer relative">
              <input
                type="file"
                multiple
                onChange={handleFileUpload}
                disabled={isUploading}
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.csv,.zip,.rar"
              />
              {isUploading ? (
                <div className="flex items-center justify-center">
                  <Spinner size="sm" />
                  <span className="ml-2 text-sm text-gray-600">Uploading...</span>
                </div>
              ) : (
                <>
                  <p className="text-sm text-gray-500">Click to upload or drag and drop</p>
                  <p className="text-xs text-gray-400 mt-1">Screenshots, documents, etc. (Max 10MB per file)</p>
                </>
              )}
            </div>
            {uploadedFiles.length > 0 && (
              <div className="mt-2 space-y-1">
                {uploadedFiles.map((file, index) => (
                  <div key={index} className="flex items-center justify-between bg-gray-50 px-3 py-2 rounded text-sm">
                    <span className="text-gray-700 truncate flex-1">{file.originalName}</span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(index)}
                      className="ml-2 text-red-600 hover:text-red-700"
                    >
                      Remove
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex items-center justify-end gap-3 pt-4">
            <button
              onClick={() => {
                setIsNewTicketModalOpen(false);
                setNewTicketForm({
                  subject: '',
                  description: '',
                  categoryId: '',
                  priority: 'medium',
                });
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleCreateTicket}
              disabled={!newTicketForm.subject.trim() || !newTicketForm.description.trim() || !newTicketForm.categoryId || createTicketMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {createTicketMutation.isPending ? 'Creating...' : 'Create Ticket'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Ticket Detail Drawer */}
      <TicketDetailDrawer
        ticketId={selectedTicketId}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        isEmployeeView={true}
      />
    </div>
  );
}

