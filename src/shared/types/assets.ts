/**
 * Asset status enum
 */
export type AssetStatus = 'available' | 'assigned' | 'maintenance' | 'lost' | 'retired';

/**
 * Asset category interface
 */
export interface AssetCategory {
  _id: string;
  name: string;
  code: string;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Asset interface
 */
export interface Asset {
  _id: string;
  name: string;
  assetTag: string;
  categoryId: string | AssetCategory;
  purchaseDate?: string;
  vendor?: string;
  cost?: number;
  warrantyExpiry?: string;
  status: AssetStatus;
  location?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Asset assignment interface
 */
export interface AssetAssignment {
  _id: string;
  assetId: string | Asset;
  employeeId: string | {
    _id: string;
    firstName: string;
    lastName: string;
    employeeCode: string;
  };
  assignedOn: string;
  returnedOn?: string;
  conditionOnAssign?: string;
  conditionOnReturn?: string;
  remarks?: string;
  assignedBy: string | {
    _id: string;
    email: string;
  };
  receivedBy?: string | {
    _id: string;
    email: string;
  };
  createdAt: string;
  updatedAt: string;
}

/**
 * Asset request interface
 */
export interface AssetRequest {
  _id: string;
  employeeId: string;
  assetType?: string;
  assetId?: string;
  requestType: 'request' | 'return' | 'repair' | 'report-lost';
  reason?: string;
  status: 'pending' | 'approved' | 'rejected';
  requestedDate: string;
  reviewedBy?: string;
  reviewedDate?: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * Paginated response
 */
export interface PaginatedResponse<T> {
  data: T[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    pages?: number;
  };
}

