import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { Spinner } from '../../../shared/components/Spinner';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { InfoCard } from '../../../shared/components/InfoCard';
import { Modal } from '../../../shared/components/Modal';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import type { Ticket, TicketStatus, TicketPriority } from '../../../shared/types/helpdesk';
import { useAuth } from '../../../shared/hooks/useAuth';
import type { Employee } from '../../../shared/types/employee';

interface TicketDetailDrawerProps {
  ticketId: string | null;
  isOpen: boolean;
  onClose: () => void;
  isEmployeeView?: boolean;
}

export function TicketDetailDrawer({ ticketId, isOpen, onClose, isEmployeeView = false }: TicketDetailDrawerProps) {
  const queryClient = useQueryClient();
  const { currentUser } = useAuth();
  const { hasAnyRole, can } = usePermissions();
  const [internalNote, setInternalNote] = useState('');
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [showTagModal, setShowTagModal] = useState(false);
  const [newTags, setNewTags] = useState('');
  const [assigneeSearch, setAssigneeSearch] = useState('');

  const canManageHelpdesk = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'IT_ADMIN']) || can('helpdesk', 'manage') || can('helpdesk', 'update');

  const {
    data: ticket,
    isLoading,
    isError,
    error,
  } = useQuery<Ticket>({
    queryKey: ['helpdesk', 'ticket', ticketId],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<Ticket>>(`/api/v1/helpdesk/tickets/${ticketId}`);
      return response.data.data;
    },
    enabled: !!ticketId && isOpen,
  });

  // Fetch employees for assignee dropdown (need employees with userId populated)
  const { data: assigneeOptions } = useQuery<Employee[]>({
    queryKey: ['employees', 'search', assigneeSearch],
    queryFn: async () => {
      const params = new URLSearchParams();
      if (assigneeSearch) {
        params.append('search', assigneeSearch);
      }
      params.append('limit', '100'); // Get more to find users
      const response = await apiClient.get<ApiResponse<Employee[]>>(`/api/v1/employees?${params.toString()}`);
      const employees = Array.isArray(response.data.data) ? response.data.data : [];
      // Filter to only employees that have a userId (linked to a user account)
      return employees.filter((emp: any) => emp.userId);
    },
    enabled: isOpen && canManageHelpdesk,
    staleTime: 30 * 1000,
  });

  const updateMutation = useMutation({
    mutationFn: async (updates: Partial<Ticket>) => {
      const response = await apiClient.patch<ApiResponse<Ticket>>(`/api/v1/helpdesk/tickets/${ticketId}`, updates);
      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'ticket', ticketId] });
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'tickets'] });
      queryClient.invalidateQueries({ queryKey: ['helpdesk', 'myTickets'] });
      setShowNoteModal(false);
      setInternalNote('');
      setShowTagModal(false);
      setNewTags('');
    },
  });

  const handleStatusChange = (newStatus: TicketStatus) => {
    updateMutation.mutate({ status: newStatus });
  };

  const handlePriorityChange = (newPriority: TicketPriority) => {
    updateMutation.mutate({ priority: newPriority });
  };

  const handleAddInternalNote = () => {
    if (!internalNote.trim()) return;
    const currentNotes = ticket?.internalNotes || '';
    const newNotes = currentNotes ? `${currentNotes}\n\n${internalNote}` : internalNote;
    updateMutation.mutate({ internalNotes: newNotes });
  };

  const handleAssignOwner = (assigneeId: string) => {
    updateMutation.mutate({ assignedTo: assigneeId });
  };

  const handleAddTags = () => {
    if (!newTags.trim()) return;
    const currentTags = ticket?.tags || [];
    const tagsToAdd = newTags.split(',').map((tag) => tag.trim()).filter(Boolean);
    const updatedTags = [...new Set([...currentTags, ...tagsToAdd])];
    updateMutation.mutate({ tags: updatedTags });
  };

  const formatDate = (dateString?: string) => {
    if (!dateString) return 'N/A';
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getEmployee = (ticket: Ticket) => {
    if (typeof ticket.employeeId === 'object' && ticket.employeeId !== null) {
      return ticket.employeeId;
    }
    return null;
  };

  const getCategory = (ticket: Ticket) => {
    if (typeof ticket.categoryId === 'object' && ticket.categoryId !== null) {
      return ticket.categoryId;
    }
    return null;
  };

  const getAssignee = (ticket: Ticket) => {
    if (ticket.assignedTo && typeof ticket.assignedTo === 'object') {
      if ('firstName' in ticket.assignedTo && ticket.assignedTo.firstName) {
        return `${ticket.assignedTo.firstName} ${ticket.assignedTo.lastName || ''}`.trim();
      }
      return ticket.assignedTo.email || 'N/A';
    }
    return 'Unassigned';
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black bg-opacity-50 z-40"
        onClick={onClose}
        aria-hidden="true"
      ></div>
      
      {/* Drawer */}
      <div className="fixed inset-y-0 right-0 w-full md:w-1/2 lg:w-2/5 bg-white shadow-xl z-50 overflow-y-auto">
      <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
        <div className="flex items-center">
          <button onClick={onClose} className="mr-3 p-2 rounded-full hover:bg-gray-100">
            <svg className="h-5 w-5 text-gray-600" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
          <h2 className="text-xl font-bold text-gray-900">Ticket Details</h2>
        </div>
      </div>

      <div className="p-6">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <Spinner size="lg" />
          </div>
        ) : isError || !ticket ? (
          <div className="text-center py-12 text-red-600">
            <p>{error?.message || 'Failed to load ticket'}</p>
          </div>
        ) : (
          <div className="space-y-6">
            {/* Header */}
            <div>
              <div className="flex items-start justify-between mb-4">
                <div className="flex-1">
                  <h3 className="text-lg font-semibold text-gray-900 mb-2">{ticket.subject}</h3>
                  <div className="flex items-center gap-2">
                    <StatusBadge
                      status={ticket.status.replace('-', ' ').charAt(0).toUpperCase() + ticket.status.replace('-', ' ').slice(1)}
                      variant={
                        ticket.status === 'resolved' || ticket.status === 'closed'
                          ? 'active'
                          : ticket.status === 'in-progress'
                          ? 'info'
                          : 'warning'
                      }
                    />
                    <StatusBadge
                      status={ticket.priority.charAt(0).toUpperCase() + ticket.priority.slice(1)}
                      variant={ticket.priority === 'urgent' || ticket.priority === 'high' ? 'error' : ticket.priority === 'medium' ? 'warning' : 'info'}
                    />
                  </div>
                </div>
                {!isEmployeeView && canManageHelpdesk && (
                  <div className="flex items-center gap-2">
                    <select
                      value={ticket.status}
                      onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                      disabled={updateMutation.isPending}
                      className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-white disabled:opacity-50"
                    >
                      <option value="open">Open</option>
                      <option value="in-progress">In Progress</option>
                      <option value="waiting">Waiting</option>
                      <option value="resolved">Resolved</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Left Column */}
              <div className="space-y-6">
                {/* Requester Details */}
                <InfoCard title="Requester">
                  {(() => {
                    const employee = getEmployee(ticket);
                    const category = getCategory(ticket);
                    return (
                      <KeyValueList
                        items={[
                          {
                            label: 'Name',
                            value: employee && 'firstName' in employee
                              ? `${employee.firstName} ${employee.lastName}`
                              : 'N/A',
                          },
                          {
                            label: 'Employee Code',
                            value: employee && 'employeeCode' in employee ? employee.employeeCode : 'N/A',
                          },
                          {
                            label: 'Department',
                            value:
                              employee && 'department' in employee && employee.department
                                ? typeof employee.department === 'object'
                                  ? employee.department.name
                                  : 'N/A'
                                : 'N/A',
                          },
                          {
                            label: 'Category',
                            value: category && 'name' in category ? `${category.name} - ${category.relatedModule}` : 'N/A',
                          },
                        ]}
                      />
                    );
                  })()}
                </InfoCard>

                {/* Ticket Info */}
                <InfoCard title="Ticket Information">
                  <KeyValueList
                    items={[
                      { label: 'Created', value: formatDate(ticket.createdAt) },
                      { label: 'Last Updated', value: formatDate(ticket.updatedAt) },
                      { label: 'Assigned To', value: getAssignee(ticket) },
                      { label: 'SLA Due', value: ticket.slaDueAt ? formatDate(ticket.slaDueAt) : 'N/A' },
                      {
                        label: 'First Response',
                        value: ticket.firstResponseAt ? formatDate(ticket.firstResponseAt) : 'Pending',
                      },
                      { label: 'Resolved', value: ticket.resolvedAt ? formatDate(ticket.resolvedAt) : 'N/A' },
                    ]}
                  />
                </InfoCard>

                {/* Description */}
                <InfoCard title="Description">
                  <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.description}</p>
                </InfoCard>

                {/* Attachments */}
                {ticket.attachments && ticket.attachments.length > 0 && (
                  <InfoCard title="Attachments">
                    <div className="space-y-2">
                      {ticket.attachments.map((attachment, index) => (
                        <div key={index} className="flex items-center justify-between p-2 bg-gray-50 rounded border">
                          <span className="text-sm text-gray-700 truncate flex-1">
                            {attachment.split('/').pop() || `Attachment ${index + 1}`}
                          </span>
                          <a
                            href={attachment}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="ml-2 px-3 py-1 text-xs bg-primary-600 text-white rounded hover:bg-primary-700"
                          >
                            View
                          </a>
                        </div>
                      ))}
                    </div>
                  </InfoCard>
                )}
              </div>

              {/* Right Column */}
              <div className="space-y-6">
                {!isEmployeeView && canManageHelpdesk && (
                  <>
                    {/* Quick Actions */}
                    <InfoCard title="Quick Actions">
                      <div className="space-y-3">
                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Change Status</label>
                          <select
                            value={ticket.status}
                            onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                            disabled={updateMutation.isPending}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white disabled:opacity-50"
                          >
                            <option value="open">Open</option>
                            <option value="in-progress">In Progress</option>
                            <option value="waiting">Waiting</option>
                            <option value="resolved">Resolved</option>
                            <option value="closed">Closed</option>
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Assign Owner</label>
                          <input
                            type="text"
                            value={assigneeSearch}
                            onChange={(e) => setAssigneeSearch(e.target.value)}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg mb-2"
                            placeholder="Search employee..."
                          />
                          <select
                            value={typeof ticket.assignedTo === 'object' && ticket.assignedTo ? (ticket.assignedTo as any)._id : ticket.assignedTo || ''}
                            onChange={(e) => {
                              handleAssignOwner(e.target.value || '');
                            }}
                            disabled={updateMutation.isPending}
                            className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg bg-white disabled:opacity-50"
                          >
                            <option value="">Unassigned</option>
                            {assigneeOptions?.map((emp) => {
                              // Use employee's userId if available (could be object or string)
                              let userId: string | undefined;
                              if ((emp as any).userId) {
                                userId = typeof (emp as any).userId === 'object' 
                                  ? (emp as any).userId._id || (emp as any).userId 
                                  : (emp as any).userId;
                              }
                              // Only show employees with userId (linked to user account)
                              if (!userId) return null;
                              return (
                                <option key={emp._id} value={userId}>
                                  {emp.firstName} {emp.lastName} ({emp.employeeCode})
                                </option>
                              );
                            })}
                          </select>
                        </div>

                        <div>
                          <label className="block text-xs font-medium text-gray-700 mb-1">Tags</label>
                          <div className="flex flex-wrap gap-1 mb-2">
                            {ticket.tags && ticket.tags.length > 0 ? (
                              ticket.tags.map((tag, idx) => (
                                <span
                                  key={idx}
                                  className="px-2 py-1 text-xs bg-gray-100 text-gray-700 rounded-md"
                                >
                                  {tag}
                                </span>
                              ))
                            ) : (
                              <span className="text-xs text-gray-500">No tags</span>
                            )}
                          </div>
                          <button
                            onClick={() => setShowTagModal(true)}
                            className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                          >
                            Add Tags
                          </button>
                        </div>

                        <button
                          onClick={() => setShowNoteModal(true)}
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                        >
                          Add Internal Note
                        </button>
                        <button
                          onClick={() => {
                            if (currentUser?.id) {
                              updateMutation.mutate({ assignedTo: currentUser.id });
                            }
                          }}
                          disabled={
                            updateMutation.isPending ||
                            (ticket.assignedTo && typeof ticket.assignedTo === 'object' && 'email' in ticket.assignedTo && ticket.assignedTo.email === currentUser?.email) ||
                            (ticket.assignedTo === currentUser?.id)
                          }
                          className="w-full px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-50"
                        >
                          Assign to Me
                        </button>
                        {ticket.status !== 'resolved' && ticket.status !== 'closed' && (
                          <button
                            onClick={() => handleStatusChange('resolved')}
                            disabled={updateMutation.isPending}
                            className="w-full px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 text-sm font-medium"
                          >
                            Mark Resolved
                          </button>
                        )}
                      </div>
                    </InfoCard>

                    {/* Internal Notes */}
                    {ticket.internalNotes && (
                      <InfoCard title="Internal Notes">
                        <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.internalNotes}</p>
                      </InfoCard>
                    )}
                  </>
                )}

                {/* Resolution Summary */}
                {ticket.resolutionSummary && (
                  <InfoCard title="Resolution Summary">
                    <p className="text-sm text-gray-700 whitespace-pre-wrap">{ticket.resolutionSummary}</p>
                  </InfoCard>
                )}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Internal Note Modal */}
      <Modal
        isOpen={showNoteModal}
        onClose={() => {
          setShowNoteModal(false);
          setInternalNote('');
        }}
        title="Add Internal Note"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Internal Note</label>
            <textarea
              value={internalNote}
              onChange={(e) => setInternalNote(e.target.value)}
              placeholder="Add internal note (not visible to employee)..."
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              rows={6}
            />
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => {
                setShowNoteModal(false);
                setInternalNote('');
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleAddInternalNote}
              disabled={!internalNote.trim() || updateMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updateMutation.isPending ? 'Adding...' : 'Add Note'}
            </button>
          </div>
        </div>
      </Modal>

      {/* Add Tags Modal */}
      <Modal
        isOpen={showTagModal}
        onClose={() => {
          setShowTagModal(false);
          setNewTags('');
        }}
        title="Add Tags"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">Tags (comma-separated)</label>
            <input
              type="text"
              value={newTags}
              onChange={(e) => setNewTags(e.target.value)}
              placeholder="e.g., hardware, software, urgent"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
            />
            <p className="text-xs text-gray-500 mt-1">Separate multiple tags with commas</p>
          </div>
          <div className="flex items-center justify-end gap-3">
            <button
              onClick={() => {
                setShowTagModal(false);
                setNewTags('');
              }}
              className="px-4 py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              onClick={handleAddTags}
              disabled={!newTags.trim() || updateMutation.isPending}
              className="px-4 py-2 text-sm bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {updateMutation.isPending ? 'Adding...' : 'Add Tags'}
            </button>
          </div>
        </div>
      </Modal>
      </div>
    </>
  );
}

