import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../api/client';

export interface DepartmentOption {
  _id: string;
  name: string;
  code?: string;
}

export function useDepartments() {
  return useQuery<DepartmentOption[]>({
    queryKey: ['departments', 'list'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<DepartmentOption[]>>('/api/v1/org/departments?limit=1000');
      const list = Array.isArray(response.data.data) ? response.data.data : [];
      return list;
    },
    staleTime: 5 * 60 * 1000,
  });
}

