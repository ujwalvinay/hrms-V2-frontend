import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { clsx } from 'clsx';
import type { Employee, PaginatedResponse, EmployeeFilters, PaginationInfo } from '../../../shared/types/employee';
import { useDepartments } from '../../../shared/hooks/useDepartments';
import { EmployeeAvatar } from '../../../shared/components/EmployeeAvatar';

export function EmployeesListPage() {
  const navigate = useNavigate();
  const [filters, setFilters] = useState<EmployeeFilters>({
    page: 1,
    limit: 10,
    search: '',
  });
  const [selectedEmployees, setSelectedEmployees] = useState<string[]>([]);
  const [locationFilter, setLocationFilter] = useState<string>('all');
  const [employeeListFilter, setEmployeeListFilter] = useState<string>('all');
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('table');
  const { data: departments } = useDepartments();

  const {
    data: employeesData,
    isLoading,
    isError,
    error,
    refetch,
  } = useQuery<PaginatedResponse<Employee>>({
    queryKey: ['employees', filters],
    queryFn: async (): Promise<PaginatedResponse<Employee>> => {
      const params = new URLSearchParams();
      if (filters.search) params.append('search', filters.search);
      if (filters.department) params.append('department', filters.department);
      if (filters.designation) params.append('designation', filters.designation);
      if (filters.status) params.append('status', filters.status);
      if (filters.employmentType) params.append('employmentType', filters.employmentType);
      if (filters.manager) params.append('manager', filters.manager);
      if (filters.page) params.append('page', filters.page.toString());
      if (filters.limit) params.append('limit', filters.limit.toString());
      if (filters.sortBy) params.append('sortBy', filters.sortBy);
      if (filters.sortOrder) params.append('sortOrder', filters.sortOrder);

      // Backend returns: { success: true, data: Employee[], pagination: {...} }
      // Axios response.data is the JSON body: { success: true, data: Employee[], pagination: {...} }
      const response = await apiClient.get<ApiResponse<Employee[]> & { pagination: PaginationInfo }>(
        `/api/v1/employees?${params.toString()}`
      );
      
      // Transform backend response to match PaginatedResponse structure
      const responseData = response.data as unknown as {
        success: boolean;
        data: Employee[];
        pagination: PaginationInfo;
      };
      
      const employees = Array.isArray(responseData?.data) ? responseData.data : [];
      const pagination: PaginationInfo = responseData?.pagination || {
        page: filters.page || 1,
        limit: filters.limit || 10,
        total: 0,
        totalPages: 0,
      };
      
      return {
        data: employees,
        pagination,
      };
    },
  });

  const handleSearch = (searchTerm: string) => {
    setFilters((prev) => ({ ...prev, search: searchTerm, page: 1 }));
  };

  const formatDate = (dateString: string) => {
    return new Date(dateString).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getDepartmentName = (employee: Employee): string => {
    if (typeof employee.department === 'object' && employee.department?.name) {
      return employee.department.name;
    }
    return 'N/A';
  };

  const getDesignationName = (employee: Employee): string => {
    if (typeof employee.designation === 'object' && employee.designation?.name) {
      return employee.designation.name;
    }
    return 'N/A';
  };

  const getManagerName = (employee: Employee): string => {
    if (!employee.manager) return 'N/A';
    if (typeof employee.manager === 'object') {
      return `${employee.manager.firstName} ${employee.manager.lastName}`;
    }
    return 'N/A';
  };

  const getLocation = (employee: Employee): string => {
    if (!employee.address) return 'N/A';
    const parts = [];
    if (employee.address.city) parts.push(employee.address.city);
    if (employee.address.state) parts.push(employee.address.state);
    if (employee.address.country) parts.push(employee.address.country);
    return parts.length > 0 ? parts.join(', ') : 'N/A';
  };

  const getStatusBadgeClass = (status: Employee['status']) => {
    const classes = {
      active: 'bg-green-100 text-green-800',
      inactive: 'bg-gray-100 text-gray-800',
      'on-leave': 'bg-yellow-100 text-yellow-800',
      terminated: 'bg-red-100 text-red-800',
      resigned: 'bg-orange-100 text-orange-800',
    };
    return classes[status] || classes.inactive;
  };
  
  const formatStatusLabel = (status: Employee['status']) => {
    if (status === 'on-leave') return 'On leave';
    if (status === 'on-notice' || status === 'resigned') return 'On notice';
    return status.charAt(0).toUpperCase() + status.slice(1);
  };

  const handleSelectEmployee = (employeeId: string) => {
    setSelectedEmployees((prev) =>
      prev.includes(employeeId) ? prev.filter((id) => id !== employeeId) : [...prev, employeeId]
    );
  };

  const handleSelectAll = () => {
    const employees = employeesData?.data || [];
    if (selectedEmployees.length === employees.length) {
      setSelectedEmployees([]);
    } else {
      setSelectedEmployees(employees.map((emp) => emp._id));
    }
  };

  // Get employees array with safe defaults
  const employees = employeesData?.data || [];
  const pagination = employeesData?.pagination;
  const totalEmployees = pagination?.total || employees.length;

  if (isError) {
    return (
      <PageShell title="Employee Directory">
        <ErrorState
          message={error?.message || 'Failed to load employees'}
          onRetry={() => refetch()}
        />
      </PageShell>
    );
  }

  return (
    <div className="p-6 w-full max-w-full">
      {/* Page Header */}
      <div className="mb-6">
        <div className="flex items-center justify-between mb-2">
          <h1 className="text-2xl font-bold text-gray-900">Employee Directory</h1>
          <div className="flex items-center gap-3">
            <button className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50">
              Export
            </button>
            <button className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium">
              Add Employee
            </button>
          </div>
        </div>
        <p className="text-sm text-gray-600">
          {totalEmployees} employees • Use filters and bulk actions to manage records.
        </p>
      </div>

      <div className="bg-white rounded-lg shadow-sm border border-gray-200 w-full max-w-full">
        {/* Search and Primary Filters */}
        <div className="p-4 border-b border-gray-200">
          <div className="flex items-center gap-4 mb-4">
            <div className="flex-1 relative">
              <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                <svg className="h-5 w-5 text-gray-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                </svg>
              </div>
              <input
                type="text"
                placeholder="Search by name, ID, role..."
                value={filters.search || ''}
                onChange={(e) => handleSearch(e.target.value)}
                className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500 text-sm"
              />
            </div>
            <div>
              <select
                value={filters.department || ''}
                onChange={(e) =>
                  setFilters((prev) => ({
                    ...prev,
                    department: e.target.value || undefined,
                    page: 1,
                  }))
                }
                className="px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 bg-white"
              >
                <option value="">All departments</option>
                {departments?.map((dept) => (
                  <option key={dept._id} value={dept._id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Filter Buttons */}
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setLocationFilter('all')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  locationFilter === 'all'
                    ? 'bg-primary-100 text-primary-700 border border-primary-300'
                    : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                )}
              >
                All locations
              </button>
              <button
                onClick={() => setLocationFilter('department')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  locationFilter === 'department'
                    ? 'bg-primary-100 text-primary-700 border border-primary-300'
                    : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                )}
              >
                Department
              </button>
              <button
                onClick={() => setLocationFilter('job-level')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  locationFilter === 'job-level'
                    ? 'bg-primary-100 text-primary-700 border border-primary-300'
                    : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                )}
              >
                Job level
              </button>
              <button
                onClick={() => setLocationFilter('status')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  locationFilter === 'status'
                    ? 'bg-primary-100 text-primary-700 border border-primary-300'
                    : 'text-gray-700 border border-gray-300 hover:bg-gray-50'
                )}
              >
                Status
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-sm text-gray-600 mr-2">Bulk actions</span>
              <select className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 bg-white">
                <option>Select action</option>
                <option>Export selected</option>
                <option>Change status</option>
                <option>Assign to department</option>
              </select>
              <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                Import
              </button>
              <button className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg text-gray-700 hover:bg-gray-50">
                Columns
              </button>
            </div>
          </div>
        </div>

        {/* Employee List Section Header */}
        <div className="p-4 border-b border-gray-200 bg-gray-50">
          <div className="flex items-center justify-between mb-3">
            <div>
              <h2 className="text-lg font-semibold text-gray-900">Employee list</h2>
              <p className="text-sm text-gray-600 mt-1">
                View, search and manage employees - use the view icon to open profile.
              </p>
            </div>
          </div>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setEmployeeListFilter('all')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  employeeListFilter === 'all'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                All employees
              </button>
              <button
                onClick={() => setEmployeeListFilter('my-team')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  employeeListFilter === 'my-team'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                My team
              </button>
              <button
                onClick={() => setEmployeeListFilter('new-hires')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  employeeListFilter === 'new-hires'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                New hires
              </button>
              <button
                onClick={() => setEmployeeListFilter('on-probation')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  employeeListFilter === 'on-probation'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                On probation
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setViewMode('cards')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  viewMode === 'cards'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                Cards
              </button>
              <button
                onClick={() => setViewMode('table')}
                className={clsx(
                  'px-3 py-1.5 text-sm font-medium rounded-lg transition-colors',
                  viewMode === 'table'
                    ? 'bg-primary-600 text-white'
                    : 'text-gray-700 bg-white border border-gray-300 hover:bg-gray-50'
                )}
              >
                Table
              </button>
              {pagination && (
                <span className="text-sm text-gray-600 ml-4">
                  Showing {((pagination.page - 1) * pagination.limit) + 1}-{Math.min(pagination.page * pagination.limit, pagination.total)} of {pagination.total}
                </span>
              )}
            </div>
          </div>
        </div>

        {/* Table */}
        {isLoading ? (
          <div className="p-12 flex justify-center">
            <Spinner size="lg" />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto w-full">
              <table className="w-full">
                <thead className="bg-gray-50 border-b border-gray-200">
                  <tr>
                    <th className="px-4 py-3 text-left w-12">
                      <input
                        type="checkbox"
                        checked={employees.length > 0 && selectedEmployees.length === employees.length}
                        onChange={handleSelectAll}
                        className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                      />
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Name & role
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Employee ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Department
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Job title
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Employment type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Location
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Status
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Manager
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Join date
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="bg-white divide-y divide-gray-200">
                  {employees.length === 0 ? (
                    <tr>
                      <td colSpan={11} className="px-6 py-8 text-center text-gray-500">
                        No employees found
                      </td>
                    </tr>
                  ) : (
                    employees.map((employee) => (
                      <tr
                        key={employee._id}
                        className="hover:bg-gray-50 cursor-pointer"
                        onClick={() => navigate(`/admin/employees/${employee._id}`)}
                      >
                        <td className="px-4 py-4" onClick={(e) => e.stopPropagation()}>
                          <input
                            type="checkbox"
                            checked={selectedEmployees.includes(employee._id)}
                            onChange={() => handleSelectEmployee(employee._id)}
                            className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                          />
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                            <div className="flex items-center">
                            <EmployeeAvatar
                              name={`${employee.firstName} ${employee.lastName}`}
                              profilePhotoUrl={employee.profilePhotoUrl || undefined}
                              size="sm"
                              className="mr-3 flex-shrink-0"
                            />
                            <div className="min-w-0">
                              <div className="text-sm font-medium text-gray-900 truncate">
                                {employee.firstName} {employee.lastName}
                              </div>
                              <div className="text-sm text-gray-500 truncate">{getDesignationName(employee)}</div>
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {employee.employeeCode}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {getDepartmentName(employee)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {getDesignationName(employee)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {employee.employmentType || 'N/A'}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {getLocation(employee)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap">
                          <span
                            className={clsx(
                              'px-2.5 py-1 inline-flex text-xs leading-5 font-semibold rounded-full',
                              getStatusBadgeClass(employee.status)
                            )}
                          >
                            {formatStatusLabel(employee.status)}
                          </span>
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-900">
                          {getManagerName(employee)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm text-gray-500">
                          {formatDate(employee.joinDate)}
                        </td>
                        <td className="px-4 py-4 whitespace-nowrap text-sm" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => navigate(`/admin/employees/${employee._id}`)}
                            className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded"
                          >
                            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
                            </svg>
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

          </>
        )}
      </div>
    </div>
  );
}
