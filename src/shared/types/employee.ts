/**
 * Employee interface matching backend response
 */
export interface Employee {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: string;
  address?: {
    street?: string;
    city?: string;
    state?: string;
    country?: string;
    zipCode?: string;
  };
  employeeCode: string;
  department: {
    _id: string;
    name: string;
  } | string;
  designation: {
    _id: string;
    name: string;
  } | string;
  manager?: {
    _id: string;
    firstName: string;
    lastName: string;
  } | string | null;
  joinDate: string;
  employmentType: 'full-time' | 'part-time' | 'contract' | 'intern' | 'consultant';
  status: 'active' | 'inactive' | 'on-leave' | 'terminated' | 'resigned';
  userId?: string | null;
  profilePhotoUrl?: string | null;
  createdAt: string;
  updatedAt: string;
}

/**
 * Employee list filters
 */
export interface EmployeeFilters {
  search?: string;
  department?: string;
  designation?: string;
  status?: Employee['status'];
  employmentType?: string;
  manager?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Pagination info
 */
export interface PaginationInfo {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Paginated response (for API responses)
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: PaginationInfo;
}

/**
 * Employees API response structure
 * Backend returns: { success: true, data: Employee[], pagination: {...} }
 */
export interface EmployeesApiResponse {
  employees: Employee[];
  pagination: PaginationInfo;
}
