import { type ReactNode } from 'react';

interface PageShellProps {
  title: string;
  /**
   * Prefer `actions`; `headerActions` kept for backward compatibility.
   */
  actions?: ReactNode;
  headerActions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function PageShell({ title, actions, headerActions, children, className = '' }: PageShellProps) {
  const resolvedActions = headerActions ?? actions;

  return (
    <div className={`p-6 ${className}`}>
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {resolvedActions && <div className="flex items-center gap-2">{resolvedActions}</div>}
      </div>
      <div>{children}</div>
    </div>
  );
}

