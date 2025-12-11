import { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import type { CompanySettings, UpdateCompanySettingsRequest } from '../../../shared/types/settings';

export default function CompanySettingsPage() {
  const queryClient = useQueryClient();
  const [formData, setFormData] = useState<Partial<CompanySettings>>({});
  const [isDirty, setIsDirty] = useState(false);
  const [originalData, setOriginalData] = useState<Partial<CompanySettings>>({});

  // Fetch company settings
  const {
    data: settings,
    isLoading,
    isError,
    error,
  } = useQuery<CompanySettings>({
    queryKey: ['settings', 'company'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<CompanySettings>>('/api/v1/settings/company');
      return response.data.data;
    },
  });

  // Update form data when settings are loaded
  useEffect(() => {
    if (settings) {
      // Normalize logo URL to use correct API base URL
      const normalizedSettings = { ...settings };
      if (normalizedSettings.logoUrl) {
        const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
        if (normalizedSettings.logoUrl.includes('localhost:3000')) {
          normalizedSettings.logoUrl = normalizedSettings.logoUrl.replace(/http:\/\/localhost:3000/g, apiBaseUrl);
        } else if (!normalizedSettings.logoUrl.startsWith('http')) {
          normalizedSettings.logoUrl = `${apiBaseUrl}${normalizedSettings.logoUrl.startsWith('/') ? '' : '/'}${normalizedSettings.logoUrl}`;
        }
      }
      setFormData(normalizedSettings);
      setOriginalData(normalizedSettings);
      setIsDirty(false);
    }
  }, [settings]);

  // Track form changes
  const handleChange = (field: keyof CompanySettings, value: any) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
    setIsDirty(true);
  };

  // Update mutation
  const updateMutation = useMutation({
    mutationFn: async (data: UpdateCompanySettingsRequest) => {
      const response = await apiClient.patch<ApiResponse<CompanySettings>>('/api/v1/settings/company', data);
      return response.data.data;
    },
    onSuccess: (data) => {
      queryClient.setQueryData(['settings', 'company'], data);
      setOriginalData(data);
      setIsDirty(false);
      alert('Settings saved successfully!');
    },
    onError: (error: any) => {
      alert(`Failed to save settings: ${error.message || 'Unknown error'}`);
    },
  });

  const handleSave = () => {
    if (!isDirty) return;

    // Only send changed fields
    const changes: UpdateCompanySettingsRequest = {};
    Object.keys(formData).forEach((key) => {
      const field = key as keyof CompanySettings;
      if (formData[field] !== originalData[field]) {
        changes[field as keyof UpdateCompanySettingsRequest] = formData[field] as any;
      }
    });

    updateMutation.mutate(changes);
  };

  const workWeekOptions = [
    { value: 'monday', label: 'Monday' },
    { value: 'tuesday', label: 'Tuesday' },
    { value: 'wednesday', label: 'Wednesday' },
    { value: 'thursday', label: 'Thursday' },
    { value: 'friday', label: 'Friday' },
    { value: 'saturday', label: 'Saturday' },
    { value: 'sunday', label: 'Sunday' },
  ];

  if (isLoading) {
    return (
      <PageShell title="Company settings">
        <div className="p-6">
          <div className="flex justify-center items-center h-64">
            <Spinner size="lg" />
          </div>
        </div>
      </PageShell>
    );
  }

  if (isError) {
    return (
      <PageShell title="Company settings">
        <div className="p-6">
          <ErrorState message={error?.message || 'Failed to load company settings'} />
        </div>
      </PageShell>
    );
  }

  return (
    <PageShell title="Company settings">
      <div className="p-6 w-full max-w-full">
        {/* Header */}
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">Company settings.</h1>
          <p className="text-sm text-gray-600 mt-1">
            Configure company profile, time zone, workweek and system defaults.
          </p>
        </div>

        {/* Company Profile */}
        <InfoCard title="Company profile" className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Company name *</label>
              <input
                type="text"
                value={formData.companyName || ''}
                onChange={(e) => handleChange('companyName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                required
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Legal name</label>
              <input
                type="text"
                value={formData.legalName || ''}
                onChange={(e) => handleChange('legalName', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default email</label>
              <input
                type="email"
                value={formData.defaultEmail || ''}
                onChange={(e) => handleChange('defaultEmail', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Website</label>
              <input
                type="url"
                value={formData.website || ''}
                onChange={(e) => handleChange('website', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Logo</label>
              <div className="flex items-center gap-4">
                {formData.logoUrl && (
                  <img 
                    src={formData.logoUrl} 
                    alt="Company logo" 
                    className="h-16 w-16 object-contain border border-gray-200 rounded"
                    onError={(e) => {
                      console.error('Failed to load logo image:', formData.logoUrl);
                      console.error('Image error details:', e);
                    }}
                    onLoad={() => {
                      console.log('Logo image loaded successfully:', formData.logoUrl);
                    }}
                  />
                )}
                <div className="flex-1">
                  <input
                    type="file"
                    accept="image/jpeg,image/jpg,image/png,image/gif,image/svg+xml,image/webp"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const formData = new FormData();
                        formData.append('logo', file);
                        // Upload file
                        const uploadLogo = async () => {
                          try {
                            const token = localStorage.getItem('accessToken');
                            const response = await fetch(`${import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000'}/api/v1/settings/company/logo`, {
                              method: 'POST',
                              headers: {
                                Authorization: `Bearer ${token}`,
                              },
                              body: formData,
                            });
                            const data = await response.json();
                            if (data.success && data.data?.logoUrl) {
                              let logoUrl = data.data.logoUrl;
                              
                              // Normalize URL to use correct API base URL
                              const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
                              if (logoUrl.includes('localhost:3000')) {
                                logoUrl = logoUrl.replace(/http:\/\/localhost:3000/g, apiBaseUrl);
                              } else if (!logoUrl.startsWith('http')) {
                                logoUrl = `${apiBaseUrl}${logoUrl.startsWith('/') ? '' : '/'}${logoUrl}`;
                              }
                              
                              // Update form state
                              handleChange('logoUrl', logoUrl);
                              
                              // Update query cache
                              queryClient.setQueryData(['settings', 'company'], (old: CompanySettings | undefined) => {
                                if (old) {
                                  return { ...old, logoUrl };
                                }
                                return old;
                              });
                              
                              // Invalidate to trigger refetch
                              queryClient.invalidateQueries({ queryKey: ['settings', 'company'] });
                              
                              alert('Logo uploaded successfully!');
                            } else {
                              alert(`Failed to upload logo: ${data.message || 'Unknown error'}`);
                            }
                          } catch (error: any) {
                            alert(`Failed to upload logo: ${error.message || 'Unknown error'}`);
                          }
                        };
                        uploadLogo();
                      }
                    }}
                    className="block w-full text-sm text-gray-700 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-medium file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
                  />
                  <p className="text-xs text-gray-500 mt-1">Upload an image file (max 5MB)</p>
                  {formData.logoUrl && (
                    <button
                      type="button"
                      onClick={() => handleChange('logoUrl', '')}
                      className="mt-2 text-xs text-red-600 hover:text-red-700"
                    >
                      Remove logo
                    </button>
                  )}
                </div>
              </div>
            </div>
          </div>
        </InfoCard>

        {/* Localization */}
        <InfoCard title="Localization" className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Time zone *</label>
              <select
                value={formData.timezone || 'UTC'}
                onChange={(e) => handleChange('timezone', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="UTC">UTC</option>
                <option value="America/New_York">America/New_York (EST/EDT)</option>
                <option value="America/Chicago">America/Chicago (CST/CDT)</option>
                <option value="America/Denver">America/Denver (MST/MDT)</option>
                <option value="America/Los_Angeles">America/Los_Angeles (PST/PDT)</option>
                <option value="Europe/London">Europe/London (GMT/BST)</option>
                <option value="Europe/Paris">Europe/Paris (CET/CEST)</option>
                <option value="Asia/Dubai">Asia/Dubai (GST)</option>
                <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                <option value="Asia/Singapore">Asia/Singapore (SGT)</option>
                <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default locale</label>
              <select
                value={formData.defaultLocale || 'en-US'}
                onChange={(e) => handleChange('defaultLocale', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="en-US">English (US)</option>
                <option value="en-GB">English (UK)</option>
                <option value="es-ES">Spanish</option>
                <option value="fr-FR">French</option>
                <option value="de-DE">German</option>
                <option value="hi-IN">Hindi</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Date format</label>
              <select
                value={formData.dateFormat || 'MM/DD/YYYY'}
                onChange={(e) => handleChange('dateFormat', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                <option value="DD/MM/YYYY">DD/MM/YYYY</option>
                <option value="YYYY-MM-DD">YYYY-MM-DD</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Time format</label>
              <select
                value={formData.timeFormat || '12h'}
                onChange={(e) => handleChange('timeFormat', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="12h">12-hour</option>
                <option value="24h">24-hour</option>
              </select>
            </div>
          </div>
        </InfoCard>

        {/* Work Schedule */}
        <InfoCard title="Work schedule" className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="md:col-span-2">
              <label className="block text-sm font-medium text-gray-700 mb-1">Work week days *</label>
              <div className="flex flex-wrap gap-2 mt-2">
                {workWeekOptions.map((day) => (
                  <label key={day.value} className="flex items-center">
                    <input
                      type="checkbox"
                      checked={(formData.workWeekDays || []).includes(day.value)}
                      onChange={(e) => {
                        const current = formData.workWeekDays || [];
                        if (e.target.checked) {
                          handleChange('workWeekDays', [...current, day.value]);
                        } else {
                          handleChange('workWeekDays', current.filter((d) => d !== day.value));
                        }
                      }}
                      className="mr-2"
                    />
                    <span className="text-sm text-gray-700">{day.label}</span>
                  </label>
                ))}
              </div>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default work day hours</label>
              <input
                type="number"
                min="1"
                max="24"
                value={formData.defaultWorkDayHours || 8}
                onChange={(e) => handleChange('defaultWorkDayHours', parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Week start day</label>
              <select
                value={formData.weekStartDay || 'monday'}
                onChange={(e) => handleChange('weekStartDay', e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              >
                <option value="monday">Monday</option>
                <option value="sunday">Sunday</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default shift type</label>
              <input
                type="text"
                value={formData.defaultShiftType || ''}
                onChange={(e) => handleChange('defaultShiftType', e.target.value)}
                placeholder="e.g., Standard, Night Shift"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </InfoCard>

        {/* HR Defaults */}
        <InfoCard title="HR defaults" className="mb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default leave year start</label>
              <input
                type="text"
                value={formData.defaultLeaveYearStart || ''}
                onChange={(e) => handleChange('defaultLeaveYearStart', e.target.value)}
                placeholder="MM-DD (e.g., 01-01)"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default leave policy ID</label>
              <input
                type="text"
                value={formData.defaultLeavePolicyId || ''}
                onChange={(e) => handleChange('defaultLeavePolicyId', e.target.value)}
                placeholder="Leave policy reference"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
                readOnly
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Default attendance grace minutes</label>
              <input
                type="number"
                min="0"
                value={formData.defaultAttendanceGraceMinutes || 0}
                onChange={(e) => handleChange('defaultAttendanceGraceMinutes', parseInt(e.target.value, 10))}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
        </InfoCard>

        {/* Save Button */}
        <div className="flex justify-end gap-3 mt-6">
          <button
            onClick={handleSave}
            disabled={!isDirty || updateMutation.isPending}
            className="px-6 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 disabled:opacity-50 disabled:cursor-not-allowed font-medium transition-colors"
          >
            {updateMutation.isPending ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </div>
    </PageShell>
  );
}

