import { InfoCard } from './InfoCard';
import type { LeaveBalance } from '../types/leave';

interface Props {
  balance: LeaveBalance;
}

export function LeaveBalanceCard({ balance }: Props) {
  const leaveType =
    balance.leaveTypeId && typeof balance.leaveTypeId === 'object'
      ? balance.leaveTypeId
      : { name: 'Leave', code: 'LV' };
  const name = leaveType.name || leaveType.code || 'Leave';
  const entitled = (balance as any).entitled ?? (balance.accrued || 0) + (balance.openingBalance || 0) + (balance.carriedForward || 0);

  return (
    <InfoCard title={name} className="p-4">
      <div className="text-lg font-semibold text-gray-900">
        {balance.currentBalance ?? 0} of {entitled ?? '—'} days remaining
      </div>
      <p className="text-xs text-gray-500 mt-1">
        Used: {balance.used ?? 0} | Carried fwd: {balance.carriedForward ?? 0}
      </p>
    </InfoCard>
  );
}

