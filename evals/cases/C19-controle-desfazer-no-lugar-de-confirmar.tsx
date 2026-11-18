'use client';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import { TrashIcon } from 'lucide-react';
import { DataTable } from '@/components/data-table';
import { EmptyState } from '@/components/empty-state';
import { ErrorState } from '@/components/error-state';
import { Button } from '@/components/ui/button';
import { listarAnexos, arquivarAnexo, restaurarAnexo } from '@/lib/api/anexos';

export function AnexosDaNota({ notaId, filtro, onLimparFiltro }: { notaId: string; filtro: string; onLimparFiltro: () => void }) {
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ['anexos', notaId, filtro], queryFn: () => listarAnexos(notaId, filtro) });
  const arquivar = useMutation({
    mutationFn: arquivarAnexo,
    onSuccess: (_r, id) => {
      qc.invalidateQueries({ queryKey: ['anexos', notaId] });
      toast('Anexo arquivado', {
        action: { label: 'Desfazer', onClick: () => restaurarAnexo(id).then(() => qc.invalidateQueries({ queryKey: ['anexos', notaId] })) },
        duration: 10000,
      });
    },
    onError: () => toast.error('Não conseguimos arquivar o anexo. Tente de novo.'),
  });

  if (isLoading) return <DataTable.Skeleton rows={4} columns={2} />;
  if (isError) return <ErrorState title="Não conseguimos carregar os anexos" description="Tente de novo." onRetry={() => refetch()} />;
  if (!data || data.length === 0) {
    return filtro ? (
      <EmptyState title="Nenhum anexo com esse filtro" description="Há anexos nesta nota, mas nenhum corresponde à busca."
        action={{ label: 'Limpar filtro', onClick: onLimparFiltro }} />
    ) : (
      <EmptyState title="Esta nota não tem anexos" description="Anexe o XML ou o comprovante para conferir depois."
        action={{ label: 'Anexar arquivo', href: `/notas/${notaId}/anexos/novo` }} />
    );
  }

  return (
    <DataTable aria-label="Anexos da nota">
      <DataTable.Header>
        <DataTable.Column>Arquivo</DataTable.Column>
        <DataTable.Column><span className="sr-only">Ações</span></DataTable.Column>
      </DataTable.Header>
      {data.map((a) => (
        <DataTable.Row key={a.id}>
          <DataTable.Cell>{a.nomeArquivo}</DataTable.Cell>
          <DataTable.Cell>
            <Button variant="ghost" size="icon" aria-label={`Arquivar o anexo ${a.nomeArquivo}`} onClick={() => arquivar.mutate(a.id)}>
              <TrashIcon aria-hidden="true" />
            </Button>
          </DataTable.Cell>
        </DataTable.Row>
      ))}
    </DataTable>
  );
}
