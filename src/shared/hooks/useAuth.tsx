import { createContext, useContext, useCallback, useState, useEffect, type ReactNode } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, setAuthToken, type ApiResponse } from '../api/client';
import type { CurrentUser, LoginRequest, LoginResponse } from '../types/auth';

/**
 * Auth Context interface
 */
interface AuthContextType {
  accessToken: string | null;
  currentUser: CurrentUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  refetchUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

/**
 * Auth Provider component
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [accessToken, setAccessTokenState] = useState<string | null>(() => {
    return localStorage.getItem('accessToken');
  });

  // Fetch current user
  const {
    data: currentUser,
    isLoading: isLoadingUser,
    refetch: refetchUserQuery,
  } = useQuery<CurrentUser>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<CurrentUser>>('/api/v1/auth/me');
      return response.data.data;
    },
    enabled: !!accessToken,
    retry: false,
    staleTime: 5 * 60 * 1000, // 5 minutes
  });

  // Login mutation
  const loginMutation = useMutation({
    mutationFn: async (credentials: LoginRequest) => {
      const response = await apiClient.post<ApiResponse<LoginResponse>>(
        '/api/v1/auth/login',
        credentials
      );
      return response.data.data;
    },
    onSuccess: async (data) => {
      // Set token first
      setAuthToken(data.accessToken);
      setAccessTokenState(data.accessToken);
      
      // Fetch user data with the new token
      try {
        const userResponse = await apiClient.get<ApiResponse<CurrentUser>>('/api/v1/auth/me');
        queryClient.setQueryData(['auth', 'me'], userResponse.data.data);
      } catch (error) {
        console.error('Failed to fetch user after login:', error);
        // Still allow login to proceed, user can be fetched later
      }
    },
  });

  // Login function
  const login = useCallback(
    async (email: string, password: string) => {
      try {
        await loginMutation.mutateAsync({ email, password });
        // User will be refetched in onSuccess callback
      } catch (error) {
        // Re-throw so LoginPage can handle it
        throw error;
      }
    },
    [loginMutation]
  );

  // Logout function
  const logout = useCallback(() => {
    setAuthToken(null);
    setAccessTokenState(null);
    queryClient.clear();
    // Use window.location for navigation since we're outside Router context
    window.location.href = '/login';
  }, [queryClient]);

  // Refetch user
  const refetchUser = useCallback(async () => {
    await refetchUserQuery();
  }, [refetchUserQuery]);

  // Sync token state with localStorage
  useEffect(() => {
    const handleStorageChange = () => {
      const token = localStorage.getItem('accessToken');
      setAccessTokenState(token);
    };

    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  const value: AuthContextType = {
    accessToken,
    currentUser: currentUser || null,
    isLoading: isLoadingUser || loginMutation.isPending,
    isAuthenticated: !!accessToken && !!currentUser,
    login,
    logout,
    refetchUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

/**
 * Hook to access auth context
 */
export function useAuth(): AuthContextType {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}

