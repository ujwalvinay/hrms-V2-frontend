/**
 * Project status enum
 */
export type ProjectStatus = 'planned' | 'active' | 'on-hold' | 'completed' | 'cancelled';

/**
 * Project interface
 */
export interface Project {
  _id: string;
  name: string;
  code: string;
  clientName?: string;
  departmentId?: string | {
    _id: string;
    name: string;
    code?: string;
  };
  startDate?: string;
  endDate?: string;
  status: ProjectStatus;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Project assignment interface
 */
export interface ProjectAssignment {
  _id: string;
  projectId: string | Project;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    employeeCode: string;
    department?: { _id: string; name: string };
    designation?: { _id: string; name: string };
  };
  role?: string;
  allocationPercent?: number;
  startDate?: string;
  endDate?: string;
  isPrimary: boolean;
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

