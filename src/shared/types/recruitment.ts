/**
 * Job opening status enum
 */
export type JobOpeningStatus = 'open' | 'on-hold' | 'closed';

/**
 * Employment type enum
 */
export type EmploymentType = 'full-time' | 'part-time' | 'contract' | 'intern' | 'consultant';

/**
 * Candidate source enum
 */
export type CandidateSource = 'website' | 'referral' | 'linkedin' | 'indeed' | 'naukri' | 'other';

/**
 * Application stage enum
 */
export type ApplicationStage =
  | 'applied'
  | 'screening'
  | 'phone-interview'
  | 'technical-interview'
  | 'hr-interview'
  | 'final-interview'
  | 'offer'
  | 'onboarding'
  | 'hired'
  | 'rejected';

/**
 * Candidate status enum
 */
export type CandidateStatus = 'applied' | 'in-review' | 'interview' | 'offered' | 'hired' | 'rejected';

/**
 * Job opening interface
 */
export interface JobOpening {
  _id: string;
  title: string;
  code: string;
  department?: string | {
    _id: string;
    name: string;
  };
  location?: string;
  employmentType: EmploymentType;
  description?: string;
  requirements?: string[];
  responsibilities?: string[];
  status: JobOpeningStatus;
  postedDate?: string;
  closedDate?: string;
  hiringManager?: string | {
    _id: string;
    firstName?: string;
    lastName?: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
  // Computed fields (may come from API aggregations)
  applicantCount?: number;
  openings?: number;
}

/**
 * Candidate interface
 */
export interface Candidate {
  _id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  source: CandidateSource;
  resumeURL?: string;
  coverLetter?: string;
  appliedFor: string | JobOpening;
  currentStage: ApplicationStage;
  status: CandidateStatus;
  appliedDate: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
  // Additional fields that may be populated
  employeeId?: string; // If hired, link to employee
  onboardingInstanceId?: string; // If hired, link to onboarding
}

/**
 * Application stage history interface
 */
export interface ApplicationStageHistory {
  _id: string;
  candidateId: string;
  fromStage: ApplicationStage;
  toStage: ApplicationStage;
  changedBy: string | {
    _id: string;
    email: string;
    firstName?: string;
    lastName?: string;
  };
  changedAt?: string;
  remarks?: string;
  createdAt: string;
}

/**
 * Job opening filters
 */
export interface JobOpeningFilters {
  status?: JobOpeningStatus;
  department?: string;
  location?: string;
  employmentType?: EmploymentType;
  hiringManager?: string;
  postedDateFrom?: string;
  postedDateTo?: string;
  page?: number;
  limit?: number;
  sort?: string;
}

/**
 * Candidate filters
 */
export interface CandidateFilters {
  appliedFor?: string;
  status?: CandidateStatus;
  currentStage?: ApplicationStage;
  source?: CandidateSource;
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
    pages?: number; // Alternative name
  };
}

