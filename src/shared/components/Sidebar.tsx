import { NavLink } from 'react-router-dom';
import { clsx } from 'clsx';

interface NavItem {
  path: string;
  label: string;
  icon?: React.ReactNode;
}

interface SidebarProps {
  items: NavItem[];
  className?: string;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
}

export function Sidebar({ items, className = '', collapsed = false, onToggleCollapse }: SidebarProps) {
  return (
    <aside
      className={clsx(
        'bg-white border-r border-gray-200 h-screen fixed left-0 top-0 z-50 transition-all duration-300 flex flex-col',
        collapsed ? 'w-16' : 'w-64',
        className
      )}
      style={{ scrollbarWidth: 'thin', scrollbarColor: '#9ca3af #f3f4f6' }}
    >
      <div className={clsx('p-6 flex-1 overflow-y-auto custom-scrollbar', collapsed && 'px-2')}>
        {/* Header with toggle button */}
        <div className={clsx('flex items-center mb-6', collapsed ? 'justify-center' : 'justify-between')}>
          {!collapsed && <h2 className="text-xl font-bold text-gray-900">HRMS</h2>}
          <button
            onClick={onToggleCollapse}
            className="p-2 rounded-lg hover:bg-gray-100 text-gray-600 hover:text-gray-900 transition-colors"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              xmlns="http://www.w3.org/2000/svg"
            >
              {collapsed ? (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              ) : (
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              )}
            </svg>
          </button>
        </div>

        {/* Main navigation label */}
        {!collapsed && (
          <div className="mb-4">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Main navigation</h3>
          </div>
        )}

        {/* Navigation */}
        <nav className="space-y-1">
          {items.map((item) => (
            <NavLink
              key={item.path}
              to={item.path}
              className={({ isActive }) =>
                clsx(
                  'flex items-center gap-3 rounded-lg transition-colors group',
                  collapsed ? 'px-3 py-3 justify-center' : 'px-4 py-3',
                  isActive
                    ? 'bg-primary-50 text-primary-700 font-semibold'
                    : 'text-gray-700 hover:bg-gray-50'
                )
              }
              title={collapsed ? item.label : undefined}
            >
              {item.icon && <span className="text-xl flex-shrink-0">{item.icon}</span>}
              {!collapsed && <span className="truncate">{item.label}</span>}
            </NavLink>
          ))}
        </nav>
      </div>

      {/* Version info at bottom */}
      {!collapsed && (
        <div className="p-6 border-t border-gray-200">
          <p className="text-xs text-gray-500">
            v2.3. All systems operational
          </p>
        </div>
      )}
      <style>
        {`
          .custom-scrollbar::-webkit-scrollbar {
            width: 6px;
          }
          .custom-scrollbar::-webkit-scrollbar-thumb {
            background-color: #9ca3af;
            border-radius: 9999px;
          }
          .custom-scrollbar::-webkit-scrollbar-track {
            background-color: #f3f4f6;
          }
        `}
      </style>
    </aside>
  );
}
