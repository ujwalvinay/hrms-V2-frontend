import { useMemo, useState } from 'react';
import clsx from 'clsx';

type Size = 'sm' | 'md' | 'lg';

const sizeMap: Record<Size, number> = {
  sm: 40,
  md: 56,
  lg: 96,
};

export type EmployeeAvatarProps = {
  name: string;
  profilePhotoUrl?: string | null;
  size?: Size;
  className?: string;
};

export function EmployeeAvatar({ name, profilePhotoUrl, size = 'sm', className }: EmployeeAvatarProps) {
  const [imgError, setImgError] = useState(false);
  const px = sizeMap[size] || sizeMap.sm;

  const initials = useMemo(() => {
    const parts = name?.trim()?.split(' ').filter(Boolean) || [];
    if (parts.length === 0) return 'NA';
    if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
    return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
  }, [name]);

  const normalizedUrl = useMemo(() => {
    if (!profilePhotoUrl || imgError) return undefined;
    if (profilePhotoUrl.startsWith('http')) return profilePhotoUrl;
    const base = import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000';
    const cleaned = profilePhotoUrl.startsWith('/') ? profilePhotoUrl : `/${profilePhotoUrl}`;
    return `${base}${cleaned}`;
  }, [profilePhotoUrl, imgError]);

  if (normalizedUrl) {
    return (
      <img
        src={normalizedUrl}
        alt={name}
        style={{ width: px, height: px }}
        className={clsx('rounded-full object-cover bg-gray-100', className)}
        onError={() => setImgError(true)}
      />
    );
  }

  return (
    <div
      style={{ width: px, height: px }}
      className={clsx(
        'rounded-full bg-primary-600 text-white font-semibold flex items-center justify-center',
        className
      )}
      aria-label={name}
    >
      {initials}
    </div>
  );
}

