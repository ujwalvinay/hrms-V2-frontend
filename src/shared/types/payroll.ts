/**
 * Payroll run status enum
 */
export type PayrollRunStatus = 'draft' | 'processed' | 'approved' | 'paid' | 'locked';

/**
 * Payroll run type enum
 */
export type PayrollRunType = 'regular' | 'off-cycle' | 'full-and-final';

/**
 * Payment mode enum
 */
export type PaymentMode = 'bank-transfer' | 'cash' | 'cheque' | 'wallet';

/**
 * Component breakdown interface
 */
export interface ComponentBreakdown {
  componentCode: string;
  componentName: string;
  amount: number;
  type: 'earning' | 'deduction';
}

/**
 * Bank details interface
 */
export interface BankDetails {
  accountNumber?: string;
  bankName?: string;
  ifscCode?: string;
  accountHolderName?: string;
}

/**
 * Payroll run interface
 */
export interface PayrollRun {
  _id: string;
  periodStart: string;
  periodEnd: string;
  payMonth: string; // Format: "YYYY-MM"
  status: PayrollRunStatus;
  runType: PayrollRunType;
  totalEmployees: number;
  totalGrossPay: number;
  totalDeductions: number;
  totalNetPay: number;
  currency: string;
  processedAt?: string;
  approvedAt?: string;
  paidAt?: string;
  lockedAt?: string;
  lockedBy?: string;
  approvedBy?: string;
  paidBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Payslip interface
 */
export interface Payslip {
  _id: string;
  payrollRunId: string | PayrollRun;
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
  periodStart: string;
  periodEnd: string;
  payMonth: string; // Format: "YYYY-MM"
  earnings: ComponentBreakdown[];
  deductions: ComponentBreakdown[];
  grossEarnings: number;
  totalDeductions: number;
  netPay: number;
  payableDays: number;
  payableHours?: number;
  currency: string;
  paymentMode: PaymentMode;
  bankDetails?: BankDetails;
  status: 'draft' | 'approved' | 'paid';
  createdAt: string;
  updatedAt: string;
}

/**
 * Payroll run filters
 */
export interface PayrollRunFilters {
  payMonth?: string;
  status?: PayrollRunStatus;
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

export type AllowanceRequestStatus = 'pending' | 'approved' | 'rejected';

export interface AllowanceRequest {
  _id: string;
  employeeId: string | { _id: string; firstName: string; lastName: string; employeeCode: string };
  componentId: string | { _id: string; name: string; code: string };
  payMonth: string;
  amount?: number;
  reason?: string;
  status: AllowanceRequestStatus;
  requestedBy: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeDeduction {
  _id: string;
  employeeId: string;
  componentId: string | { _id: string; name: string; code: string };
  amount: number;
  startMonth: string;
  endMonth?: string;
  isRecurring: boolean;
  reason?: string;
  createdAt: string;
  updatedAt: string;
}

