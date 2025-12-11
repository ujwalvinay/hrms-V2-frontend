/**
 * Company settings interface
 */
export interface CompanySettings {
  _id?: string;
  companyName: string;
  legalName?: string;
  defaultEmail?: string;
  website?: string;
  logoUrl?: string;
  timezone: string;
  defaultLocale?: string;
  dateFormat?: string;
  timeFormat?: string;
  workWeekDays: string[]; // e.g., ['monday', 'tuesday', 'wednesday', 'thursday', 'friday']
  defaultWorkDayHours?: number;
  defaultShiftType?: string;
  weekStartDay?: 'monday' | 'sunday';
  defaultLeaveYearStart?: string; // e.g., "01-01" for Jan 1
  defaultLeavePolicyId?: string;
  defaultAttendanceGraceMinutes?: number;
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Update company settings request
 */
export interface UpdateCompanySettingsRequest {
  companyName?: string;
  legalName?: string;
  defaultEmail?: string;
  website?: string;
  logoUrl?: string;
  timezone?: string;
  defaultLocale?: string;
  dateFormat?: string;
  timeFormat?: string;
  workWeekDays?: string[];
  defaultWorkDayHours?: number;
  defaultShiftType?: string;
  weekStartDay?: 'monday' | 'sunday';
  defaultLeaveYearStart?: string;
  defaultLeavePolicyId?: string;
  defaultAttendanceGraceMinutes?: number;
}

/**
 * Department interface
 */
export interface Department {
  _id: string;
  name: string;
  code: string;
  parentDepartmentId?: string | Department;
  parentDept?: string | Department; // Backend field name
  status: 'active' | 'inactive';
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Create department request
 */
export interface CreateDepartmentRequest {
  name: string;
  code: string;
  parentDepartmentId?: string;
  status?: 'active' | 'inactive';
  description?: string;
}

/**
 * Update department request
 */
export interface UpdateDepartmentRequest {
  name?: string;
  code?: string;
  parentDepartmentId?: string | null;
  status?: 'active' | 'inactive';
  description?: string;
}

/**
 * Designation interface
 */
export interface Designation {
  _id: string;
  name: string;
  level?: number;
  departmentId?: string | Department;
  departmentRef?: string | Department; // Backend field name
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Create designation request
 */
export interface CreateDesignationRequest {
  name: string;
  level?: number;
  departmentId?: string;
  description?: string;
}

/**
 * Update designation request
 */
export interface UpdateDesignationRequest {
  name?: string;
  level?: number;
  departmentId?: string | null;
  description?: string;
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

