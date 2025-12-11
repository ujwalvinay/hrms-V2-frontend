/**
 * Notification type enum
 */
export type NotificationType = 'info' | 'task' | 'approval' | 'warning' | 'error';

/**
 * Notification interface
 */
export interface Notification {
  _id: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  module?: string;
  entityId?: string;
  isRead: boolean;
  readAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    pages: number;
  };
}

/**
 * Module to route mapping for navigation
 */
export const MODULE_ROUTES: Record<string, (id: string) => string> = {
  leave: (id: string) => {
    // Check if we're in admin or employee layout
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/leave/requests?requestId=${id}`;
    } else {
      return `/employee/leave?requestId=${id}`;
    }
  },
  attendance: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      // Check if it's a request ID (attendance correction request) or record ID
      // For now, we'll assume it's a request ID if it comes from a notification
      // The backend notification service sets entityId to the request ID
      return `/admin/attendance/requests?requestId=${id}`;
    } else {
      return `/employee/attendance?recordId=${id}`;
    }
  },
  recruitment: (id: string) => `/admin/recruitment/candidates/${id}`,
  onboarding: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/onboarding/instances/${id}`;
    } else {
      return `/employee/onboarding/tasks?instanceId=${id}`;
    }
  },
  offboarding: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/offboarding/cases/${id}`;
    } else {
      return `/employee/offboarding/tasks?caseId=${id}`;
    }
  },
  helpdesk: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/helpdesk?ticketId=${id}`;
    } else {
      return `/employee/helpdesk?ticketId=${id}`;
    }
  },
  payroll: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/payroll/runs?runId=${id}`;
    } else {
      return `/employee/payslips?runId=${id}`;
    }
  },
  assets: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      // Navigate to assets inventory page with requestId to open the request modal
      return `/admin/assets?requestId=${id}`;
    } else {
      // Navigate to employee profile with assets tab and requestId
      return `/employee/profile?tab=assets&requestId=${id}`;
    }
  },
  pms: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/performance/reviews?reviewId=${id}`;
    } else {
      return `/employee/performance?reviewId=${id}`;
    }
  },
  projects: (id: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/projects/${id}`;
    } else {
      return `/employee/projects/${id}`;
    }
  },
  holidays: (id?: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/settings/holidays`;
    } else {
      return `/employee/holidays`;
    }
  },
  announcements: (id?: string) => {
    const path = window.location.pathname;
    if (path.startsWith('/admin')) {
      return `/admin/announcements`;
    } else {
      return `/employee/announcements`;
    }
  },
};

