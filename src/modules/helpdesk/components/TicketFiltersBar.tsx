import { type TicketFilters, type TicketCategory, type TicketStatus, type TicketPriority } from '../../../shared/types/helpdesk';

interface TicketFiltersBarProps {
  filters: TicketFilters;
  categories: TicketCategory[];
  onFiltersChange: (filters: TicketFilters) => void;
  onReset: () => void;
}

export function TicketFiltersBar({ filters, categories, onFiltersChange, onReset }: TicketFiltersBarProps) {
  const statusOptions: { value: TicketStatus | ''; label: string }[] = [
    { value: '', label: 'All Status' },
    { value: 'open', label: 'Open' },
    { value: 'in-progress', label: 'In Progress' },
    { value: 'waiting', label: 'Waiting' },
    { value: 'resolved', label: 'Resolved' },
    { value: 'closed', label: 'Closed' },
  ];

  const priorityOptions: { value: TicketPriority | ''; label: string }[] = [
    { value: '', label: 'All Priorities' },
    { value: 'low', label: 'Low' },
    { value: 'medium', label: 'Medium' },
    { value: 'high', label: 'High' },
    { value: 'urgent', label: 'Urgent' },
  ];

  return (
    <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-4 mb-6">
      <div className="flex items-center justify-between mb-4">
        <div>
          <h2 className="text-lg font-semibold text-gray-900">Filters & views</h2>
          <p className="text-sm text-gray-600">Filter tickets by status, priority, category, assignee, and source</p>
        </div>
        <button
          onClick={onReset}
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50"
        >
          Reset filters
        </button>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        <select
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
          value={filters.status || ''}
          onChange={(e) => onFiltersChange({ ...filters, status: (e.target.value || undefined) as TicketStatus | undefined, page: 1 })}
        >
          {statusOptions.map((option) => (
            <option key={option.value || 'all'} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
          value={filters.priority || ''}
          onChange={(e) => onFiltersChange({ ...filters, priority: (e.target.value || undefined) as TicketPriority | undefined, page: 1 })}
        >
          {priorityOptions.map((option) => (
            <option key={option.value || 'all'} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>

        <select
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
          value={filters.categoryId || ''}
          onChange={(e) => onFiltersChange({ ...filters, categoryId: e.target.value || undefined, page: 1 })}
        >
          <option value="">All Categories</option>
          {categories.map((category) => (
            <option key={category._id} value={category._id}>
              {category.name} - {category.relatedModule}
            </option>
          ))}
        </select>

        <select
          className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white"
          value={filters.assignedTo || ''}
          onChange={(e) => onFiltersChange({ ...filters, assignedTo: e.target.value || undefined, page: 1 })}
        >
          <option value="">Anyone</option>
          <option value="me">Me</option>
          <option value="unassigned">Unassigned</option>
        </select>
      </div>
    </div>
  );
}

