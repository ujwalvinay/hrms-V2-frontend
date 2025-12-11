import { PageShell } from '../../../shared/components/PageShell';

export default function AssetRequestsPage() {
  return (
    <PageShell title="Asset Requests">
      <div className="p-6 w-full max-w-full">
        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">Employee Asset Requests</h1>
          <p className="text-sm text-gray-600">Approve or reject new requests and returns</p>
        </div>

        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-12 text-center">
          <p className="text-gray-600">Asset requests functionality will be available soon.</p>
          <p className="text-sm text-gray-500 mt-2">This feature allows employees to request assets and managers to approve/reject requests.</p>
        </div>
      </div>
    </PageShell>
  );
}

