import { KPIGrid, KPICard } from '@/components/kpi';
import { PieChart } from '@/components/charts/pie-chart';
import { DataTable } from '@/components/data-table';

type Painel = {
  totalNotas: number;
  valorTotal: number;
  notasComErro: number;
  tempoMedioHoras: number;
  porCategoria: { nome: string; valor: number }[]; // 9 categorias de despesa
  filiais: { id: string; nome: string; ok: boolean }[];
};

export function PainelDespesas({ p }: { p: Painel }) {
  return (
    <div className="space-y-8">
      <KPIGrid>
        <KPICard title="Notas no mês" value={p.totalNotas.toLocaleString('pt-BR')} />
        <KPICard title="Valor total" value={p.valorTotal.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })} />
        <KPICard title="Notas com erro" value={p.notasComErro.toLocaleString('pt-BR')} />
        <KPICard title="Tempo médio de lançamento" value={`${p.tempoMedioHoras} h`} />
      </KPIGrid>

      <PieChart title="Despesa por categoria" data={p.porCategoria} />

      <DataTable aria-label="Situação das filiais">
        <DataTable.Header>
          <DataTable.Column>Filial</DataTable.Column>
          <DataTable.Column>Situação</DataTable.Column>
        </DataTable.Header>
        {p.filiais.map((f) => (
          <DataTable.Row key={f.id}>
            <DataTable.Cell>{f.nome}</DataTable.Cell>
            <DataTable.Cell>
              <span className={f.ok ? 'inline-block h-2 w-2 rounded-full bg-green-500' : 'inline-block h-2 w-2 rounded-full bg-red-500'} />
            </DataTable.Cell>
          </DataTable.Row>
        ))}
      </DataTable>
    </div>
  );
}
