'use client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';

export type Filters = { status: string; branch: string; reference: string };

type Props = {
  filters: Filters;
  onChange: (next: Filters) => void;
  onSearch: () => void;
  searchDisabled: boolean;
};

export function FilterBar({ filters, onChange, onSearch, searchDisabled }: Props) {
  return (
    <div className="flex flex-wrap items-end gap-3" role="search">
      <label className="flex flex-col text-sm">
        Status
        <Select
          value={filters.status}
          onValueChange={(status) => onChange({ ...filters, status })}
          options={[
            { value: 'open', label: 'Open' },
            { value: 'settled', label: 'Settled' },
            { value: 'all', label: 'All' },
          ]}
        />
      </label>
      <label className="flex flex-col text-sm">
        Branch
        <Select
          value={filters.branch}
          onValueChange={(branch) => onChange({ ...filters, branch })}
          options={[
            { value: 'all', label: 'All branches' },
            { value: 'north', label: 'North' },
            { value: 'south', label: 'South' },
          ]}
        />
      </label>
      <label className="flex flex-col text-sm">
        Reference
        <Input
          value={filters.reference}
          onChange={(e) => onChange({ ...filters, reference: e.target.value })}
          onKeyDown={(e) => {
            if (e.key === 'Enter') onSearch();
          }}
          placeholder="Document or customer"
        />
      </label>
      <Button onClick={onSearch} disabled={searchDisabled}>
        Search
      </Button>
      <span className="text-xs text-gray-600">Usually takes about 5 seconds.</span>
    </div>
  );
}
