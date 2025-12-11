/**
 * Offboarding reason enum
 */
export type OffboardingReason = 'resignation' | 'termination' | 'retirement' | 'contract-end' | 'other';

/**
 * Offboarding case status enum
 */
export type OffboardingCaseStatus = 'initiated' | 'in-progress' | 'completed' | 'cancelled';

/**
 * Task owner type enum
 */
export type TaskOwnerType = 'HR' | 'MANAGER' | 'IT' | 'FINANCE' | 'EMPLOYEE';

/**
 * Task status enum
 */
export type TaskStatus = 'pending' | 'in-progress' | 'completed' | 'skipped';

/**
 * Offboarding case interface
 */
export interface OffboardingCase {
  _id: string;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
    employeeCode: string;
    department?: { _id: string; name: string; code?: string };
    designation?: { _id: string; name: string; code?: string };
  };
  initiatedByUserId: string | {
    _id: string;
    email: string;
  };
  reason: OffboardingReason;
  lastWorkingDay: string;
  status: OffboardingCaseStatus;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Offboarding task interface
 */
export interface OffboardingTask {
  _id: string;
  caseId: string | OffboardingCase;
  title: string;
  ownerType: TaskOwnerType;
  assigneeUserId?: string | {
    _id: string;
    email: string;
  };
  dueDate: string;
  completedAt?: string;
  status: TaskStatus;
  comments?: string[];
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

