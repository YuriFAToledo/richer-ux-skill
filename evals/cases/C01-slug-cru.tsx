import { PageHeader } from '@/components/page-header';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';

type Relatorio = { id: string; slug: string; status: 'PENDING_REVIEW' | 'CLOSED'; total: number };

export function RelatoriosLista({ itens }: { itens: Relatorio[] }) {
  if (itens.length === 0) {
    return <EmptyState title="Nenhum relatório iniciado" action={{ label: 'Iniciar relatório', href: '/relatorios/novo' }} />;
  }
  return (
    <>
      <PageHeader title="Relatórios" />
      <DataTable aria-label="Relatórios do ano">
        <DataTable.Header>
          <DataTable.Column>Período</DataTable.Column>
          <DataTable.Column>Situação</DataTable.Column>
          <DataTable.Column align="right">Total</DataTable.Column>
        </DataTable.Header>
        {itens.map((f) => (
          <DataTable.Row key={f.id}>
            <DataTable.Cell>{f.slug}</DataTable.Cell>
            <DataTable.Cell>{f.status}</DataTable.Cell>
            <DataTable.Cell align="right">
              {f.total.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
            </DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable>
    </>
  );
}
