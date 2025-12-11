/**
 * Attendance record interface matching backend response
 */
export interface AttendanceRecord {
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
  date: string;
  checkIn?: string | null;
  checkOut?: string | null;
  workType?: string | {
    _id: string;
    name: string;
    startTime: string;
    endTime: string;
    code?: string;
  };
  workTypeId?: string;
  status: 'present' | 'absent' | 'on-leave' | 'weekoff' | 'holiday' | 'late' | 'half-day' | 'overtime';
  source: 'web' | 'biometric' | 'import' | 'manual';
  notes?: string;
  correctionStatus?: 'pending' | 'approved' | 'rejected' | 'auto-regularized';
  correctionReason?: string;
  totalWorkedMinutes?: number; // in minutes
  workHours?: number; // alias for totalWorkedMinutes
  createdAt: string;
  updatedAt: string;
}

/**
 * Attendance filters
 */
export interface AttendanceFilters {
  employeeId?: string;
  department?: string;
  startDate?: string;
  endDate?: string;
  date?: string;
  status?: AttendanceRecord['status'];
  workTypeId?: string;
  source?: AttendanceRecord['source'];
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

/**
 * Attendance summary for an employee
 */
export interface AttendanceSummary {
  totalWorkingDays: number;
  daysPresent: number;
  daysAbsent: number;
  leaveDays: number;
  lateArrivals: number;
  overtimeHours: number;
  totalWorkHours: number;
  compliance: number; // percentage
}

import type { PaginationInfo } from './employee';

/**
 * Paginated response for attendance records
 */
export interface PaginatedAttendanceRecords {
  data: AttendanceRecord[];
  pagination: PaginationInfo;
}

/**
 * Paginated response for attendance records (generic)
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

/**
 * Attendance request type
 */
export type AttendanceRequestType = 'missed-punch' | 'work-from-home' | 'on-duty' | 'regularization';

/**
 * Attendance request status
 */
export type AttendanceRequestStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

/**
 * Attendance request interface
 */
export interface AttendanceRequest {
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
  type: AttendanceRequestType;
  date?: string;
  startDate?: string;
  endDate?: string;
  requestedStatus: string;
  reason: string;
  attachments?: string[];
  status: AttendanceRequestStatus;
  approvedBy?: string | {
    _id: string;
    email: string;
  };
  approvedAt?: string;
  rejectionReason?: string;
  createdAt: string;
  updatedAt: string;
}

