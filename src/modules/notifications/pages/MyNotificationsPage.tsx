import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { formatDistanceToNow } from 'date-fns';
import clsx from 'clsx';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { Modal } from '../../../shared/components/Modal';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import type { Notification } from '../../../shared/types/notifications';
import type { Announcement } from '../../../shared/types/announcements';
import type { Ticket } from '../../../shared/types/helpdesk';
import { MODULE_ROUTES } from '../../../shared/types/notifications';

type ModuleFilter =
  | 'all'
  | 'leave'
  | 'attendance'
  | 'helpdesk'
  | 'payroll'
  | 'pms'
  | 'onboarding'
  | 'offboarding'
  | 'announcements'
  | 'system';

export default function MyNotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState<'all' | 'unread'>('all');
  const [moduleFilter, setModuleFilter] = useState<ModuleFilter>('all');
  const [page, setPage] = useState(1);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<{
    data: Notification[];
    pagination?: { page: number; totalPages: number; total: number; limit: number };
  }>({
    queryKey: ['notifications', 'my', 'all', { statusFilter, moduleFilter, page }],
    queryFn: async () => {
      const res = await apiClient.get<ApiResponse<Notification[]> & { pagination?: any }>(
        '/api/v1/notifications/my',
        {
          params: {
            unreadOnly: statusFilter === 'unread' ? true : undefined,
            module: moduleFilter === 'all' ? undefined : moduleFilter,
            page,
            limit: 20,
          },
        }
      );
      const list = Array.isArray(res.data.data)
        ? res.data.data.map((n) => ({ ...n, entityId: n.entityId ? String(n.entityId) : undefined }))
        : [];
      return { data: list, pagination: res.data.pagination };
    },
    placeholderData: (previousData) => previousData,
    staleTime: 30 * 1000,
  });

  const notifications = data?.data ?? [];
  const pagination = data?.pagination;

  const markReadMutation = useMutation({
    mutationFn: (ids: string[]) => apiClient.post('/api/v1/notifications/mark-read', { notificationIds: ids }),
    onSuccess: () => {
      // Invalidate all notification queries
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'unread'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'all'] });
    },
  });

  const markAllMutation = useMutation({
    mutationFn: () => apiClient.post('/api/v1/notifications/mark-all-read'),
    onSuccess: () => {
      // Invalidate all notification queries
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'unread'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'all'] });
    },
  });

  const formatTimeAgo = (timestamp: string) => formatDistanceToNow(new Date(timestamp), { addSuffix: true });

  const navigateToModule = (notif: Notification) => {
    const mod = notif.module;
    const path = window.location.pathname;
    const isAdmin = path.startsWith('/admin');
    
    // Handle announcements differently - show modal instead of navigating
    if (mod === 'announcement' && notif.entityId) {
      if (!notif.isRead) {
        markReadMutation.mutate([notif._id]);
      }
      apiClient
        .get<ApiResponse<Announcement>>(`/api/v1/announcements/${notif.entityId}`)
        .then((response) => {
          if (response.data.data) {
            setSelectedAnnouncement(response.data.data);
            setIsAnnouncementModalOpen(true);
          }
        })
        .catch((error) => {
          console.error('Failed to fetch announcement:', error);
        });
      return;
    }
    
    // Handle helpdesk tickets differently - show modal instead of navigating
    if (mod === 'helpdesk' && notif.entityId) {
      // Mark as read immediately when clicked
      if (!notif.isRead) {
        markReadMutation.mutate([notif._id]);
      }
      // Fetch the ticket details
      apiClient.get<ApiResponse<Ticket>>(`/api/v1/helpdesk/tickets/${notif.entityId}`)
        .then((response) => {
          if (response.data.data) {
            setSelectedTicket(response.data.data);
            setIsTicketModalOpen(true);
          }
        })
        .catch((error) => {
          console.error('Failed to fetch ticket:', error);
        });
      return;
    }
    
    // Use MODULE_ROUTES for consistent routing
    if (mod && notif.entityId) {
      const routeFn = MODULE_ROUTES[mod];
      if (routeFn) {
        navigate(routeFn(notif.entityId));
        return;
      }
    }
    
    // Fallback routing
    switch (mod) {
      case 'leave':
        navigate(isAdmin ? '/admin/leave/requests' : '/employee/leave');
        break;
      case 'attendance':
        navigate(isAdmin ? '/admin/attendance/logs' : '/employee/attendance');
        break;
      case 'helpdesk':
        navigate(isAdmin ? '/admin/helpdesk' : '/employee/tickets');
        break;
      case 'payroll':
        navigate(isAdmin ? '/admin/payroll/runs' : '/employee/payslips');
        break;
      case 'pms':
        navigate(isAdmin ? '/admin/performance/reviews' : '/employee/performance');
        break;
      case 'assets':
        navigate(isAdmin ? '/admin/assets' : '/employee/profile?tab=assets');
        break;
      case 'projects':
        navigate(isAdmin ? '/admin/projects' : '/employee/projects');
        break;
      case 'onboarding':
        navigate(isAdmin ? '/admin/onboarding' : '/employee/onboarding');
        break;
      case 'offboarding':
        navigate(isAdmin ? '/admin/offboarding' : '/employee/offboarding');
        break;
      default:
        navigate(isAdmin ? '/admin/notifications' : '/employee/notifications');
    }
  };

  const moduleOptions: ModuleFilter[] = [
    'all',
    'leave',
    'attendance',
    'helpdesk',
    'payroll',
    'pms',
    'onboarding',
    'offboarding',
    'announcements',
    'system',
  ];

  if (isLoading) {
    return (
      <PageShell title="Notifications">
        <div className="flex justify-center py-12">
          <Spinner />
        </div>
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Notifications">
        <ErrorState
          message={(error as Error)?.message || 'Failed to load notifications'}
          onRetry={() => refetch()}
        />
      </PageShell>
    );
  }

  return (
    <PageShell
      title="Notifications"
      headerActions={
        <button
          onClick={() => markAllMutation.mutate()}
          disabled={markAllMutation.isPending || notifications.length === 0}
          className="px-3 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50 disabled:opacity-50"
        >
          {markAllMutation.isPending ? 'Marking…' : 'Mark all as read'}
        </button>
      }
    >
      <div className="p-6 space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex gap-2">
            {(['all', 'unread'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => {
                  setStatusFilter(tab);
                  setPage(1);
                }}
                className={clsx(
                  'px-3 py-1.5 text-sm rounded-lg',
                  statusFilter === tab
                    ? 'bg-primary-100 text-primary-700 border border-primary-200'
                    : 'text-gray-700 border border-gray-200 hover:bg-gray-50'
                )}
              >
                {tab === 'all' ? 'All' : 'Unread'}
              </button>
            ))}
          </div>
          <select
            value={moduleFilter}
            onChange={(e) => {
              setModuleFilter(e.target.value as ModuleFilter);
              setPage(1);
            }}
            className="px-3 py-2 text-sm border border-gray-300 rounded-md"
          >
            {moduleOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt === 'all' ? 'All modules' : opt.charAt(0).toUpperCase() + opt.slice(1)}
              </option>
            ))}
          </select>
        </div>

        <div className="bg-white rounded-lg border border-gray-200 shadow-sm divide-y">
          {notifications.length === 0 ? (
            <div className="p-6 text-center text-sm text-gray-500">You don’t have any notifications yet.</div>
          ) : (
            notifications.map((notif) => (
              <div
                key={notif._id}
                className={clsx(
                  'p-4 flex items-start gap-3 cursor-pointer hover:bg-gray-50',
                  !notif.isRead && 'bg-blue-50'
                )}
                onClick={() => {
                  if (!notif.isRead) markReadMutation.mutate([notif._id]);
                  navigateToModule(notif);
                }}
              >
                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className={clsx('text-sm font-semibold', !notif.isRead ? 'text-gray-900' : 'text-gray-700')}>
                        {notif.title}
                      </div>
                      <div className="text-sm text-gray-600 line-clamp-2">{notif.message}</div>
                    </div>
                    <div className="text-xs text-gray-500 whitespace-nowrap">{formatTimeAgo(notif.createdAt)}</div>
                  </div>
                  <div className="mt-1 flex items-center gap-2 text-xs text-gray-500">
                    <span className="px-2 py-0.5 bg-gray-100 rounded">{notif.module || 'system'}</span>
                    {!notif.isRead && <span className="text-primary-600 font-semibold">Unread</span>}
                  </div>
                </div>
                {!notif.isRead && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      markReadMutation.mutate([notif._id]);
                    }}
                    className="text-xs text-primary-600 hover:text-primary-700"
                  >
                    Mark read
                  </button>
                )}
              </div>
            ))
          )}
        </div>

        {pagination && pagination.totalPages > 1 && (
          <div className="flex items-center justify-between text-sm text-gray-600">
            <div>
              Page {pagination.page} of {pagination.totalPages}
            </div>
            <div className="flex gap-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="px-3 py-1.5 border border-gray-300 rounded disabled:opacity-50"
              >
                Prev
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => setPage((p) => p + 1)}
                className="px-3 py-1.5 border border-gray-300 rounded disabled:opacity-50"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Announcement Details Modal */}
      {isAnnouncementModalOpen && selectedAnnouncement && (
        <Modal
          isOpen={isAnnouncementModalOpen}
          onClose={() => {
            setIsAnnouncementModalOpen(false);
            setSelectedAnnouncement(null);
          }}
          title={selectedAnnouncement.title}
          size="md"
        >
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedAnnouncement.message}</p>
            </div>
            <div className="flex items-center justify-between text-xs text-gray-500 pt-4 border-t border-gray-200">
              <div className="flex items-center gap-4">
                <span>Category: Announcement</span>
                {typeof selectedAnnouncement.createdBy === 'object' && selectedAnnouncement.createdBy.email && (
                  <>
                    <span>•</span>
                    <span>By: {selectedAnnouncement.createdBy.email}</span>
                  </>
                )}
              </div>
              <span>{formatTimeAgo(selectedAnnouncement.createdAt)}</span>
            </div>
            <div className="flex justify-end pt-2">
              <button
                onClick={() => {
                  setIsAnnouncementModalOpen(false);
                  setSelectedAnnouncement(null);
                }}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                Close
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* Ticket Details Modal */}
      {isTicketModalOpen && selectedTicket && (
        <Modal
          isOpen={isTicketModalOpen}
          onClose={() => {
            setIsTicketModalOpen(false);
            setSelectedTicket(null);
          }}
          title={`Ticket #${selectedTicket._id.slice(-4)}`}
          size="lg"
        >
          <div className="space-y-4">
            <div>
              <h3 className="text-lg font-semibold text-gray-900 mb-2">{selectedTicket.subject}</h3>
              <div className="flex items-center gap-2 mb-4">
                <StatusBadge
                  status={selectedTicket.status.replace('-', ' ').charAt(0).toUpperCase() + selectedTicket.status.replace('-', ' ').slice(1)}
                  variant={
                    selectedTicket.status === 'resolved' || selectedTicket.status === 'closed'
                      ? 'active'
                      : selectedTicket.status === 'in-progress'
                      ? 'info'
                      : 'warning'
                  }
                />
                <StatusBadge
                  status={selectedTicket.priority.charAt(0).toUpperCase() + selectedTicket.priority.slice(1)}
                  variant={selectedTicket.priority === 'urgent' || selectedTicket.priority === 'high' ? 'error' : selectedTicket.priority === 'medium' ? 'warning' : 'info'}
                />
              </div>
            </div>
            
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Category</label>
                <p className="text-gray-900">
                  {typeof selectedTicket.categoryId === 'object' && selectedTicket.categoryId
                    ? `${(selectedTicket.categoryId as any).name} - ${(selectedTicket.categoryId as any).relatedModule}`
                    : 'N/A'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Assigned To</label>
                <p className="text-gray-900">
                  {selectedTicket.assignedTo && typeof selectedTicket.assignedTo === 'object'
                    ? (selectedTicket.assignedTo as any).email || `${(selectedTicket.assignedTo as any).firstName || ''} ${(selectedTicket.assignedTo as any).lastName || ''}`.trim() || 'Unassigned'
                    : 'Unassigned'}
                </p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Created</label>
                <p className="text-gray-900">{formatTimeAgo(selectedTicket.createdAt)}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Last Updated</label>
                <p className="text-gray-900">{formatTimeAgo(selectedTicket.updatedAt)}</p>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-gray-700 mb-1">Description</label>
              <p className="text-sm text-gray-600 whitespace-pre-wrap bg-gray-50 p-3 rounded-md">{selectedTicket.description}</p>
            </div>

            {selectedTicket.attachments && selectedTicket.attachments.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Attachments</label>
                <div className="space-y-2">
                  {selectedTicket.attachments.map((attachment, index) => (
                    <div key={index} className="flex items-center justify-between bg-gray-50 p-2 rounded-md">
                      <span className="text-sm text-gray-700 truncate flex-1">
                        {attachment.split('/').pop() || `Attachment ${index + 1}`}
                      </span>
                      <a
                        href={attachment}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="ml-2 px-3 py-1 text-xs bg-primary-600 text-white rounded hover:bg-primary-700"
                      >
                        View
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {selectedTicket.tags && selectedTicket.tags.length > 0 && (
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Tags</label>
                <div className="flex flex-wrap gap-2">
                  {selectedTicket.tags.map((tag, idx) => (
                    <span key={idx} className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium bg-blue-100 text-blue-800">
                      {tag}
                    </span>
                  ))}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2 pt-4 border-t border-gray-200">
              <button
                onClick={() => {
                  setIsTicketModalOpen(false);
                  setSelectedTicket(null);
                }}
                className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Close
              </button>
              <button
                onClick={() => {
                  setIsTicketModalOpen(false);
                  setSelectedTicket(null);
                  // Navigate to the helpdesk page
                  const path = window.location.pathname;
                  if (path.startsWith('/admin')) {
                    navigate(`/admin/helpdesk?ticketId=${selectedTicket._id}`);
                  } else {
                    navigate(`/employee/helpdesk/my-tickets?ticketId=${selectedTicket._id}`);
                  }
                }}
                className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
              >
                View Full Details
              </button>
            </div>
          </div>
        </Modal>
      )}
    </PageShell>
  );
}
