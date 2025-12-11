import { apiClient, type ApiResponse } from '../../shared/api/client';
import type { Employee } from '../../shared/types/employee';

export async function fetchEmployeeById(id: string): Promise<Employee> {
  const response = await apiClient.get<ApiResponse<Employee>>(`/api/v1/employees/${id}`);
  return response.data.data;
}

export async function updateEmployeeById(id: string, payload: Partial<Employee>) {
  const response = await apiClient.patch<ApiResponse<Employee>>(`/api/v1/employees/${id}`, payload);
  return response.data.data;
}

export async function fetchEmployeeTimeline(id: string) {
  const response = await apiClient.get<ApiResponse<any[]>>(`/api/v1/employees/${id}/timeline`);
  return response.data.data || [];
}

export async function resetUserPassword(userId: string, newPassword?: string) {
  const response = await apiClient.post<ApiResponse<{ tempPassword: string }>>(
    `/api/v1/auth/admin/users/${userId}/reset-password`,
    newPassword ? { newPassword } : {}
  );
  return response.data.data;
}

export async function uploadMyProfilePhoto(file: File) {
  const formData = new FormData();
  formData.append('photo', file);
  const response = await apiClient.post<ApiResponse<{ profilePhotoUrl: string }>>('/api/v1/auth/profile/photo', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return response.data.data;
}

export async function changeMyPassword(currentPassword: string, newPassword: string) {
  const response = await apiClient.post<ApiResponse<void>>('/api/v1/auth/change-password', {
    currentPassword,
    newPassword,
  });
  return response.data;
}

export async function fetchMyNotificationPreferences() {
  const response = await apiClient.get<ApiResponse<any>>('/api/v1/auth/profile/notification-preferences');
  return response.data.data;
}

export async function updateMyNotificationPreferences(payload: Partial<any>) {
  const response = await apiClient.patch<ApiResponse<any>>('/api/v1/auth/profile/notification-preferences', payload);
  return response.data.data;
}

export async function fetchFirstEmployeeByEmail(email: string): Promise<Employee | null> {
  const response = await apiClient.get<ApiResponse<Employee[]>>(
    `/api/v1/employees?search=${encodeURIComponent(email)}&limit=1&page=1`
  );
  const data = response.data.data;
  if (Array.isArray(data) && data.length > 0) {
    return data[0];
  }
  return null;
}

