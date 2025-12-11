import { useMemo, useCallback } from 'react';
import { useAuth } from './useAuth';

/**
 * Hook to check user permissions and roles
 */
export function usePermissions() {
  const { currentUser } = useAuth();

  const permissions = useMemo(() => {
    if (!currentUser) {
      return {
        roles: [] as string[],
        rolesNormalized: [] as string[],
        permissions: [] as Array<{ module: string; action: string }>,
      };
    }

    const rolesNormalized = currentUser.roles.map((role) =>
      role.name.toUpperCase().replace(/\s+/g, '_')
    );

    return {
      roles: currentUser.roles.map((role) => role.name),
      rolesNormalized,
      permissions: currentUser.permissions,
    };
  }, [currentUser]);

  /**
   * Check if user has a specific role
   */
  const hasRole = useCallback(
    (roleName: string): boolean => {
      const normalized = roleName.toUpperCase().replace(/\s+/g, '_');
      return permissions.rolesNormalized.includes(normalized);
    },
    [permissions.roles]
  );

  /**
   * Check if user has any of the specified roles
   */
  const hasAnyRole = useCallback(
    (roleNames: string[]): boolean => {
      return roleNames.some((roleName) => {
        const normalized = roleName.toUpperCase().replace(/\s+/g, '_');
        return permissions.rolesNormalized.includes(normalized);
      });
    },
    [permissions.roles]
  );

  /**
   * Check if user has a specific permission
   */
  const can = useCallback(
    (module: string, action: string): boolean => {
      return permissions.permissions.some(
        (permission) =>
          permission.module?.toLowerCase() === module.toLowerCase() &&
          permission.action?.toLowerCase() === action.toLowerCase()
      );
    },
    [permissions.permissions]
  );

  /**
   * Check if user has any permission for a module
   */
  const canAccessModule = useCallback(
    (module: string): boolean => {
      return permissions.permissions.some((permission) => permission.module === module);
    },
    [permissions.permissions]
  );

  /**
   * Check if user is admin/HR/manager (common admin roles)
   */
  const isAdmin = useMemo(() => {
    if (!currentUser) return false;
    const adminRoles = ['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'MANAGER', 'ADMIN'];
    return adminRoles.some((role) => permissions.rolesNormalized.includes(role));
  }, [currentUser, permissions.roles]);

  return {
    ...permissions,
    hasRole,
    hasAnyRole,
    can,
    canAccessModule,
    isAdmin,
  };
}

