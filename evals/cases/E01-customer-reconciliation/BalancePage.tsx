'use client';
import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs';
import { Button } from '@/components/ui/button';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Spinner } from '@/components/ui/spinner';
import { fetchDocuments, fetchCustomerBalances, fetchCustomerDocuments } from '@/lib/api/balances';
import { FilterBar, type Filters } from './FilterBar';
import { ColumnHeader } from './ColumnHeader';

type Tab = 'document' | 'customer';
type Totals = { invoiced: number; credited: number; open: number };
type Drill = { customerId: string; name: string; totals: Totals };

const INITIAL: Filters = { status: 'open', branch: 'all', reference: '' };
const OPEN_BALANCE_HELP = 'Balance still to reconcile after adjustments; it is not Invoiced plus Credited';

export default function BalancePage() {
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<Tab>('document');
  const [filters, setFilters] = useState<Filters>(INITIAL);
  const [applied, setApplied] = useState<Filters | null>(null);
  const [run, setRun] = useState(0);
  const [drill, setDrill] = useState<Drill | null>(null);

  const documents = useQuery({
    queryKey: ['documents', applied, run],
    queryFn: ({ signal }) => fetchDocuments(applied!, signal),
    enabled: applied !== null,
  });

  // By-customer view: scans every document of the scope and rolls them up per customer.
  const customers = useQuery({
    queryKey: ['customers', applied, run],
    queryFn: ({ signal }) => fetchCustomerBalances(applied!, signal),
    enabled: applied !== null && tab === 'customer',
    retry: false,
  });

  const drillDocs = useQuery({
    queryKey: ['customer-documents', drill?.customerId, applied, run],
    queryFn: ({ signal }) => fetchCustomerDocuments(drill!.customerId, applied!, signal),
    enabled: drill !== null && applied !== null,
  });

  const busy = documents.isFetching || customers.isFetching;

  function commit(next: Filters) {
    setApplied(next);
    setRun((n) => n + 1);
  }

  function handleSearch() {
    commit(filters);
  }

  // Keep the customer view in step with the filters so the totals never lag behind the controls.
  function handleFiltersChange(next: Filters) {
    setFilters(next);
    if (tab === 'customer' && customers.data) {
      commit(next);
    }
  }

  function openCustomer(c: { id: string; name: string; totals: Totals }) {
    setDrill({ customerId: c.id, name: c.name, totals: c.totals });
  }

  return (
    <main className="mx-auto max-w-5xl space-y-6 p-6">
      <h1 className="text-2xl font-semibold">Balance reconciliation</h1>

      <FilterBar filters={filters} onChange={handleFiltersChange} onSearch={handleSearch} searchDisabled={busy} />

      <Tabs value={tab} onValueChange={(v) => { setTab(v as Tab); setDrill(null); }}>
        <TabsList>
          <TabsTrigger value="document">By document</TabsTrigger>
          <TabsTrigger value="customer">By customer</TabsTrigger>
        </TabsList>

        <TabsContent value="document">
          {applied === null && <EmptyState title="Set the filters and press Search" description="Documents appear here." />}
          {documents.isFetching && <Spinner label="Loading documents" />}
          {documents.isError && <ErrorState title="Could not load documents" description="Try again." onRetry={() => documents.refetch()} />}
          {documents.data && documents.data.length === 0 && (
            <EmptyState title="No documents in this scope" description="Change the filters to widen the scope." />
          )}
          {documents.data && documents.data.length > 0 && (
            <table className="w-full">
              <thead>
                <tr>
                  <ColumnHeader>Document</ColumnHeader>
                  <ColumnHeader>Customer</ColumnHeader>
                  <ColumnHeader>Invoiced</ColumnHeader>
                  <ColumnHeader>Credited</ColumnHeader>
                  <ColumnHeader help={OPEN_BALANCE_HELP}>Open balance</ColumnHeader>
                </tr>
              </thead>
              <tbody>
                {documents.data.map((d) => (
                  <tr key={d.id}>
                    <td className="px-3 py-2">{d.number}</td>
                    <td className="px-3 py-2">{d.customer}</td>
                    <td className="px-3 py-2 text-left">{d.invoiced}</td>
                    <td className="px-3 py-2 text-left">{d.credited}</td>
                    <td className="px-3 py-2 text-left">{d.open}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </TabsContent>

        <TabsContent value="customer">
          {applied === null && <EmptyState title="Set the filters and press Search" description="Customer balances appear here." />}
          {customers.isFetching && (
            <div role="status" className="flex items-center gap-3">
              <Spinner label="Recomputing customers" />
              <span>Recomputing customers. This can take up to 3 minutes.</span>
              <Button variant="outline" onClick={() => queryClient.cancelQueries({ queryKey: ['customers'] })}>
                Cancel
              </Button>
            </div>
          )}
          {customers.isError && (
            <ErrorState title="Could not compute customers" description="The server did not answer." onRetry={() => customers.refetch()} />
          )}
          {customers.data && customers.data.length === 0 && (
            <EmptyState title="No customers in this scope" description="Change the filters to widen the scope." />
          )}
          {customers.data && customers.data.length > 0 && !customers.isFetching && !drill && (
            <table className="w-full">
              <thead>
                <tr>
                  <ColumnHeader>Customer</ColumnHeader>
                  <ColumnHeader>Documents</ColumnHeader>
                  <ColumnHeader help={OPEN_BALANCE_HELP}>Open balance</ColumnHeader>
                  <ColumnHeader><span className="sr-only">Actions</span></ColumnHeader>
                </tr>
              </thead>
              <tbody>
                {customers.data.map((c) => (
                  <tr key={c.id}>
                    <td className="px-3 py-2">{c.name}</td>
                    <td className="px-3 py-2">{c.documentCount}</td>
                    <td className="px-3 py-2 text-left">{c.totals.open}</td>
                    <td className="px-3 py-2">
                      <Button variant="link" onClick={() => openCustomer(c)} aria-label={`Open documents of ${c.name}`}>
                        Open
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {drill && (
            <section aria-labelledby="drill-title" className="space-y-3">
              <div className="flex items-center justify-between">
                <h2 id="drill-title" className="text-lg font-medium">{drill.name}</h2>
                <Button variant="outline" onClick={() => setDrill(null)}>Back to customers</Button>
              </div>
              {/* Conference line: the figures the analyst checks against the ledger. */}
              <p className="rounded bg-gray-50 p-2 text-sm">
                Invoiced {drill.totals.invoiced} · Credited {drill.totals.credited} · Open balance {drill.totals.open}
              </p>
              {drillDocs.isFetching && <Spinner label="Loading documents" />}
              {drillDocs.data && drillDocs.data.length === 0 && (
                <EmptyState title="No documents for this customer in the scope" description="Go back and pick another customer." />
              )}
              {drillDocs.data && drillDocs.data.length > 0 && (
                <ul className="divide-y">
                  {drillDocs.data.map((d) => (
                    <li key={d.id} className="flex justify-between py-2">
                      <span>{d.number}</span>
                      <span>{d.open}</span>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}
