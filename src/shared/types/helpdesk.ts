/**
 * Ticket priority enum
 */
export type TicketPriority = 'low' | 'medium' | 'high' | 'urgent';

/**
 * Ticket status enum
 */
export type TicketStatus = 'open' | 'in-progress' | 'waiting' | 'resolved' | 'closed';

/**
 * Related module enum
 */
export type RelatedModule = 'HR' | 'IT' | 'Payroll' | 'Asset' | 'General' | 'Other';

/**
 * Ticket category interface
 */
export interface TicketCategory {
  _id: string;
  name: string;
  code: string;
  description?: string;
  relatedModule: RelatedModule;
  createdAt: string;
  updatedAt: string;
}

/**
 * Ticket interface
 */
export interface Ticket {
  _id: string;
  subject: string;
  description: string;
  createdBy: string | {
    _id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  employeeId?: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    department?: {
      _id: string;
      name: string;
    } | string;
  };
  categoryId: string | TicketCategory;
  assetId?: string;
  priority: TicketPriority;
  status: TicketStatus;
  assignedTo?: string | {
    _id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  slaDueAt?: string;
  firstResponseAt?: string;
  resolvedAt?: string;
  resolutionSummary?: string;
  attachments?: string[];
  internalNotes?: string;
  tags?: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * Ticket filters
 */
export interface TicketFilters {
  status?: TicketStatus;
  priority?: TicketPriority;
  categoryId?: string;
  assignedTo?: string;
  employeeId?: string;
  createdBy?: string;
  page?: number;
  limit?: number;
  sort?: string;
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
    totalPages: number;
  };
}

