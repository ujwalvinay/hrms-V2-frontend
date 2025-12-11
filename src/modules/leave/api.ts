import { apiClient, type ApiResponse } from '../../shared/api/client';
import type { LeaveBalance, LeaveRequest, LeaveType } from '../../shared/types/leave';

export async function fetchLeaveTypes(): Promise<LeaveType[]> {
  const response = await apiClient.get<ApiResponse<LeaveType[]> & { pagination?: any }>(
    '/api/v1/leave/types?status=active&limit=200'
  );
  return Array.isArray(response.data.data) ? response.data.data : [];
}

export async function fetchMyLeaveBalances(employeeId: string): Promise<LeaveBalance[]> {
  // Try self endpoint first; fallback to per-employee balances
  try {
    const response = await apiClient.get<ApiResponse<LeaveBalance[]>>('/api/v1/leave/my/balances');
    if (Array.isArray(response.data.data)) return response.data.data;
  } catch {
    // ignore and fallback
  }

  const response = await apiClient.get<ApiResponse<LeaveBalance[]>>(`/api/v1/leave/balances/${employeeId}`);
  return Array.isArray(response.data.data) ? response.data.data : [];
}

export async function fetchMyLeaveRequests(params: {
  employeeId: string;
  status?: string;
  from?: string;
  to?: string;
  page?: number;
  limit?: number;
}): Promise<LeaveRequest[]> {
  const { employeeId, status, from, to, page = 1, limit = 20 } = params;
  const searchParams = new URLSearchParams();
  if (status && status !== 'all') searchParams.append('status', status);
  if (from) searchParams.append('startDate', from);
  if (to) searchParams.append('endDate', to);
  searchParams.append('page', String(page));
  searchParams.append('limit', String(limit));

  // Try self endpoint first
  try {
    const response = await apiClient.get<ApiResponse<LeaveRequest[]> & { pagination?: any }>(
      `/api/v1/leave/my/requests?${searchParams.toString()}`
    );
    if (Array.isArray(response.data.data)) return response.data.data;
  } catch {
    // ignore and fallback
  }

  // Fallback to filtered by employeeId
  searchParams.append('employeeId', employeeId);
  const response = await apiClient.get<ApiResponse<LeaveRequest[]> & { pagination?: any }>(
    `/api/v1/leave/requests?${searchParams.toString()}`
  );
  return Array.isArray(response.data.data) ? response.data.data : [];
}

export async function createLeaveRequest(payload: {
  leaveTypeId: string;
  startDate: string;
  endDate: string;
  totalDays: number;
  partDayOption?: 'full' | 'first-half' | 'second-half' | null;
  reason: string;
  attachments?: string[];
}): Promise<LeaveRequest> {
  const response = await apiClient.post<ApiResponse<LeaveRequest>>('/api/v1/leave/requests', {
    ...payload,
    partDayOption: payload.partDayOption || undefined,
  });
  return response.data.data;
}

export async function cancelLeaveRequest(requestId: string): Promise<LeaveRequest> {
  // Align with admin approve/reject pattern; assuming /cancel endpoint
  const response = await apiClient.post<ApiResponse<LeaveRequest>>(`/api/v1/leave/requests/${requestId}/cancel`);
  return response.data.data;
}

