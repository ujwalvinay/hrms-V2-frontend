import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../shared/hooks/useAuth';
import { usePermissions } from '../shared/hooks/usePermissions';
import { Spinner } from '../shared/components/Spinner';

interface ProtectedRouteProps {
  requiredRole?: 'admin' | 'employee';
  redirectTo?: string;
}

export function ProtectedRoute({ requiredRole, redirectTo }: ProtectedRouteProps) {
  const { isAuthenticated, isLoading } = useAuth();
  const { isAdmin } = usePermissions();
  const location = useLocation();

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Spinner size="lg" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Redirect based on role if needed
  if (requiredRole === 'admin' && !isAdmin) {
    return <Navigate to={redirectTo || '/employee/profile'} replace />;
  }

  // Render Outlet so child routes (layouts) can render
  return <Outlet />;
}
