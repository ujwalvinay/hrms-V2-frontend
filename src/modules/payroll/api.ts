import { apiClient, type ApiResponse } from '../../shared/api/client';
import type {
  AllowanceRequest,
  EmployeeDeduction,
  PaginatedResponse,
  Payslip,
} from '../../shared/types/payroll';

export async function fetchMyPayslips(employeeId: string, params?: { status?: string; page?: number; limit?: number }) {
  const searchParams = new URLSearchParams();
  const status = params?.status || 'approved';
  if (status && status !== 'all') searchParams.append('status', status);
  searchParams.append('page', String(params?.page ?? 1));
  searchParams.append('limit', String(params?.limit ?? 50));
  searchParams.append('sort', 'payMonth:desc');
  if (status === 'all') searchParams.append('includeDraft', 'true');

  // Prefer self-service endpoint
  try {
    const response = await apiClient.get<ApiResponse<Payslip[]> & { pagination?: any }>(
      `/api/v1/payroll/my/payslips?${searchParams.toString()}`
    );
    if (Array.isArray(response.data.data)) return response.data.data;
  } catch {
    // fallback below
  }

  // Fallback to filtered list by employeeId
  const response = await apiClient.get<ApiResponse<Payslip[]> & { pagination?: any }>(
    `/api/v1/payroll/payslips?employeeId=${employeeId}&${searchParams.toString()}`
  );
  return Array.isArray(response.data.data) ? response.data.data : [];
}

export async function fetchPayslipById(id: string) {
  const response = await apiClient.get<ApiResponse<Payslip>>(`/api/v1/payroll/payslips/${id}`);
  return response.data.data;
}

export async function createAllowanceRequest(payload: FormData | {
  employeeId: string;
  componentId: string;
  payMonth: string;
  amount?: number;
  reason?: string;
}) {
  if (payload instanceof FormData) {
    const response = await apiClient.post<ApiResponse<AllowanceRequest>>('/api/v1/payroll/allowance-requests', payload, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data.data;
  }
  const response = await apiClient.post<ApiResponse<AllowanceRequest>>('/api/v1/payroll/allowance-requests', payload);
  return response.data.data;
}

export async function fetchMyAllowanceRequests(params?: { status?: string; payMonth?: string; page?: number; limit?: number }) {
  const search = new URLSearchParams();
  if (params?.status) search.append('status', params.status);
  if (params?.payMonth) search.append('payMonth', params.payMonth);
  search.append('page', String(params?.page ?? 1));
  search.append('limit', String(params?.limit ?? 20));
  const response = await apiClient.get<ApiResponse<AllowanceRequest[]> & { pagination?: any }>(
    `/api/v1/payroll/allowance-requests/my?${search.toString()}`
  );
  return response.data;
}

export async function fetchAllowanceRequests(params?: {
  status?: string;
  payMonth?: string;
  employeeId?: string;
  page?: number;
  limit?: number;
}) {
  const search = new URLSearchParams();
  if (params?.status) search.append('status', params.status);
  if (params?.payMonth) search.append('payMonth', params.payMonth);
  if (params?.employeeId) search.append('employeeId', params.employeeId);
  search.append('page', String(params?.page ?? 1));
  search.append('limit', String(params?.limit ?? 20));
  const response = await apiClient.get<ApiResponse<AllowanceRequest[]> & { pagination?: any }>(
    `/api/v1/payroll/allowance-requests?${search.toString()}`
  );
  return response.data;
}

export async function approveAllowanceRequestApi(id: string) {
  const response = await apiClient.post<ApiResponse<AllowanceRequest>>(`/api/v1/payroll/allowance-requests/${id}/approve`);
  return response.data.data;
}

export async function rejectAllowanceRequestApi(id: string, reason?: string) {
  const response = await apiClient.post<ApiResponse<AllowanceRequest>>(`/api/v1/payroll/allowance-requests/${id}/reject`, { reason });
  return response.data.data;
}

export async function fetchEmployeeDeductions(
  employeeId: string,
  params?: { page?: number; limit?: number }
): Promise<PaginatedResponse<EmployeeDeduction>> {
  const search = new URLSearchParams();
  search.append('page', String(params?.page ?? 1));
  search.append('limit', String(params?.limit ?? 20));
  const response = await apiClient.get<ApiResponse<EmployeeDeduction[]> & { pagination: any }>(
    `/api/v1/payroll/employees/${employeeId}/deductions?${search.toString()}`
  );
  return {
    data: response.data.data || [],
    pagination: response.data.pagination,
  };
}

export async function createEmployeeDeductionApi(employeeId: string, payload: Partial<EmployeeDeduction>) {
  const response = await apiClient.post<ApiResponse<EmployeeDeduction>>(
    `/api/v1/payroll/employees/${employeeId}/deductions`,
    payload
  );
  return response.data.data;
}

export async function updateEmployeeDeductionApi(id: string, payload: Partial<EmployeeDeduction>) {
  const response = await apiClient.patch<ApiResponse<EmployeeDeduction>>(
    `/api/v1/payroll/employee-deductions/${id}`,
    payload
  );
  return response.data.data;
}

