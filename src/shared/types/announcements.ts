/**
 * Announcement interface
 */
export interface Announcement {
  _id: string;
  title: string;
  message: string;
  createdBy: string | {
    _id: string;
    email: string;
  };
  audienceType: 'all' | 'departments';
  targetDepartments?: string[] | Array<{ _id: string; name: string; code?: string }>;
  isActive: boolean;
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

