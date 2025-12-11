/**
 * Performance cycle status enum
 */
export type PerformanceCycleStatus = 'draft' | 'active' | 'closed';

/**
 * Goal type enum
 */
export type GoalType = 'individual' | 'team' | 'company';

/**
 * Goal status enum
 */
export type GoalStatus = 'not-started' | 'in-progress' | 'completed' | 'cancelled';

/**
 * Review status enum
 */
export type ReviewStatus = 'not-started' | 'self-submitted' | 'manager-submitted' | 'finalized';

/**
 * Competency rating interface
 */
export interface CompetencyRating {
  name: string;
  rating: number; // 1-10 scale
  comment?: string;
}

/**
 * Performance cycle interface
 */
export interface PerformanceCycle {
  _id: string;
  name: string;
  periodStart: string; // ISO date string
  periodEnd: string; // ISO date string
  status: PerformanceCycleStatus;
  applicableDepartments?: string[] | Array<{ _id: string; name: string }>;
  applicableRoles?: string[];
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Goal interface
 */
export interface Goal {
  _id: string;
  title: string;
  description?: string;
  type: GoalType;
  employeeId?: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  cycleId: string | PerformanceCycle;
  weight: number; // 0-100
  startDate: string; // ISO date string
  endDate: string; // ISO date string
  status: GoalStatus;
  progress: number; // 0-100
  createdAt: string;
  updatedAt: string;
}

/**
 * Review interface
 */
export interface Review {
  _id: string;
  cycleId: string | PerformanceCycle;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
    department?: string | { _id: string; name: string };
  };
  reviewerId: string | {
    _id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  overallRating?: number; // 1-10
  competencies: CompetencyRating[];
  employeeComment?: string;
  managerComment?: string;
  status: ReviewStatus;
  selfSubmittedAt?: string; // ISO date string
  managerSubmittedAt?: string; // ISO date string
  finalizedAt?: string; // ISO date string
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
    totalPages: number;
    pages?: number;
  };
}

