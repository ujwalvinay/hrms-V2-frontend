import { useState, type FormEvent, useEffect } from 'react';
import { useNavigate, useLocation } from 'react-router-dom';
import { useAuth } from '../../shared/hooks/useAuth';
import { Spinner } from '../../shared/components/Spinner';

export function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const { login, isLoading, isAuthenticated, currentUser } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  // Redirect if already authenticated
  useEffect(() => {
    if (isAuthenticated && currentUser) {
      const primaryRole = currentUser.roles[0]?.name || '';
      const adminRoles = ['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'MANAGER', 'ADMIN'];

      const from = (location.state as { from?: { pathname?: string } })?.from?.pathname;
      if (from && from !== '/login') {
        navigate(from, { replace: true });
      } else if (adminRoles.some((role) => primaryRole.includes(role))) {
        navigate('/admin/employees', { replace: true });
      } else {
        navigate('/employee/profile', { replace: true });
      }
    }
  }, [isAuthenticated, currentUser, navigate, location]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);

    if (!email || !password) {
      setError('Please enter both email and password');
      return;
    }

    try {
      await login(email, password);
      // Redirect will happen in useEffect when currentUser loads
    } catch (err: unknown) {
      console.error('Login error caught:', err);
      let errorMessage = 'Something went wrong. Please try again.';
      
      if (err && typeof err === 'object') {
        // Handle ApiError from our interceptor (standardized format)
        if ('message' in err && typeof (err as { message: unknown }).message === 'string') {
          const apiError = err as { message: string; statusCode?: number };
          // For 401, show specific message
          if (apiError.statusCode === 401) {
            errorMessage = 'Invalid email or password.';
          } else {
            errorMessage = apiError.message || errorMessage;
          }
        }
        // Handle network errors
        else if ('code' in err && (err as { code: string }).code === 'ERR_NETWORK') {
          errorMessage = 'Network error. Please check if the backend server is running.';
        }
        // Handle axios errors (fallback)
        else if ('response' in err) {
          const axiosError = err as { response?: { data?: { message?: string; success?: boolean }; status?: number } };
          if (axiosError.response?.data?.message) {
            errorMessage = axiosError.response.data.message;
          } else if (axiosError.response?.status === 401) {
            errorMessage = 'Invalid email or password.';
          } else if (axiosError.response?.status) {
            errorMessage = `Login failed (${axiosError.response.status}). Please try again.`;
          }
        }
      }
      
      setError(errorMessage);
    }
  };

  return (
    <div className="w-full">
      <h2 className="text-2xl font-bold text-gray-900 mb-6 text-center">Sign in to your account</h2>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-gray-700 mb-1">
            Email address
          </label>
          <input
            id="email"
            type="email"
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setError(null); // Clear error when user starts typing
            }}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="you@example.com"
            disabled={isLoading}
          />
        </div>

        <div>
          <label htmlFor="password" className="block text-sm font-medium text-gray-700 mb-1">
            Password
          </label>
          <input
            id="password"
            type="password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setError(null); // Clear error when user starts typing
            }}
            required
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            placeholder="••••••••"
            disabled={isLoading}
          />
        </div>

        {error && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-lg">
            <p className="text-sm text-red-600">{error}</p>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full flex items-center justify-center px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 focus:outline-none focus:ring-2 focus:ring-primary-500 disabled:opacity-50 disabled:cursor-not-allowed"
        >
          {isLoading ? (
            <>
              <Spinner size="sm" className="mr-2" />
              Signing in...
            </>
          ) : (
            'Sign in'
          )}
        </button>
      </form>
    </div>
  );
}
