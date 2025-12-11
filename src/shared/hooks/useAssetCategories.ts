import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../api/client';
import type { AssetCategory } from '../types/assets';

export function useAssetCategories() {
  return useQuery<AssetCategory[]>({
    queryKey: ['assets', 'categories'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<AssetCategory[]>>('/api/v1/assets/categories');
      return response.data.data || [];
    },
    staleTime: 5 * 60 * 1000,
  });
}


