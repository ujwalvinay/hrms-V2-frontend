import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../../shared/hooks/useAuth';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { DataTable } from '../../../shared/components/DataTable';
import { InfoCard } from '../../../shared/components/InfoCard';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { Tabs } from '../../../shared/components/Tabs';
import { Modal } from '../../../shared/components/Modal';
import { TicketFiltersBar } from '../components/TicketFiltersBar';
import { TicketDetailDrawer } from '../components/TicketDetailDrawer';
import type { Ticket, TicketFilters, TicketCategory, PaginatedResponse, TicketStatus, TicketPriority } from '../../../shared/types/helpdesk';
import type { PaginationInfo } from '../../../shared/types/employee';
import type { Employee } from '../../../shared/types/employee';

export function HelpdeskAdminPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { currentUser } = useAuth();
  const { hasAnyRole, can } = usePermissions();
  const [activeTab, setActiveTab] = useState<'all' | 'my' | 'unassigned' | 'sla-risk'>('all');
  const [filters, setFilters] = useState<TicketFilters>({
    page: 1,
    limit: 20,
  });
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);
  const [isNewTicketModalOpen, setIsNewTicketModalOpen] = useState(false);
  const [isFaqModalOpen, setIsFaqModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [isEditCategoryModalOpen, setIsEditCategoryModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<TicketCategory | null>(null);
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    code: '',
    description: '',
    relatedModule: 'General' as 'HR' | 'IT' | 'Payroll' | 'Asset' | 'General' | 'Other',
  });
  const [newTicketForm, setNewTicketForm] = useState({
    employeeId: '',
    categoryId: '',
    subject: '',
    description: '',
    priority: 'medium' as TicketPriority,
    tags: '',
  });
  const [employeeSearch, setEmployeeSearch] = useState('');

  const canManageHelpdesk = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'IT_ADMIN']) || can('helpdesk', 'manage') || can('helpdesk', 'update');

  // Fetch categories
  const { data: categoriesData } = useQuery<TicketCategory[]>({
    queryKey: ['helpdesk', 'categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<TicketCategory[]> & { pagination?: any }>(
        '/api/v1/helpdesk/categories?limit=100'
      );
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Fetch employees for new ticket form
  const { data: employeesData } = useQuery<Employee[]>({
    queryKey: ['employees', 'search', employeeSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (employeeSearch) {
        params.append('search', employeeSearch);
      }
      params.append('limit', '50');
      const response = await apiClient.get<ApiResponse<Employee[]>>(`/api/v1/employees?${params.toString()}`);
      return Array.isArray(response.data.data) ? response.data.data : [];
    },
    enabled: isNewTicketModalOpen,
    staleTime: 30 * 1000,
  });

  // Fetch FAQ entries
  const { data: faqData } = useQuery<any[]>({
    queryKey: ['helpdesk', 'faq'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<any[]>>('/api/v1/helpdesk/faq');
        return Array.isArray(response.data.data) ? response.data.data : [];
      } catch (err: any) {
        if (err?.response?.status === 404) {
          return [];
        }
        throw err;
      }
    },
    enabled: isFaqModalOpen,
    staleTime: 5 * 60 * 1000,
  });

  // Create ticket mutation
  const createTicketMutation = useMutation({
    mutationFn: async (data: typeof newTicketForm) => {
      const response = await apiClient.post<ApiResponse<Ticket>>('/api/v1/helpdesk/tickets', {
        employeeId: data.employeeId,
        categoryId: data.categoryId,
        subject: data.subject,
        description: data.description,
        priority: data.priority,
        tags: data.tags ? data.tags.split(',').map((tag) => tag.trim()).filter(Boolean) : undefined,
      });
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'tickets'] });
      setIsNewTicketModalOpen(false);
      setNewTicketForm({
        employeeId: '',
        categoryId: '',
        subject: '',
        description: '',
        priority: 'medium',
        tags: '',
      });
      setEmployeeSearch('');
      window.alert('Ticket created successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to create ticket');
    },
  });

  // Category mutations
  const createCategoryMutation = useMutation({
    mutationFn: async (data: typeof categoryForm) => {
      const response = await apiClient.post<ApiResponse<TicketCategory>>('/api/v1/helpdesk/categories', data);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'categories'] });
      setIsCategoryModalOpen(false);
      setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
      window.alert('Category created successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to create category');
    },
  });

  const updateCategoryMutation = useMutation({
    mutationFn: async (data: Partial<typeof categoryForm>) => {
      if (!selectedCategory) throw new Error('No category selected');
      const response = await apiClient.patch<ApiResponse<TicketCategory>>(
        `/api/v1/helpdesk/categories/${selectedCategory._id}`,
        data
      );
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'categories'] });
      setIsEditCategoryModalOpen(false);
      setSelectedCategory(null);
      setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
      window.alert('Category updated successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to update category');
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: async (categoryId: string) => {
      await apiClient.delete(`/api/v1/helpdesk/categories/${categoryId}`);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'categories'] });
      window.alert('Category deleted successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to delete category');
    },
  });

  // Adjust filters based on active tab
  const queryFilters = { ...filters };
  if (activeTab === 'my' && currentUser?.id) {
    queryFilters.assignedTo = currentUser.id;
  } else if (activeTab === 'unassigned') {
    // For unassigned, filter tickets without assignedTo
    // We'll filter on the frontend for now
    queryFilters.assignedTo = undefined;
  } else {
    queryFilters.assignedTo = filters.assignedTo;
  }

  // Fetch tickets
  const {
    data: ticketsData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<Ticket>>({
    queryKey: ['helpdesk', 'tickets', queryFilters],
    queryFn: async (): Promise<PaginatedResponse<Ticket>> => {
      const params = new URLSearchParams();
      if (queryFilters.status) params.append('status', queryFilters.status);
      if (queryFilters.priority) params.append('priority', queryFilters.priority);
      if (queryFilters.categoryId) params.append('categoryId', queryFilters.categoryId);
      if (queryFilters.assignedTo) {
        params.append('assignedTo', queryFilters.assignedTo);
      }
      if (queryFilters.employeeId) params.append('employeeId', queryFilters.employeeId);
      if (queryFilters.page) params.append('page', queryFilters.page.toString());
      if (queryFilters.limit) params.append('limit', queryFilters.limit.toString());
      if (queryFilters.sort) params.append('sort', queryFilters.sort);

      const response = await apiClient.get<ApiResponse<Ticket[]> & { pagination: PaginationInfo }>(
        `/api/v1/helpdesk/tickets?${params.toString()}`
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
    staleTime: 30000, // 30 seconds
  });

  // Calculate KPIs from tickets data
  const kpis = {
    openTickets: ticketsData?.data.filter((t) => t.status === 'open' || t.status === 'in-progress').length || 0,
    highPriorityOpen: ticketsData?.data.filter(
      (t) => (t.status === 'open' || t.status === 'in-progress') && (t.priority === 'high' || t.priority === 'urgent')
    ).length || 0,
    awaitingResponse: ticketsData?.data.filter((t) => t.status === 'waiting').length || 0,
    resolvedLast7Days: 0, // Would need backend aggregation
    slaAtRisk: ticketsData?.data.filter((t) => {
      if (!t.slaDueAt) return false;
      const dueDate = new Date(t.slaDueAt);
      const now = new Date();
      const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursUntilDue < 2 && hoursUntilDue > 0 && t.status !== 'resolved' && t.status !== 'closed';
    }).length || 0,
  };

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);
    const diffDays = diffMs / (1000 * 60 * 60 * 24);

    if (diffHours < 1) {
      return 'Just now';
    } else if (diffHours < 24) {
      return `Today · ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 2) {
      return `Yesterday · ${date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}`;
    } else if (diffDays < 7) {
      return `${Math.floor(diffDays)} days ago`;
    } else {
      return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
    }
  };

  const getEmployee = (ticket: Ticket) => {
    if (typeof ticket.employeeId === 'object' && ticket.employeeId !== null) {
      return ticket.employeeId;
    }
    return null;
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

  let tickets = ticketsData?.data || [];
  
  // Filter unassigned tickets if on unassigned tab
  if (activeTab === 'unassigned') {
    tickets = tickets.filter((t) => !t.assignedTo);
  }
  
  // Filter SLA at risk if on sla-risk tab
  if (activeTab === 'sla-risk') {
    tickets = tickets.filter((t) => {
      if (!t.slaDueAt) return false;
      const dueDate = new Date(t.slaDueAt);
      const now = new Date();
      const hoursUntilDue = (dueDate.getTime() - now.getTime()) / (1000 * 60 * 60);
      return hoursUntilDue < 2 && hoursUntilDue > 0 && t.status !== 'resolved' && t.status !== 'closed';
    });
  }

  const pagination = ticketsData?.pagination;
  const categories = categoriesData || [];

  const tabs = [
    { id: 'all', label: 'All tickets' },
    { id: 'my', label: 'My tickets' },
    { id: 'unassigned', label: 'Unassigned' },
    { id: 'sla-risk', label: 'SLA at risk' },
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
      header: 'Requester',
      accessor: (ticket: Ticket) => {
        const employee = getEmployee(ticket);
        if (employee && 'firstName' in employee) {
          const dept = employee.department && typeof employee.department === 'object' ? employee.department.name : 'N/A';
          return (
            <div>
              <div className="text-sm font-medium text-gray-900">
                {employee.firstName} {employee.lastName}
              </div>
              <div className="text-xs text-gray-500">{dept}</div>
            </div>
          );
        }
        return <span className="text-sm text-gray-500">N/A</span>;
      },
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
      accessor: (ticket: Ticket) => (
        <StatusBadge
          status={ticket.status.replace('-', ' ').charAt(0).toUpperCase() + ticket.status.replace('-', ' ').slice(1)}
          variant={
            ticket.status === 'resolved' || ticket.status === 'closed'
              ? 'active'
              : ticket.status === 'in-progress'
              ? 'info'
              : 'warning'
          }
        />
      ),
    },
    {
      header: 'Assignee',
      accessor: (ticket: Ticket) => <span className="text-sm text-gray-900">{getAssignee(ticket)}</span>,
    },
    {
      header: 'Last Updated',
      accessor: (ticket: Ticket) => <span className="text-sm text-gray-600">{formatDate(ticket.updatedAt)}</span>,
    },
  ];

  return (
    <div className="p-6 w-full max-w-full">
      {/* Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Helpdesk & ticketing</h1>
            <p className="text-sm text-gray-600">Submit and track HR / IT issues, or browse FAQs</p>
          </div>
          <div className="flex items-center gap-3">
            {canManageHelpdesk && (
              <button
                onClick={() => {
                  setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
                  setIsCategoryModalOpen(true);
                }}
                className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
              >
                Manage Categories
              </button>
            )}
            <button
              onClick={() => setIsFaqModalOpen(true)}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
            >
              View FAQ
            </button>
            {canManageHelpdesk && (
              <button
                onClick={() => setIsNewTicketModalOpen(true)}
                className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
              >
                + New ticket
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Filters */}
      <TicketFiltersBar
        filters={filters}
        categories={categories}
        onFiltersChange={setFilters}
        onReset={() => setFilters({ page: 1, limit: 20 })}
      />

      {/* KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <InfoCard title="Open tickets">
          <div className="text-2xl font-bold text-gray-900">{kpis.openTickets}</div>
          <div className="text-sm text-gray-600 mt-1">{kpis.highPriorityOpen} high priority</div>
        </InfoCard>
        <InfoCard title="Awaiting employee response">
          <div className="text-2xl font-bold text-gray-900">{kpis.awaitingResponse}</div>
          <div className="text-sm text-gray-600 mt-1">
            {tickets.filter((t) => t.status === 'waiting' && new Date(t.updatedAt).toDateString() === new Date().toDateString())
              .length}{' '}
            due today
          </div>
        </InfoCard>
        <InfoCard title="Resolved last 7 days">
          <div className="text-2xl font-bold text-gray-900">{kpis.resolvedLast7Days}</div>
          <div className="text-sm text-gray-600 mt-1">avg handle 6.2 hrs</div>
        </InfoCard>
        <InfoCard title="SLA at risk">
          <div className="text-2xl font-bold text-red-600">{kpis.slaAtRisk}</div>
          <div className="text-sm text-gray-600 mt-1">breach in &lt; 2 hrs</div>
        </InfoCard>
      </div>

      {/* Tickets Table */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-200">
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Tickets</h2>
              <p className="text-sm text-gray-600 mt-1">HR and IT issues raised by employees</p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600">Bulk actions:</span>
              <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                Change status
              </button>
              <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                Assign owner
              </button>
              <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                Add tag
              </button>
            </div>
          </div>
          <div className="mt-4">
            <Tabs tabs={tabs} activeTab={activeTab} onTabChange={(tab) => setActiveTab(tab as any)} />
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
              data={tickets}
              onRowClick={handleRowClick}
              emptyMessage="No tickets found"
            />

            {/* Pagination */}
            {pagination && pagination.totalPages > 1 && (
              <div className="px-6 py-4 border-t border-gray-200 flex items-center justify-between">
                <div className="text-sm text-gray-700">
                  Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total} tickets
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

      {/* Ticket Detail Drawer */}
      <TicketDetailDrawer
        ticketId={selectedTicketId}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        isEmployeeView={false}
      />

      {/* New Ticket Modal */}
      <Modal
        isOpen={isNewTicketModalOpen}
        onClose={() => {
          setIsNewTicketModalOpen(false);
          setNewTicketForm({
            employeeId: '',
            categoryId: '',
            subject: '',
            description: '',
            priority: 'medium',
            tags: '',
          });
          setEmployeeSearch('');
        }}
        title="Create New Ticket"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Requester (Employee) *</label>
            <input
              type="text"
              value={employeeSearch}
              onChange={(e) => setEmployeeSearch(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 mb-2"
              placeholder="Search employee by name or code"
            />
            <select
              value={newTicketForm.employeeId}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, employeeId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="">Select employee</option>
              {employeesData?.map((emp) => (
                <option key={emp._id} value={emp._id}>
                  {emp.firstName} {emp.lastName} ({emp.employeeCode})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Category *</label>
            <select
              value={newTicketForm.categoryId}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, categoryId: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="">Select category</option>
              {categoriesData?.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name} - {cat.relatedModule}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Subject *</label>
            <input
              type="text"
              value={newTicketForm.subject}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, subject: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Brief description of the issue"
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description *</label>
            <textarea
              value={newTicketForm.description}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, description: e.target.value })}
              rows={5}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="Detailed description of the issue..."
              required
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Priority *</label>
            <select
              value={newTicketForm.priority}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, priority: e.target.value as TicketPriority })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              required
            >
              <option value="low">Low</option>
              <option value="medium">Medium</option>
              <option value="high">High</option>
              <option value="urgent">Urgent</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Tags (comma-separated)</label>
            <input
              type="text"
              value={newTicketForm.tags}
              onChange={(e) => setNewTicketForm({ ...newTicketForm, tags: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., hardware, software, urgent"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setIsNewTicketModalOpen(false);
                setNewTicketForm({
                  employeeId: '',
                  categoryId: '',
                  subject: '',
                  description: '',
                  priority: 'medium',
                  tags: '',
                });
                setEmployeeSearch('');
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => createTicketMutation.mutate(newTicketForm)}
              disabled={
                !newTicketForm.employeeId ||
                !newTicketForm.categoryId ||
                !newTicketForm.subject ||
                !newTicketForm.description ||
                createTicketMutation.isPending
              }
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {createTicketMutation.isPending ? 'Creating...' : 'Create Ticket'}
            </button>
          </div>
        </div>
      </Modal>

      {/* FAQ Modal */}
      <Modal
        isOpen={isFaqModalOpen}
        onClose={() => setIsFaqModalOpen(false)}
        title="Frequently Asked Questions"
        size="lg"
      >
        <div className="space-y-4">
          {faqData && faqData.length > 0 ? (
            <div className="space-y-4">
              {faqData.map((faq: any, index: number) => (
                <div key={faq._id || index} className="border-b border-gray-200 pb-4 last:border-b-0">
                  <h3 className="text-sm font-semibold text-gray-900 mb-2">{faq.question || faq.title}</h3>
                  <p className="text-sm text-gray-700">{faq.answer || faq.content}</p>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8">
              <p className="text-sm text-gray-600">No FAQ entries available at the moment.</p>
              <p className="text-xs text-gray-500 mt-2">
                FAQ entries can be managed from the admin settings or contact your system administrator.
              </p>
            </div>
          )}
        </div>
      </Modal>

      {/* Category Management Modal */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => {
          setIsCategoryModalOpen(false);
          setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
        }}
        title="Manage Ticket Categories"
      >
        <div className="space-y-4">
          <div className="mb-4">
            <button
              onClick={() => {
                setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
                setIsEditCategoryModalOpen(true);
                setIsCategoryModalOpen(false);
                setSelectedCategory(null);
              }}
              className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
            >
              + Add Category
            </button>
          </div>
          <div className="max-h-96 overflow-y-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b">
                <tr>
                  <th className="px-4 py-2 text-left text-gray-600">Name</th>
                  <th className="px-4 py-2 text-left text-gray-600">Code</th>
                  <th className="px-4 py-2 text-left text-gray-600">Module</th>
                  <th className="px-4 py-2 text-left text-gray-600">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {categories.map((category) => (
                  <tr key={category._id}>
                    <td className="px-4 py-2 text-gray-800">{category.name}</td>
                    <td className="px-4 py-2 text-gray-800">{category.code}</td>
                    <td className="px-4 py-2 text-gray-800">{category.relatedModule}</td>
                    <td className="px-4 py-2">
                      <div className="flex gap-2">
                        <button
                          onClick={() => {
                            setSelectedCategory(category);
                            setCategoryForm({
                              name: category.name,
                              code: category.code,
                              description: category.description || '',
                              relatedModule: category.relatedModule,
                            });
                            setIsEditCategoryModalOpen(true);
                            setIsCategoryModalOpen(false);
                          }}
                          className="text-primary-600 hover:text-primary-700 text-sm"
                        >
                          Edit
                        </button>
                        <button
                          onClick={() => {
                            if (window.confirm(`Are you sure you want to delete category "${category.name}"?`)) {
                              deleteCategoryMutation.mutate(category._id);
                            }
                          }}
                          className="text-red-600 hover:text-red-700 text-sm"
                          disabled={deleteCategoryMutation.isPending}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </Modal>

      {/* Add/Edit Category Modal */}
      <Modal
        isOpen={isEditCategoryModalOpen}
        onClose={() => {
          setIsEditCategoryModalOpen(false);
          setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
          setSelectedCategory(null);
        }}
        title={selectedCategory ? 'Edit Category' : 'Add Category'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Name *</label>
            <input
              type="text"
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., Hardware Issue"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Code *</label>
            <input
              type="text"
              value={categoryForm.code}
              onChange={(e) => setCategoryForm({ ...categoryForm, code: e.target.value.toUpperCase() })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              placeholder="e.g., HW"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Related Module *</label>
            <select
              value={categoryForm.relatedModule}
              onChange={(e) =>
                setCategoryForm({
                  ...categoryForm,
                  relatedModule: e.target.value as 'HR' | 'IT' | 'Payroll' | 'Asset' | 'General' | 'Other',
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
            >
              <option value="HR">HR</option>
              <option value="IT">IT</option>
              <option value="Payroll">Payroll</option>
              <option value="Asset">Asset</option>
              <option value="General">General</option>
              <option value="Other">Other</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Description</label>
            <textarea
              value={categoryForm.description}
              onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
              className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500"
              rows={3}
              placeholder="Optional description"
            />
          </div>
          <div className="flex justify-end gap-2">
            <button
              onClick={() => {
                setIsEditCategoryModalOpen(false);
                setCategoryForm({ name: '', code: '', description: '', relatedModule: 'General' });
                setSelectedCategory(null);
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={() => {
                if (!categoryForm.name || !categoryForm.code) {
                  alert('Please fill in name and code');
                  return;
                }
                if (selectedCategory) {
                  updateCategoryMutation.mutate(categoryForm);
                } else {
                  createCategoryMutation.mutate(categoryForm);
                }
              }}
              disabled={!categoryForm.name || !categoryForm.code || createCategoryMutation.isPending || updateCategoryMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              {selectedCategory
                ? updateCategoryMutation.isPending
                  ? 'Updating...'
                  : 'Update'
                : createCategoryMutation.isPending
                ? 'Creating...'
                : 'Create'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

