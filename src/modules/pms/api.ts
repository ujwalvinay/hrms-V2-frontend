import { apiClient, type ApiResponse } from '../../shared/api/client';
import type { Goal, Review } from '../../shared/types/pms';

export async function fetchMyGoals(params: { employeeId?: string; status?: string; cycleId?: string; page?: number; limit?: number }) {
  const search = new URLSearchParams();
  if (params.status && params.status !== 'all') search.append('status', params.status);
  if (params.cycleId) search.append('cycleId', params.cycleId);
  search.append('page', String(params.page ?? 1));
  search.append('limit', String(params.limit ?? 20));

  // Prefer self endpoint
  try {
    const res = await apiClient.get<ApiResponse<Goal[]>>(`/api/v1/pms/my/goals?${search.toString()}`);
    if (Array.isArray(res.data.data)) return res.data.data;
  } catch {
    // ignore and fallback
  }

  if (params.employeeId) {
    search.append('employeeId', params.employeeId);
  }
  const res = await apiClient.get<ApiResponse<Goal[]>>(`/api/v1/pms/goals?${search.toString()}`);
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export async function fetchMyReviews(params: { employeeId?: string; status?: string; cycleId?: string }) {
  const search = new URLSearchParams();
  if (params.status && params.status !== 'all') search.append('status', params.status);
  if (params.cycleId) search.append('cycleId', params.cycleId);

  try {
    const res = await apiClient.get<ApiResponse<Review[]>>(`/api/v1/pms/my/reviews?${search.toString()}`);
    if (Array.isArray(res.data.data)) return res.data.data;
  } catch {
    // ignore
  }

  if (params.employeeId) {
    search.append('employeeId', params.employeeId);
  }
  const res = await apiClient.get<ApiResponse<Review[]>>(`/api/v1/pms/reviews?${search.toString()}`);
  return Array.isArray(res.data.data) ? res.data.data : [];
}

export type PmsTask = {
  _id: string;
  type: string;
  subject?: string;
  cycleId?: string;
  cycleName?: string;
  dueDate?: string;
  status: 'pending' | 'submitted' | 'completed' | string;
  reviewId?: string;
};

export async function fetchMyTasks(): Promise<PmsTask[]> {
  try {
    const res = await apiClient.get<ApiResponse<PmsTask[]>>('/api/v1/pms/my/tasks');
    if (Array.isArray(res.data.data)) return res.data.data;
  } catch {
    // ignore
  }
  return [];
}

export async function updateGoalProgress(goalId: string, progress: number, comment?: string) {
  const res = await apiClient.patch<ApiResponse<Goal>>(`/api/v1/pms/goals/${goalId}`, {
    progress,
    comment,
  });
  return res.data.data;
}

export async function submitPmsTask(taskId: string, payload: { rating?: number; comment?: string }) {
  // Generic submit endpoint; adjust if backend differs
  const res = await apiClient.post<ApiResponse<PmsTask>>(`/api/v1/pms/tasks/${taskId}/submit`, payload);
  return res.data.data;
}


