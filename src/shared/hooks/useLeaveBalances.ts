import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../api/client';
import type { LeaveBalance } from '../types/leave';

interface Options {
  employeeId?: string;
  isSelf?: boolean;
}

/**
 * Fetch leave balances for either the current user (isSelf)
 * or a specific employeeId (admin view).
 */
export function useLeaveBalances({ employeeId, isSelf }: Options) {
  const enabled = isSelf ? true : !!employeeId;
  const key = ['leave', 'balances', isSelf ? 'self' : employeeId];

  return useQuery<LeaveBalance[]>({
    queryKey: key,
    enabled,
    queryFn: async () => {
      if (isSelf) {
        const res = await apiClient.get<ApiResponse<LeaveBalance[]>>('/api/v1/leave/my/balances');
        return Array.isArray(res.data.data) ? res.data.data : [];
      }
      if (!employeeId) return [];
      const res = await apiClient.get<ApiResponse<LeaveBalance[]>>(`/api/v1/leave/balances/${employeeId}`);
      return Array.isArray(res.data.data) ? res.data.data : [];
    },
    staleTime: 60_000,
  });
}

