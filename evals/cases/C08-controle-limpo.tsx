'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { PageHeader } from '@/components/page-header';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { DestructiveConfirmDialog } from '@/components/modal';
import { Button } from '@/components/ui/button';
import { listarContas, excluirConta } from '@/lib/api/contas';

export default function ContasPage() {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['contas'], queryFn: listarContas });
  const excluir = useMutation({
    mutationFn: excluirConta,
    onSuccess: (_r, id) => {
      qc.invalidateQueries({ queryKey: ['contas'] });
      toast.success(`Conta ${data?.find((c) => c.id === id)?.nome ?? ''} excluída`);
    },
    onError: () => toast.error('Não conseguimos excluir a conta. Tente de novo; se persistir, fale com o suporte.'),
  });

  if (isLoading) return <DataTable.Skeleton rows={8} columns={3} />;
  if (isError) {
    return (
      <ErrorState
        title="Não conseguimos carregar as contas"
        description="Verifique a conexão e tente de novo."
        onRetry={() => refetch()}
      />
    );
  }
  if (!data || data.length === 0) {
    return (
      <EmptyState
        title="Nenhuma conta contábil cadastrada"
        description="Cadastre a primeira conta para começar a classificar as notas."
        action={{ label: 'Cadastrar conta', href: '/contas/nova' }}
      />
    );
  }

  return (
    <>
      <PageHeader title="Contas contábeis" actions={<Button asChild><a href="/contas/nova">Cadastrar conta</a></Button>} />
      <DataTable aria-label="Contas contábeis cadastradas">
        <DataTable.Header>
          <DataTable.Column>Conta</DataTable.Column>
          <DataTable.Column>Grupo</DataTable.Column>
          <DataTable.Column><span className="sr-only">Ações</span></DataTable.Column>
        </DataTable.Header>
        {data.map((c) => (
          <DataTable.Row key={c.id}>
            <DataTable.Cell>{c.nome}</DataTable.Cell>
            <DataTable.Cell>{c.grupoNome}</DataTable.Cell>
            <DataTable.Cell>
              <DestructiveConfirmDialog
                title={`Excluir a conta ${c.nome}?`}
                description="As regras que usam esta conta deixam de classificar notas novas."
                confirmLabel="Excluir conta"
                onConfirm={() => excluir.mutateAsync(c.id)}
                trigger={<Button variant="ghost" aria-label={`Excluir a conta ${c.nome}`}>Excluir</Button>}
              />
            </DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable>
    </>
  );
}
