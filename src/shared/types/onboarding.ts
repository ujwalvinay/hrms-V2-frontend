/**
 * Task owner type enum
 */
export type TaskOwnerType = 'HR' | 'MANAGER' | 'IT' | 'FINANCE' | 'EMPLOYEE';

/**
 * Onboarding instance status enum
 */
export type OnboardingInstanceStatus = 'pending' | 'in-progress' | 'completed' | 'cancelled';

/**
 * Task status enum
 */
export type TaskStatus = 'pending' | 'in-progress' | 'completed' | 'skipped';

/**
 * Task definition interface
 */
export interface TaskDefinition {
  title: string;
  ownerType: TaskOwnerType;
  relativeDueDays: number;
  instructions?: string;
  isRequired?: boolean;
}

/**
 * Onboarding template interface
 */
export interface OnboardingTemplate {
  _id: string;
  name: string;
  description?: string;
  applicableDepartments?: string[] | Array<{ _id: string; name: string; code?: string }>;
  applicableRoles?: string[];
  tasks: TaskDefinition[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/**
 * Onboarding instance interface
 */
export interface OnboardingInstance {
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
  templateId?: string | {
    _id: string;
    name: string;
  };
  startDate: string;
  expectedCompletionDate?: string;
  actualCompletionDate?: string;
  status: OnboardingInstanceStatus;
  createdBy: string | {
    _id: string;
    email: string;
  };
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Onboarding task interface
 */
export interface OnboardingTask {
  _id: string;
  instanceId: string | OnboardingInstance;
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

