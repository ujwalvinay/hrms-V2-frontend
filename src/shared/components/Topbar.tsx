import { type ReactNode, useState, useEffect, useRef } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { apiClient, type ApiResponse } from '../api/client';
import type { CompanySettings } from '../types/settings';
import type { Notification } from '../types/notifications';
import type { Announcement } from '../types/announcements';
import type { Ticket } from '../types/helpdesk';
import { MODULE_ROUTES } from '../types/notifications';
import { formatDistanceToNow } from 'date-fns';
import { clsx } from 'clsx';
import { Modal } from './Modal';
import { StatusBadge } from './StatusBadge';

type NotificationItem = {
  _id: string;
  title: string;
  description: string;
  timestamp: string;
  category: string;
  module?: string;
  entityId?: string;
  isRead?: boolean;
  type?: string;
  priority?: string;
};

interface TopbarProps {
  searchPlaceholder?: string;
  dateFilters?: ReactNode;
  userInfo?: {
    name?: string;
    email: string;
    role?: string;
    avatar?: string;
  };
  onSearch?: (query: string) => void;
  onLogout?: () => void;
  className?: string;
}

export function Topbar({
  searchPlaceholder = 'Search...',
  dateFilters,
  userInfo,
  onSearch,
  onLogout,
  className = '',
}: TopbarProps) {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [notificationDropdownOpen, setNotificationDropdownOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [selectedNotification, setSelectedNotification] = useState<NotificationItem | null>(null);
  const [isNotificationModalOpen, setIsNotificationModalOpen] = useState(false);
  const [selectedAnnouncement, setSelectedAnnouncement] = useState<Announcement | null>(null);
  const [isAnnouncementModalOpen, setIsAnnouncementModalOpen] = useState(false);
  const [selectedTicket, setSelectedTicket] = useState<Ticket | null>(null);
  const [isTicketModalOpen, setIsTicketModalOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  void onLogout; // silence unused lint

  // Fetch only UNREAD notifications for topbar bell
  const { data: notificationsData, isLoading: isLoadingNotifications, error: notificationsError } = useQuery<{ data: Notification[] }>({
    queryKey: ['notifications', 'my', 'unread'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<Notification[]>>(
          '/api/v1/notifications/my?unreadOnly=true&limit=10'
        );
        const notifications = Array.isArray(response.data.data) ? response.data.data : [];
        const normalizedNotifications = notifications.map((n) => ({
          ...n,
          entityId: n.entityId ? String(n.entityId) : undefined,
        }));
        return { data: normalizedNotifications };
      } catch (error) {
        console.error('Failed to fetch notifications in Topbar:', error);
        return { data: [] };
      }
    },
    // Realtime-ish: poll only when dropdown is open; otherwise rely on focus/mount
    refetchInterval: notificationDropdownOpen ? 5000 : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
    refetchOnMount: true,
    staleTime: 30 * 1000,
    retry: 1,
  });

  // Build list - only unread notifications from backend
  const backendNotifications = notificationsData?.data || [];

  // Transform backend notifications for display (already filtered to unread by API)
  const transformedNotifications = backendNotifications.map((notif) => ({
    _id: notif._id,
    type: (notif.module || 'system') as 'leave' | 'announcement' | 'recruitment' | 'system' | 'timesheet',
    title: notif.title,
    description: notif.message,
    timestamp: notif.createdAt,
    priority: notif.type === 'error' ? 'urgent' : notif.type === 'warning' ? 'reminder' : 'info' as const,
    category: notif.module || 'System',
    entityId: notif.entityId,
    module: notif.module,
    isRead: notif.isRead,
    notificationType: notif.type,
  }));

  // Add announcements to notifications list (treat as unread)
  const allNotifications = transformedNotifications;

  // All notifications in topbar are unread (API already filters)
  const unreadCount = allNotifications.length;
  const latestNotifications = allNotifications
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
    .slice(0, 5); // Show latest 5 unread

  const markReadMutation = useMutation({
    mutationFn: async (notificationIds: string[]) => {
      await apiClient.post(`/api/v1/notifications/mark-read`, { notificationIds });
    },
    onSuccess: () => {
      // Invalidate both unread and all notifications queries
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'unread'] });
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'all'] });
    },
  });

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setNotificationDropdownOpen(false);
      }
      if (!(event.target as HTMLElement).closest('.user-menu-toggle')) {
        setUserMenuOpen(false);
      }
    };

    if (notificationDropdownOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      // Refetch notifications and announcements when dropdown opens (user is actively viewing)
      queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'unread'] });
      queryClient.invalidateQueries({ queryKey: ['announcements', 'topbar'] });
      // Don't auto-mark as read - only mark when user clicks to view details
    }

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [notificationDropdownOpen, latestNotifications, queryClient]);

  const handleNotificationClick = (notification: NotificationItem) => {
    // Close dropdown
    setNotificationDropdownOpen(false);
    
    // Handle announcements differently - show modal instead of navigating
    if (notification.module === 'announcement' && notification.entityId) {
      if (!notification.isRead) {
        markReadMutation.mutate([notification._id]);
      }
      apiClient
        .get<ApiResponse<Announcement>>(`/api/v1/announcements/${notification.entityId}`)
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
    if (notification.module === 'helpdesk' && notification.entityId) {
      // Mark as read immediately when clicked
      if (!notification.isRead) {
        markReadMutation.mutate([notification._id]);
      }
      // Fetch the ticket details
      apiClient.get<ApiResponse<Ticket>>(`/api/v1/helpdesk/tickets/${notification.entityId}`)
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
    
    // Mark as read immediately when clicked (only for actual notifications, not announcements)
    if (!notification.isRead && notification.module !== 'announcement') {
      markReadMutation.mutate([notification._id]);
    }
    
    // Navigate to the relevant module/entity
    try {
      if (notification.module && notification.entityId) {
        const routeFn = MODULE_ROUTES[notification.module];
        if (routeFn) {
          // Ensure we use the correct context (admin vs employee)
          // The route function will check window.location.pathname, but we need to ensure
          // it uses the current context, not the notification's context
          const targetPath = routeFn(notification.entityId);
          navigate(targetPath);
          return;
        }
      }
      // Fallback to notifications page - use current context
      navigate(getNotificationPath());
    } catch (error) {
      console.error('Error navigating from notification:', error);
      navigate(getNotificationPath());
    }
  };

  const handleViewDetails = () => {
    if (!selectedNotification) return;
    
    try {
      if (selectedNotification.module) {
        const routeFn = MODULE_ROUTES[selectedNotification.module];
        if (routeFn) {
          navigate(routeFn(selectedNotification.entityId || ''));
        } else {
          navigate(getNotificationPath());
        }
      } else if (selectedNotification.type === 'leave') {
        navigate('/admin/leave/approvals');
      } else if (selectedNotification.type === 'recruitment') {
        navigate('/admin/recruitment/jobs');
      } else {
        navigate(getNotificationPath());
      }
    } catch (error) {
      console.error('Error navigating from notification:', error);
      navigate(getNotificationPath());
    }
    setIsNotificationModalOpen(false);
    setSelectedNotification(null);
  };

  const getNotificationPath = () => {
    // Determine if we're in admin or employee layout based on current path
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return '/admin/notifications';
    } else if (path.startsWith('/employee')) {
      return '/employee/notifications';
    }
    // If we can't determine, check if we're in admin context by checking the notification module
    // Default to admin for now, but this should be improved with user context
    return '/admin/notifications';
  };

  const isAdminContext = () => {
    const path = window.location.pathname;
    return path.startsWith('/admin');
  };
  // Fetch company settings for logo and name
  const { data: companySettings } = useQuery<CompanySettings | null>({
    queryKey: ['settings', 'company'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<CompanySettings>>('/api/v1/settings/company');
        return response.data.data || null;
      } catch {
        // Return default if permission denied or error
        return null;
      }
    },
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
    retry: false,
  });

  // Normalize logo URL - ensure it uses the correct API base URL
  let companyLogo = companySettings?.logoUrl;
  if (companyLogo) {
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    // If URL contains localhost:3000, replace with API base URL (handles different ports)
    if (companyLogo.includes('localhost:3000')) {
      companyLogo = companyLogo.replace(/http:\/\/localhost:3000/g, apiBaseUrl);
    } else if (!companyLogo.startsWith('http')) {
      // If it's a relative path, make it absolute
      companyLogo = `${apiBaseUrl}${companyLogo.startsWith('/') ? '' : '/'}${companyLogo}`;
    }
  }
  const companyName = companySettings?.companyName || 'PeopleFlow Employee Directory';

  const normalizeUrl = (url?: string | null) => {
    if (!url) return undefined;
    if (url.startsWith('http://') || url.startsWith('https://')) return url;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    const cleaned = url.startsWith('/') ? url : `/${url}`;
    return `${apiBaseUrl}${cleaned}`;
  };

  return (
    <header
      className={`h-16 bg-white border-b border-gray-200 flex items-center justify-between px-6 sticky top-0 z-10 min-w-0 ${className}`}
    >
      {/* Left section: Logo + Title + Date Filters */}
      <div className="flex items-center gap-6 flex-1 min-w-0">
        {/* Company Logo and Name */}
        <div className="flex items-center gap-3">
          {companyLogo ? (
            <img 
              src={companyLogo} 
              alt={companyName} 
              className="w-10 h-10 object-contain"
              onError={(e) => {
                console.error('Failed to load company logo:', companyLogo);
                console.error('Image error:', e);
              }}
              onLoad={() => {
                console.log('Company logo loaded successfully:', companyLogo);
              }}
            />
          ) : (
            <div className="w-10 h-10 bg-primary-600 rounded-lg flex items-center justify-center">
              <span className="text-white font-bold text-sm">HR</span>
            </div>
          )}
          <span className="text-lg font-semibold text-gray-900">{companyName}</span>
        </div>

        {/* Search Bar */}
        {onSearch && (
          <div className="flex-1 max-w-md min-w-0">
            <input
              type="text"
              placeholder={searchPlaceholder}
              onChange={(e) => onSearch(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
            />
          </div>
        )}
      </div>

      {/* Right section: Notification + User Profile */}
      <div className="flex items-center gap-4">
        {/* Notification Icon with Dropdown */}
          <div className="relative" ref={dropdownRef}>
          <button
            onClick={() => {
              setNotificationDropdownOpen(!notificationDropdownOpen);
              // Refresh notifications when user clicks the bell (they're actively checking)
              if (!notificationDropdownOpen) {
                queryClient.invalidateQueries({ queryKey: ['notifications', 'my', 'topbar'] });
              }
            }}
            className="relative p-2 text-gray-600 hover:text-gray-900 hover:bg-gray-100 rounded-lg transition-colors"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
              />
            </svg>
            {unreadCount > 0 && (
              <span className="absolute top-1.5 right-1.5 w-5 h-5 bg-red-500 text-white text-xs font-semibold rounded-full flex items-center justify-center">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>

          {/* Notification Dropdown */}
          {notificationDropdownOpen && (
            <div className="absolute right-0 mt-2 w-80 bg-white rounded-lg shadow-lg border border-gray-200 z-50 max-h-96 overflow-y-auto">
              <div className="p-4 border-b border-gray-200 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">Notifications</h3>
                <button
                  onClick={() => navigate(getNotificationPath())}
                  className="text-xs text-primary-600 hover:text-primary-700"
                >
                  View all
                </button>
              </div>
              <div className="divide-y divide-gray-200">
                {isLoadingNotifications ? (
                  <div className="p-4 text-center text-sm text-gray-500">Loading notifications...</div>
                ) : notificationsError ? (
                  <div className="p-4 text-center text-sm text-red-500">
                    Failed to load notifications
                    <p className="text-xs text-gray-400 mt-1">Please refresh the page</p>
                  </div>
                ) : latestNotifications.length === 0 ? (
                  <div className="p-4 text-center text-sm text-gray-500">
                    No notifications
                    <p className="text-xs text-gray-400 mt-1">You're all caught up!</p>
                  </div>
                ) : (
                  latestNotifications.map((notification) => (
                    <button
                      key={notification._id}
                      onClick={() => handleNotificationClick(notification)}
                      className={clsx(
                        'w-full p-4 text-left hover:bg-gray-50 transition-colors',
                        !notification.isRead && 'bg-blue-50'
                      )}
                    >
                      <div className="flex items-start gap-2">
                        {!notification.isRead && (
                          <span className="w-2 h-2 bg-primary-600 rounded-full mt-1.5 flex-shrink-0"></span>
                        )}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-semibold text-gray-900">
                            {notification.title}
                          </p>
                          <p className="text-xs text-gray-500 mt-1 line-clamp-2">{notification.description}</p>
                          <div className="flex items-center gap-2 mt-2">
                            <span className="text-xs px-2 py-0.5 bg-gray-100 text-gray-600 rounded">
                              {notification.category}
                            </span>
                            <span className="text-xs text-gray-400">
                              {formatDistanceToNow(new Date(notification.timestamp), { addSuffix: true })}
                            </span>
                          </div>
                        </div>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Notification Details Modal */}
          {isNotificationModalOpen && selectedNotification && (
            <Modal
              isOpen={isNotificationModalOpen}
              onClose={() => {
                setIsNotificationModalOpen(false);
                setSelectedNotification(null);
              }}
              title={selectedNotification.title}
              size="md"
            >
              <div className="space-y-4">
                <div>
                  <p className="text-sm text-gray-600 whitespace-pre-wrap">{selectedNotification.description}</p>
                </div>
                <div className="flex items-center gap-4 text-xs text-gray-500">
                  <span>Category: {selectedNotification.category}</span>
                  <span>•</span>
                  <span>{formatDistanceToNow(new Date(selectedNotification.timestamp), { addSuffix: true })}</span>
                </div>
                <div className="flex justify-end gap-2 pt-4 border-t">
                  <button
                    onClick={() => {
                      setIsNotificationModalOpen(false);
                      setSelectedNotification(null);
                    }}
                    className="px-4 py-2 text-sm border border-gray-300 rounded-md hover:bg-gray-50"
                  >
                    Close
                  </button>
                  {selectedNotification.module && (
                    <button
                      onClick={handleViewDetails}
                      className="px-4 py-2 text-sm bg-primary-600 text-white rounded-md hover:bg-primary-700"
                    >
                      View Details
                    </button>
                  )}
                </div>
              </div>
            </Modal>
          )}
        </div>

        {/* User Profile */}
        {userInfo && (
          <div className="relative">
            <button
              onClick={() => {
                setNotificationDropdownOpen(false);
                setUserMenuOpen((prev) => !prev);
              }}
              className="flex items-center gap-3 user-menu-toggle"
            >
              <div className="text-right">
                {userInfo.name && <p className="text-sm font-medium text-gray-900">{userInfo.name}</p>}
                {userInfo.role && <p className="text-xs text-gray-500">{userInfo.role}</p>}
              </div>
              <div className="h-10 w-10 rounded-full bg-primary-600 flex items-center justify-center text-white font-semibold overflow-hidden">
                {userInfo.avatar ? (
                  <img src={normalizeUrl(userInfo.avatar)} alt={userInfo.name} className="h-full w-full object-cover" />
                ) : (
                  userInfo.name?.charAt(0).toUpperCase() || userInfo.email.charAt(0).toUpperCase()
                )}
              </div>
            </button>
            {userMenuOpen && (
              <div className="absolute right-0 mt-2 w-40 bg-white border border-gray-200 rounded-lg shadow-lg z-20">
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    const path = window.location.pathname.startsWith('/admin')
                      ? '/admin/profile'
                      : '/employee/profile';
                    navigate(path);
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  My profile
                </button>
                <button
                  onClick={() => {
                    setUserMenuOpen(false);
                    onLogout && onLogout();
                  }}
                  className="w-full text-left px-4 py-2 text-sm text-gray-700 hover:bg-gray-50"
                >
                  Logout
                </button>
              </div>
            )}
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
              <span>{formatDistanceToNow(new Date(selectedAnnouncement.createdAt), { addSuffix: true })}</span>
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
                <p className="text-gray-900">{formatDistanceToNow(new Date(selectedTicket.createdAt), { addSuffix: true })}</p>
              </div>
              <div>
                <label className="block text-xs font-medium text-gray-700 mb-1">Last Updated</label>
                <p className="text-gray-900">{formatDistanceToNow(new Date(selectedTicket.updatedAt), { addSuffix: true })}</p>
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
    </header>
  );
}
