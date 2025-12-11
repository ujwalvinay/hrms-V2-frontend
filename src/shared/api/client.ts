import axios, { type AxiosError, type InternalAxiosRequestConfig } from 'axios';

/**
 * API Error response shape
 */
export interface ApiError {
  message: string;
  statusCode: number;
  errors?: Array<{ field?: string; message: string }>;
}

/**
 * Create Axios instance with base configuration
 */
const createApiClient = () => {
  const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';

  const client = axios.create({
    baseURL,
    headers: {
      'Content-Type': 'application/json',
    },
  });

  // Request interceptor: Add auth token to headers
  client.interceptors.request.use(
    (config: InternalAxiosRequestConfig) => {
      const token = getAuthToken();
      if (token && config.headers) {
        config.headers.Authorization = `Bearer ${token}`;
      }
      return config;
    },
    (error) => {
      return Promise.reject(error);
    }
  );

  // Response interceptor: Normalize error shape
  client.interceptors.response.use(
    (response) => response,
    (error: AxiosError<{ success?: boolean; message?: string; data?: unknown; statusCode?: number }>) => {
      // Extract message from backend error response
      let message = 'An error occurred';
      if (error.response?.data) {
        const errorData = error.response.data;
        if (typeof errorData === 'object') {
          // Backend sends { success: false, message: "...", statusCode: ... }
          if ('message' in errorData && typeof errorData.message === 'string') {
            message = errorData.message;
          }
        }
      } else if (error.message) {
        message = error.message;
      }

      const normalizedError: ApiError = {
        message,
        statusCode: error.response?.status || error.response?.data?.statusCode || 500,
      };

      // Handle validation errors if present
      if (error.response?.data && typeof error.response.data === 'object' && 'errors' in error.response.data) {
        normalizedError.errors = (error.response.data as { errors?: Array<{ field?: string; message: string }> }).errors;
      }

      return Promise.reject(normalizedError);
    }
  );

  return client;
};

/**
 * Get auth token from localStorage or memory
 */
const getAuthToken = (): string | null => {
  // Try localStorage first
  const storedToken = localStorage.getItem('accessToken');
  if (storedToken) {
    return storedToken;
  }

  // Fallback to memory store (will be set by auth context)
  return (window as unknown as { __authToken?: string }).__authToken || null;
};

/**
 * Set auth token in localStorage and memory
 */
export const setAuthToken = (token: string | null): void => {
  if (token) {
    localStorage.setItem('accessToken', token);
    (window as unknown as { __authToken?: string }).__authToken = token;
  } else {
    localStorage.removeItem('accessToken');
    delete (window as unknown as { __authToken?: string }).__authToken;
  }
};

/**
 * Export API client instance
 * Type is inferred from axios.create() return type
 */
export const apiClient = createApiClient();

/**
 * API Response wrapper type
 */
export interface ApiResponse<T = unknown> {
  success: boolean;
  data: T;
  message?: string;
}

