import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { usePermissions } from '../../../shared/hooks/usePermissions';
import { useDepartments } from '../../../shared/hooks/useDepartments';
import AllowanceComponentsPage from './AllowanceComponentsPage';
import DeductionComponentsPage from './DeductionComponentsPage';

interface PayrollSettings {
  _id?: string;
  payCycle: 'monthly' | 'bi-weekly' | 'weekly';
  cutOffDay: number; // 1-31
  defaultCurrency: string;
  pfPercentage?: number;
  ptAmount?: number;
  esiPercentage?: number;
  activeComponents?: string[];
  overtimeEnabled?: boolean;
  overtimeRateType?: 'multiplier' | 'fixed';
  overtimeRate?: number;
  standardHoursPerDay?: number;
  taxSlabs?: Array<{
    min: number;
    max?: number;
    rate: number;
  }>;
  createdAt?: string;
  updatedAt?: string;
}

interface SalaryComponent {
  _id: string;
  code: string;
  name: string;
  type: 'earning' | 'deduction';
  isTaxable?: boolean;
  isActive?: boolean;
}

export default function PayrollSettingsPage() {
  const queryClient = useQueryClient();
  const { hasAnyRole, can } = usePermissions();
  const { data: departments = [] } = useDepartments();
  const [searchParams, setSearchParams] = useSearchParams();
  const tabFromUrl = searchParams.get('tab') || 'general';
  const [activeTab, setActiveTab] = useState<'general' | 'allowances' | 'deductions'>(tabFromUrl as any);
  const [formData, setFormData] = useState<PayrollSettings>({
    payCycle: 'monthly',
    cutOffDay: 1,
    defaultCurrency: 'INR',
    pfPercentage: 12,
    ptAmount: 200,
    esiPercentage: 1.75,
    activeComponents: [],
    overtimeEnabled: false,
    overtimeRateType: 'multiplier',
    overtimeRate: 1.5,
    standardHoursPerDay: 8,
  });

  const canManagePayroll = hasAnyRole(['SUPER_ADMIN', 'HR_MANAGER', 'HR_ADMIN', 'HR', 'ACCOUNTANT']) || can('payroll', 'manage');

  useEffect(() => {
    if (tabFromUrl !== activeTab) {
      setActiveTab(tabFromUrl as any);
    }
  }, [tabFromUrl]);

  const handleTabChange = (tab: 'general' | 'allowances' | 'deductions') => {
    setActiveTab(tab);
    const next = new URLSearchParams(searchParams);
    next.set('tab', tab);
    setSearchParams(next, { replace: true });
  };

  // Fetch settings
  const { data: settingsData, isLoading, isError, error } = useQuery<PayrollSettings | null>({
    queryKey: ['payroll', 'settings'],
    queryFn: async () => {
      try {
        const response = await apiClient.get<ApiResponse<PayrollSettings>>('/api/v1/payroll/settings');
        return response.data.data;
      } catch (err: any) {
        // If endpoint doesn't exist (404), return null to use defaults
        if (err?.response?.status === 404) {
          return null;
        }
        throw err;
      }
    },
    retry: false, // Don't retry on 404
  });

  useEffect(() => {
    if (settingsData) {
      setFormData({
        payCycle: settingsData.payCycle || 'monthly',
        cutOffDay: settingsData.cutOffDay || 1,
        defaultCurrency: settingsData.defaultCurrency || 'INR',
        pfPercentage: settingsData.pfPercentage,
        ptAmount: settingsData.ptAmount,
        esiPercentage: settingsData.esiPercentage,
        activeComponents: settingsData.activeComponents || [],
        overtimeEnabled: settingsData.overtimeEnabled ?? false,
        overtimeRateType: settingsData.overtimeRateType || 'multiplier',
        overtimeRate: settingsData.overtimeRate ?? 1.5,
        standardHoursPerDay: settingsData.standardHoursPerDay ?? 8,
      });
    }
  }, [settingsData]);

  // Fetch salary components
  const { data: componentsData } = useQuery<SalaryComponent[]>({
    queryKey: ['payroll', 'components'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<SalaryComponent[]>>('/api/v1/payroll/components');
      return response.data.data || [];
    },
  });

  const updateSettingsMutation = useMutation({
    mutationFn: async (data: PayrollSettings) => {
      try {
        const response = await apiClient.patch<ApiResponse<PayrollSettings>>('/api/v1/payroll/settings', data);
        return response.data.data;
      } catch (err: any) {
        // If endpoint doesn't exist, try POST instead
        if (err?.response?.status === 404) {
          const response = await apiClient.post<ApiResponse<PayrollSettings>>('/api/v1/payroll/settings', data);
          return response.data.data;
        }
        throw err;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['payroll', 'settings'] });
      window.alert('Payroll settings updated successfully');
    },
    onError: (error: any) => {
      window.alert(error?.message || 'Failed to update payroll settings. The settings endpoint may not be implemented yet.');
    },
  });

  const components = componentsData || [];

  return (
    <PageShell title="Payroll Settings">
      <div className="space-y-4">
        <div className="flex gap-2 border-b border-gray-200">
          {[
            { id: 'general', label: 'General Settings' },
            { id: 'allowances', label: 'Allowance Types' },
            { id: 'deductions', label: 'Deduction Types' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id as any)}
              className={`px-4 py-2 text-sm font-medium border-b-2 ${
                activeTab === tab.id ? 'border-primary-600 text-primary-700' : 'border-transparent text-gray-600 hover:text-gray-800'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {activeTab === 'general' && (
          <>
            {isLoading ? (
              <div className="p-6">
                <Spinner />
              </div>
            ) : isError && (error as any)?.response?.status !== 404 ? (
              <ErrorState message={error?.message || 'Failed to load payroll settings'} onRetry={() => window.location.reload()} />
            ) : (
              <>
        <InfoCard title="Pay Cycle Configuration">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Pay Cycle</label>
              <select
                value={formData.payCycle}
                onChange={(e) => setFormData({ ...formData, payCycle: e.target.value as any })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
              >
                <option value="monthly">Monthly</option>
                <option value="bi-weekly">Bi-weekly</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Cut-off Day (1-31)</label>
              <input
                type="number"
                min="1"
                max="31"
                value={formData.cutOffDay}
                onChange={(e) => setFormData({ ...formData, cutOffDay: parseInt(e.target.value) || 1 })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
              />
              <p className="text-xs text-gray-500 mt-1">Day of month when payroll period ends</p>
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default Currency</label>
              <select
                value={formData.defaultCurrency}
                onChange={(e) => setFormData({ ...formData, defaultCurrency: e.target.value })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
              >
                <option value="INR">INR (₹)</option>
                <option value="USD">USD ($)</option>
                <option value="EUR">EUR (€)</option>
              </select>
            </div>
          </div>
        </InfoCard>

        <InfoCard title="Statutory Deductions">
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Provident Fund (PF) %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={formData.pfPercentage || ''}
                onChange={(e) => setFormData({ ...formData, pfPercentage: parseFloat(e.target.value) || undefined })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
                placeholder="12"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Professional Tax (PT) Amount</label>
              <input
                type="number"
                min="0"
                value={formData.ptAmount || ''}
                onChange={(e) => setFormData({ ...formData, ptAmount: parseInt(e.target.value) || undefined })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
                placeholder="200"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">ESI %</label>
              <input
                type="number"
                step="0.01"
                min="0"
                max="100"
                value={formData.esiPercentage || ''}
                onChange={(e) => setFormData({ ...formData, esiPercentage: parseFloat(e.target.value) || undefined })}
                disabled={!canManagePayroll}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:ring-primary-500 focus:border-primary-500 disabled:bg-gray-100"
                placeholder="1.75"
              />
            </div>
          </div>
        </InfoCard>

        <InfoCard title="Overtime Settings">
          <div className="space-y-4">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={!!formData.overtimeEnabled}
                onChange={(e) => setFormData({ ...formData, overtimeEnabled: e.target.checked })}
                disabled={!canManagePayroll}
              />
              <span className="text-sm text-gray-700">Enable overtime payout</span>
            </label>

            <div className="grid gap-4 md:grid-cols-3">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Rate Type</label>
                <select
                  value={formData.overtimeRateType || 'multiplier'}
                  onChange={(e) => setFormData({ ...formData, overtimeRateType: e.target.value as any })}
                  disabled={!canManagePayroll || !formData.overtimeEnabled}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-100"
                >
                  <option value="multiplier">Multiplier of base hourly</option>
                  <option value="fixed">Fixed per hour</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Rate</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={formData.overtimeRate ?? 1.5}
                  onChange={(e) => setFormData({ ...formData, overtimeRate: parseFloat(e.target.value) || 0 })}
                  disabled={!canManagePayroll || !formData.overtimeEnabled}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-100"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">Standard hours per day</label>
                <input
                  type="number"
                  min="1"
                  max="24"
                  value={formData.standardHoursPerDay ?? 8}
                  onChange={(e) => setFormData({ ...formData, standardHoursPerDay: parseInt(e.target.value) || 8 })}
                  disabled={!canManagePayroll || !formData.overtimeEnabled}
                  className="w-full px-3 py-2 border border-gray-300 rounded-md disabled:bg-gray-100"
                />
              </div>
            </div>
            <p className="text-xs text-gray-500">
              Overtime earnings will be added to payslips when enabled and calculated from approved attendance overtime.
            </p>
          </div>
        </InfoCard>

        <InfoCard title="Active Salary Components">
          <div className="space-y-2">
            {components.length === 0 ? (
              <p className="text-sm text-gray-500">No salary components found</p>
            ) : (
              components.map((component) => (
                <div key={component._id} className="flex items-center justify-between p-3 border border-gray-200 rounded-md">
                  <div>
                    <div className="font-medium text-sm text-gray-900">{component.name}</div>
                    <div className="text-xs text-gray-500">
                      {component.code} · {component.type} {component.isTaxable ? '· Taxable' : ''}
                    </div>
                  </div>
                  <label className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      checked={formData.activeComponents?.includes(component._id) || false}
                      onChange={(e) => {
                        const current = formData.activeComponents || [];
                        if (e.target.checked) {
                          setFormData({ ...formData, activeComponents: [...current, component._id] });
                        } else {
                          setFormData({ ...formData, activeComponents: current.filter((id) => id !== component._id) });
                        }
                      }}
                      disabled={!canManagePayroll}
                      className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                    />
                    <span className="text-sm text-gray-700">Active</span>
                  </label>
                </div>
              ))
            )}
          </div>
        </InfoCard>

        {canManagePayroll && (
          <div className="flex justify-end">
            <button
              onClick={() => updateSettingsMutation.mutate(formData)}
              disabled={updateSettingsMutation.isPending}
              className="px-4 py-2 bg-primary-600 text-white rounded-md hover:bg-primary-700 disabled:opacity-50"
            >
              Save Settings
            </button>
          </div>
        )}
              </>
            )}
          </>
        )}

        {activeTab === 'allowances' && (
          <div className="mt-4">
            <AllowanceComponentsPage />
          </div>
        )}

        {activeTab === 'deductions' && (
          <div className="mt-4">
            <DeductionComponentsPage />
          </div>
        )}
      </div>
    </PageShell>
  );
}
