import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { PageShell } from '../../../shared/components/PageShell';
import { Spinner } from '../../../shared/components/Spinner';
import { ErrorState } from '../../../shared/components/ErrorState';
import { InfoCard } from '../../../shared/components/InfoCard';
import { KeyValueList } from '../../../shared/components/KeyValueList';
import { StatusBadge } from '../../../shared/components/StatusBadge';
import { useAuth } from '../../../shared/hooks/useAuth';
import type { CurrentUser } from '../../../shared/types/auth';
import { apiClient, type ApiResponse } from '../../../shared/api/client';
import {
  uploadMyProfilePhoto,
  changeMyPassword,
  fetchMyNotificationPreferences,
  updateMyNotificationPreferences,
} from '../../employees/api';
import { updateEmployeeById } from '../../employees/api';

export default function AdminProfilePage() {
  const { currentUser, refetchUser } = useAuth();
  const queryClient = useQueryClient();
  const [showEdit, setShowEdit] = useState(false);
  const [showPwd, setShowPwd] = useState(false);
  const [passwordForm, setPasswordForm] = useState({ currentPassword: '', newPassword: '', confirm: '' });
  const [photoUploading, setPhotoUploading] = useState(false);
  const [personalForm, setPersonalForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    designation: '',
    department: '',
    location: '',
  });

  const { data: me, isLoading, isError, error } = useQuery<CurrentUser>({
    queryKey: ['auth', 'me'],
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<CurrentUser>>('/api/v1/auth/me');
      return response.data.data;
    },
  });

  const primaryRoleName = useMemo(() => {
    const firstRole = me?.roles?.[0];
    if (typeof firstRole === 'string') return firstRole;
    return firstRole?.name || '';
  }, [me?.roles]);

  const { data: employee } = useQuery({
    queryKey: ['admin', 'self', 'employee', me?.employeeId],
    enabled: !!me?.employeeId,
    queryFn: async () => {
      const response = await apiClient.get<ApiResponse<any>>(`/api/v1/employees/${me?.employeeId}`);
      return response.data.data;
    },
    onSuccess: (emp) => {
      setPersonalForm({
        fullName: [emp?.firstName, emp?.lastName].filter(Boolean).join(' ') || '',
        email: me?.email || '',
        phone: emp?.phone || '',
        designation: emp?.designation?.name || primaryRoleName || '',
        department: emp?.department?.name || '',
        location: [emp?.address?.city, emp?.address?.state, emp?.address?.country].filter(Boolean).join(', '),
      });
    },
  });

  const { data: prefs, isLoading: loadingPrefs } = useQuery({
    queryKey: ['auth', 'me', 'notification-preferences'],
    queryFn: fetchMyNotificationPreferences,
  });

  const notifMutation = useMutation({
    mutationFn: updateMyNotificationPreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['auth', 'me', 'notification-preferences'] });
      alert('Preferences updated');
    },
    onError: (err: any) => alert(err?.message || 'Failed to update preferences'),
  });

  const handlePhoto = async (file: File) => {
    setPhotoUploading(true);
    try {
      await uploadMyProfilePhoto(file);
      await refetchUser();
      queryClient.invalidateQueries({ queryKey: ['auth', 'me'] });
      alert('Photo updated');
    } catch (err: any) {
      alert(err?.message || 'Photo upload failed');
    } finally {
      setPhotoUploading(false);
    }
  };

  const handleChangePassword = async () => {
    if (passwordForm.newPassword !== passwordForm.confirm) {
      alert('Passwords do not match');
      return;
    }
    try {
      await changeMyPassword(passwordForm.currentPassword, passwordForm.newPassword);
      setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' });
      setShowPwd(false);
      alert('Password changed');
    } catch (err: any) {
      alert(err?.message || 'Failed to change password');
    }
  };

  const handleSavePersonal = async () => {
    if (!employee?._id) return;
    const [firstName, ...rest] = (personalForm.fullName || '').trim().split(' ');
    const lastName = rest.join(' ');
    const [city, state, country] = (personalForm.location || '').split(',').map((v) => v.trim()).concat(['', '', '']).slice(0, 3);
    try {
      await updateEmployeeById(employee._id, {
        firstName: firstName || employee.firstName,
        lastName: lastName || employee.lastName,
        phone: personalForm.phone,
        address: {
          city: city || undefined,
          state: state || undefined,
          country: country || undefined,
        },
      });
      await queryClient.invalidateQueries({ queryKey: ['admin', 'self', 'employee', me?.employeeId] });
      await refetchUser();
      setShowEdit(false);
      alert('Profile updated');
    } catch (err: any) {
      alert(err?.message || 'Failed to update profile');
    }
  };

  const initials = useMemo(() => {
    if (!me) return 'AD';
    return (me.email?.[0] || 'A').toUpperCase();
  }, [me]);

  const normalizeUrl = (url?: string | null) => {
    if (!url) return undefined;
    if (url.startsWith('http')) return url;
    const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    const cleaned = url.startsWith('/') ? url : `/${url}`;
    return `${apiBaseUrl}${cleaned}`;
  };

  if (isLoading) {
    return (
      <PageShell title="My Profile">
        <div className="p-6 flex justify-center">
          <Spinner />
        </div>
      </PageShell>
    );
  }

  if (isError || !me) {
    return (
      <PageShell title="My Profile">
        <ErrorState message={(error as any)?.message || 'Failed to load profile'} />
      </PageShell>
    );
  }

  return (
    <PageShell title="My Profile">
      <div className="p-6 space-y-6">
        <div className="bg-white border border-gray-200 rounded-lg p-6 flex flex-col md:flex-row gap-4 items-start md:items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="relative h-16 w-16">
              {me.profilePhotoUrl ? (
                <img
                  src={normalizeUrl(me.profilePhotoUrl)}
                  alt={me.email}
                  className="h-16 w-16 rounded-full object-cover"
                />
              ) : (
                <div className="h-16 w-16 rounded-full bg-primary-600 text-white font-bold flex items-center justify-center text-2xl">
                  {initials}
                </div>
              )}
              <label className="absolute bottom-0 right-0 bg-white border border-gray-300 rounded-full p-1 shadow cursor-pointer text-xs">
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) handlePhoto(file);
                  }}
                  disabled={photoUploading}
                />
                {photoUploading ? '...' : '📷'}
              </label>
            </div>
            <div>
              <h1 className="text-2xl font-bold text-gray-900">{me.email}</h1>
              <p className="text-sm text-gray-600 mt-1">{employee?.designation?.name || primaryRoleName || '—'}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge
              status={me.status}
              variant={me.status === 'active' ? 'active' : 'inactive'}
            />
          </div>
        </div>

        <InfoCard
          title="Personal Details"
          actions={
            <button
              onClick={() => {
                if (!showEdit) {
                  setPersonalForm({
                    fullName: [employee?.firstName, employee?.lastName].filter(Boolean).join(' ') || '',
                    email: me.email || '',
                    phone: employee?.phone || '',
                    designation: employee?.designation?.name || primaryRoleName || '',
                    department: employee?.department?.name || '',
                    location: [employee?.address?.city, employee?.address?.state, employee?.address?.country]
                      .filter(Boolean)
                      .join(', '),
                  });
                }
                setShowEdit((v) => !v);
              }}
              className="text-sm text-primary-600 hover:text-primary-700 font-medium"
            >
              {showEdit ? 'Close' : 'Edit'}
            </button>
          }
        >
          {showEdit ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <label className="text-sm text-gray-700">
                Full name
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={personalForm.fullName}
                  placeholder={personalForm.fullName || 'Enter full name'}
                  onChange={(e) => setPersonalForm((f) => ({ ...f, fullName: e.target.value }))}
                />
              </label>
              <label className="text-sm text-gray-700">
                Work email
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-gray-50"
                  value={personalForm.email}
                  placeholder={personalForm.email || 'Work email'}
                  disabled
                  readOnly
                />
              </label>
              <label className="text-sm text-gray-700">
                Phone
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={personalForm.phone}
                  placeholder={personalForm.phone || 'Phone'}
                  onChange={(e) => setPersonalForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </label>
              <label className="text-sm text-gray-700">
                Designation
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-gray-50"
                  value={personalForm.designation}
                  placeholder={personalForm.designation || 'Designation'}
                  disabled
                  readOnly
                />
              </label>
              <label className="text-sm text-gray-700">
                Department
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm bg-gray-50"
                  value={personalForm.department}
                  placeholder={personalForm.department || 'Department'}
                  disabled
                  readOnly
                />
              </label>
              <label className="text-sm text-gray-700">
                Location
                <input
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={personalForm.location}
                  placeholder={personalForm.location || 'City, State, Country'}
                  onChange={(e) => setPersonalForm((f) => ({ ...f, location: e.target.value }))}
                />
              </label>
              <div className="col-span-full flex gap-2 pt-2">
                <button
                  onClick={handleSavePersonal}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
                >
                  Save
                </button>
                <button
                  onClick={() => {
                    setShowEdit(false);
                    setPersonalForm({
                      fullName: [employee?.firstName, employee?.lastName].filter(Boolean).join(' ') || '',
                      email: me.email || '',
                      phone: employee?.phone || '',
                      designation: employee?.designation?.name || me.roles?.[0]?.name || '',
                      department: employee?.department?.name || '',
                      location: [employee?.address?.city, employee?.address?.state, employee?.address?.country]
                        .filter(Boolean)
                        .join(', '),
                    });
                  }}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <KeyValueList
              items={[
                { label: 'Full name', value: employee ? `${employee.firstName} ${employee.lastName}` : '—' },
                { label: 'Work email', value: me.email },
                { label: 'Phone', value: employee?.phone || '—' },
                { label: 'Designation', value: employee?.designation?.name || primaryRoleName || '—' },
                { label: 'Department', value: employee?.department?.name || '—' },
                { label: 'Location', value: employee?.address ? [employee.address.city, employee.address.state, employee.address.country].filter(Boolean).join(', ') : '—' },
              ]}
            />
          )}
        </InfoCard>

        <InfoCard title="Login & Security" actions={
          <button
            onClick={() => setShowPwd((v) => !v)}
            className="text-sm text-primary-600 hover:text-primary-700 font-medium"
          >
            {showPwd ? 'Close' : 'Change Password'}
          </button>
        }>
          {showPwd ? (
            <div className="space-y-3 max-w-md">
              <label className="text-sm text-gray-700 block">
                Current password
                <input
                  type="password"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, currentPassword: e.target.value }))}
                />
              </label>
              <label className="text-sm text-gray-700 block">
                New password
                <input
                  type="password"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, newPassword: e.target.value }))}
                />
              </label>
              <label className="text-sm text-gray-700 block">
                Confirm new password
                <input
                  type="password"
                  className="mt-1 w-full border border-gray-300 rounded-lg px-3 py-2 text-sm"
                  value={passwordForm.confirm}
                  onChange={(e) => setPasswordForm((f) => ({ ...f, confirm: e.target.value }))}
                />
              </label>
              <div className="flex gap-2">
                <button
                  onClick={handleChangePassword}
                  className="px-4 py-2 bg-primary-600 text-white rounded-lg hover:bg-primary-700 text-sm font-medium"
                >
                  Save
                </button>
                <button
                  onClick={() => setPasswordForm({ currentPassword: '', newPassword: '', confirm: '' })}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Reset
                </button>
              </div>
            </div>
          ) : (
            <KeyValueList
              items={[
                { label: 'Last login', value: '—' },
              ]}
            />
          )}
        </InfoCard>

        <InfoCard title="Notification Preferences">
          {loadingPrefs ? (
            <Spinner />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {[
                { key: 'approvalsInApp', label: 'Approvals (in-app)' },
                { key: 'approvalsEmail', label: 'Approvals (email)' },
                { key: 'payrollInApp', label: 'Payroll (in-app)' },
                { key: 'payrollEmail', label: 'Payroll (email)' },
                { key: 'ticketsInApp', label: 'Tickets (in-app)' },
                { key: 'ticketsEmail', label: 'Tickets (email)' },
              ].map((p) => (
                <label key={p.key} className="flex items-center gap-2 text-sm text-gray-700">
                  <input
                    type="checkbox"
                    checked={prefs?.[p.key] ?? true}
                    onChange={(e) => notifMutation.mutate({ [p.key]: e.target.checked })}
                  />
                  {p.label}
                </label>
              ))}
            </div>
          )}
        </InfoCard>

        <InfoCard title="Role & Permissions">
          <KeyValueList
            items={[
              { label: 'Primary role', value: me.roles?.[0]?.name || '—' },
              {
                label: 'Modules',
                value: (me.permissions || [])
                  .map((p: any) => p.module)
                  .filter((v: string, idx: number, arr: string[]) => arr.indexOf(v) === idx)
                  .join(', ') || '—',
              },
            ]}
          />
        </InfoCard>
      </div>
    </PageShell>
  );
}

