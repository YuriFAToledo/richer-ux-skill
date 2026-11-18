import type { ReactNode } from 'react';

// Table header cell. `help` explains how the column is computed.
export function ColumnHeader({ children, help, align = 'left' }: { children: ReactNode; help?: string; align?: 'left' | 'right' }) {
  return (
    <th scope="col" title={help} className={`px-3 py-2 text-sm font-medium text-gray-700 text-${align}`}>
      {children}
      {help ? <span aria-hidden="true" className="ml-1 text-gray-500">ⓘ</span> : null}
    </th>
  );
}
