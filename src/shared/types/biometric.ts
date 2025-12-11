/**
 * Biometric device type
 */
export type BiometricDeviceType = 'ZKTECO' | 'ANVIZ' | 'GENERIC_HTTP' | 'OTHER';

/**
 * Biometric device status
 */
export type BiometricDeviceStatus = 'active' | 'inactive' | 'error';

/**
 * Biometric device interface
 */
export interface BiometricDevice {
  _id: string;
  name: string;
  type: BiometricDeviceType;
  host: string;
  port: number;
  isActive: boolean;
  syncIntervalMinutes: number;
  connectionConfig?: string | Record<string, any>;
  status?: BiometricDeviceStatus;
  lastTestedAt?: string;
  lastSyncAt?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Create biometric device request
 */
export interface CreateBiometricDeviceRequest {
  name: string;
  type: BiometricDeviceType;
  host: string;
  port: number;
  isActive?: boolean;
  syncIntervalMinutes?: number;
  connectionConfig?: string | Record<string, any>;
}

/**
 * Update biometric device request
 */
export interface UpdateBiometricDeviceRequest {
  name?: string;
  type?: BiometricDeviceType;
  host?: string;
  port?: number;
  isActive?: boolean;
  syncIntervalMinutes?: number;
  connectionConfig?: string | Record<string, any>;
}

