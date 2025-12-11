import { clsx } from 'clsx';

interface StatusBadgeProps {
  status: string;
  variant?: 'active' | 'inactive' | 'warning' | 'error' | 'info';
  className?: string;
}

export function StatusBadge({ status, variant = 'info', className = '' }: StatusBadgeProps) {
  const variants = {
    active: 'bg-green-100 text-green-800',
    inactive: 'bg-gray-100 text-gray-800',
    warning: 'bg-yellow-100 text-yellow-800',
    error: 'bg-red-100 text-red-800',
    info: 'bg-blue-100 text-blue-800',
  };

  return (
    <span
      className={clsx(
        'px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full',
        variants[variant],
        className
      )}
    >
      {status}
    </span>
  );
}

