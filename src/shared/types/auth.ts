/**
 * User role interface
 */
export interface UserRole {
  id: string;
  name: string;
  permissions: Array<{
    module: string;
    action: string;
  }>;
}

/**
 * User permission interface
 */
export interface UserPermission {
  module: string;
  action: string;
}

/**
 * Current user interface (from /api/v1/auth/me)
 */
export interface CurrentUser {
  id: string;
  email: string;
  status: string;
  roles: UserRole[];
  permissions: UserPermission[];
  employeeId?: string | null;
  employeeCode?: string | null;
  profilePhotoUrl?: string | null;
}

/**
 * Login request payload
 */
export interface LoginRequest {
  email: string;
  password: string;
}

/**
 * Login response (tokens)
 */
export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
}

