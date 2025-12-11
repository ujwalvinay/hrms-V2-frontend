/**
 * Leave request interface matching backend response
 */
export interface LeaveRequest {
  _id: string;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    department?: {
      _id: string;
      name: string;
    } | string;
  };
  leaveTypeId: string | {
    _id: string;
    name: string;
    code: string;
  };
  startDate: string;
  endDate: string;
  totalDays: number;
  partDayOption?: 'full' | 'first-half' | 'second-half';
  reason: string;
  attachments?: string[];
  status: 'pending' | 'approved' | 'rejected' | 'cancelled';
  approverId?: string | {
    _id: string;
    firstName?: string;
    lastName?: string;
    email: string;
  };
  approvedAt?: string;
  rejectionReason?: string;
  appliedToAttendance: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Leave balance interface
 */
export interface LeaveBalance {
  _id: string;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    department?: {
      _id: string;
      name: string;
    } | string;
  };
  leaveTypeId: string | {
    _id: string;
    name: string;
    code: string;
  };
  period: string;
  openingBalance: number;
  accrued: number;
  used: number;
  carriedForward: number;
  currentBalance: number;
  createdAt: string;
  updatedAt: string;
}

/**
 * Leave type interface
 */
export interface LeaveType {
  _id: string;
  name: string;
  code: string;
  description?: string;
  accrualMethod: 'monthly' | 'annual' | 'none';
  daysPerYear?: number;
  maxCarryForward?: number;
  maxPerRequest?: number;
  requiresApproval: 'manager' | 'hr' | 'both' | 'none';
  isPaid: boolean;
  isEncashable: boolean;
  status: 'active' | 'inactive';
}

/**
 * Leave request filters
 */
export interface LeaveRequestFilters {
  employeeId?: string;
  leaveTypeId?: string;
  status?: LeaveRequest['status'];
  startDate?: string;
  endDate?: string;
  approverId?: string;
  page?: number;
  limit?: number;
  sort?: string;
}

/**
 * Leave balance filters
 */
export interface LeaveBalanceFilters {
  employeeId?: string;
  department?: string;
  leaveTypeId?: string;
  period?: string;
  page?: number;
  limit?: number;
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

