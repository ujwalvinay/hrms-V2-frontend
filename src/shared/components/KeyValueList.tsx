import { type ReactNode } from 'react';
import { clsx } from 'clsx';

interface KeyValueItem {
  label: string;
  value: ReactNode;
}

interface KeyValueListProps {
  items: KeyValueItem[];
  className?: string;
  labelClassName?: string;
  valueClassName?: string;
}

export function KeyValueList({ items, className = '', labelClassName = '', valueClassName = '' }: KeyValueListProps) {
  return (
    <dl className={clsx('space-y-3', className)}>
      {items.map((item, index) => (
        <div key={index} className="flex flex-col sm:flex-row sm:justify-between sm:items-start">
          <dt className={clsx('text-sm font-medium text-gray-500 mb-1 sm:mb-0', labelClassName)}>
            {item.label}:
          </dt>
          <dd className={clsx('text-sm text-gray-900 sm:text-right', valueClassName)}>
            {item.value}
          </dd>
        </div>
      ))}
    </dl>
  );
}

