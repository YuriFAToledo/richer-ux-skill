'use client';
import { useQuery } from '@tanstack/react-query';
import { DataTable } from '@/components/data-table';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { listarRegras } from '@/lib/api/regras';

export default function RegrasEtiquetaPage() {
  const { data } = useQuery({ queryKey: ['regras-etiqueta'], queryFn: listarRegras });
  const regras = data ?? [];

  return (
    <>
      <PageHeader title="Regras de etiqueta" actions={<Button asChild><a href="/regras/nova">Criar regra</a></Button>} />
      <DataTable aria-label="Regras de etiqueta cadastradas">
        <DataTable.Header>
          <DataTable.Column>Código</DataTable.Column>
          <DataTable.Column>Descrição</DataTable.Column>
          <DataTable.Column>Pasta de destino</DataTable.Column>
        </DataTable.Header>
        {regras.map((r) => (
          <DataTable.Row key={r.id}>
            <DataTable.Cell>{r.codigo}</DataTable.Cell>
            <DataTable.Cell>{r.descricao}</DataTable.Cell>
            <DataTable.Cell>{r.contaNome}</DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable>
    </>
  );
}
