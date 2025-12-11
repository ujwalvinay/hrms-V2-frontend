import { apiClient, type ApiResponse } from '../../shared/api/client';
import type { AttendanceRecord, AttendanceSummary, AttendanceRequest, PaginatedResponse } from '../../shared/types/attendance';

export async function fetchAttendanceSummary(employeeId: string, from: string, to: string): Promise<AttendanceSummary> {
  const response = await apiClient.get<ApiResponse<AttendanceSummary>>(
    `/api/v1/reports/attendance/summary?employeeId=${employeeId}&from=${from}&to=${to}`
  );
  return response.data.data;
}

export async function fetchAttendanceRecords(employeeId: string, from: string, to: string): Promise<AttendanceRecord[]> {
  const response = await apiClient.get<ApiResponse<AttendanceRecord[]> & { pagination?: any }>(
    `/api/v1/attendance/records?employeeId=${employeeId}&startDate=${from}&endDate=${to}&limit=400`
  );
  const responseData = response.data as unknown as {
    success: boolean;
    data: AttendanceRecord[];
    pagination?: any;
  };
  return responseData?.data || [];
}

export async function createAttendanceCorrection(payload: {
  employeeId: string;
  type: 'regularization' | 'missed-punch' | 'on-duty' | 'work-from-home';
  date: string;
  requestedStatus: string;
  reason: string;
}) {
  const response = await apiClient.post<ApiResponse<any>>('/api/v1/attendance/requests', payload);
  return response.data.data;
}

/**
 * Fetch attendance requests to validate (for admin/HR)
 */
export async function fetchAttendanceRequests(params?: {
  status?: AttendanceRequest['status'] | 'all';
  department?: string;
  page?: number;
  limit?: number;
}): Promise<PaginatedResponse<AttendanceRequest>> {
  const queryParams = new URLSearchParams();
  if (params?.status && params.status !== 'all') queryParams.append('status', params.status);
  if (params?.department) queryParams.append('department', params.department);
  if (params?.page) queryParams.append('page', params.page.toString());
  if (params?.limit) queryParams.append('limit', params.limit.toString());

  const response = await apiClient.get<ApiResponse<AttendanceRequest[]> & { pagination: any }>(
    `/api/v1/attendance/to-validate?${queryParams.toString()}`
  );
  
  return {
    data: response.data.data || [],
    pagination: response.data.pagination || { page: 1, limit: 20, total: 0, totalPages: 0 },
  };
}

/**
 * Approve attendance request
 */
export async function approveAttendanceRequest(requestId: string): Promise<AttendanceRequest> {
  const response = await apiClient.post<ApiResponse<AttendanceRequest>>(
    `/api/v1/attendance/requests/${requestId}/approve`
  );
  return response.data.data;
}

/**
 * Reject attendance request
 */
export async function rejectAttendanceRequest(requestId: string, rejectionReason: string): Promise<AttendanceRequest> {
  const response = await apiClient.post<ApiResponse<AttendanceRequest>>(
    `/api/v1/attendance/requests/${requestId}/reject`,
    { rejectionReason }
  );
  return response.data.data;
}

