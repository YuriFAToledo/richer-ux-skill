'use client';
import { useQuery } from '@tanstack/react-query';
import { PageHeader } from '@/components/page-header';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { listarRegrasEtiqueta } from '@/lib/api/regras-etiqueta';

export default function RegrasEtiquetaPage() {
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['regras-etiqueta'], queryFn: listarRegrasEtiqueta });

  if (isLoading) return <DataTable.Skeleton rows={6} columns={3} />;
  if (isError) {
    return (
      <ErrorState
        title="Não conseguimos carregar as regras de etiqueta"
        description="Verifique a conexão e tente de novo."
        onRetry={() => refetch()}
      />
    );
  }
  if (!data || data.length === 0) {
    return (
      <>
        <PageHeader title="Regras de etiqueta" />
        <EmptyState title="Nada por aqui" description="Nenhum resultado." />
      </>
    );
  }

  return (
    <>
      <PageHeader title="Regras de etiqueta" />
      <DataTable aria-label="Regras de etiqueta cadastradas">
        <DataTable.Header>
          <DataTable.Column>Código</DataTable.Column>
          <DataTable.Column>Pasta de destino</DataTable.Column>
          <DataTable.Column>Vigente desde</DataTable.Column>
        </DataTable.Header>
        {data.map((r) => (
          <DataTable.Row key={r.id}>
            <DataTable.Cell>{r.codigoNome}</DataTable.Cell>
            <DataTable.Cell>{r.contaNome}</DataTable.Cell>
            <DataTable.Cell>{new Date(r.vigenteDesde).toLocaleDateString('pt-BR')}</DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable>
    </>
  );
}
