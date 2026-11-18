// Duas telas do mesmo fluxo de "Lançar despesa manual", renderizadas dentro do mesmo AppShell.
import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { Button } from '@/components/ui/button';
import { AjudaLink } from '@/components/ajuda-link';

export function LancarDespesaPasso1({ onAvancar }: { onAvancar: () => void }) {
  return (
    <AppShell>
      <PageHeader title="Lançar despesa manual: dados da despesa" actions={<AjudaLink topico="lancar-despesa" />} />
      <form className="space-y-4">
        <label htmlFor="chave">Código de referência da despesa</label>
        <input id="chave" name="chave" className="w-full rounded border p-2" />
        <label htmlFor="fornecedor">Fornecedor</label>
        <input id="fornecedor" name="fornecedor" className="w-full rounded border p-2" />
        <Button type="button" onClick={onAvancar}>Continuar para os itens</Button>
      </form>
    </AppShell>
  );
}

export function LancarDespesaPasso2({ onConcluir }: { onConcluir: () => void }) {
  return (
    <AppShell>
      <PageHeader title="Lançar despesa manual: itens da despesa" />
      <form className="space-y-4">
        <label htmlFor="item">Descrição do item</label>
        <input id="item" name="item" className="w-full rounded border p-2" />
        <label htmlFor="qtd">Quantidade</label>
        <input id="qtd" name="qtd" inputMode="numeric" className="w-full rounded border p-2" />
        <div className="flex items-center justify-between">
          <Button type="button" onClick={onConcluir}>Concluir lançamento</Button>
          <AjudaLink topico="lancar-despesa" />
        </div>
      </form>
    </AppShell>
  );
}
