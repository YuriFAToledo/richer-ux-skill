'use client';
import { useState } from 'react';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { salvarAdiantamento } from '@/lib/api/adiantamentos';

type Erros = { fornecedor?: string; valor?: string; vencimento?: string };

export function NovoAdiantamento() {
  const [erros, setErros] = useState<Erros>({});
  const [enviando, setEnviando] = useState(false);

  async function enviar(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const novos: Erros = {};
    if (!f.get('fornecedor')) novos.fornecedor = 'Informe o fornecedor.';
    if (!Number(f.get('valor'))) novos.valor = 'Informe um valor maior que zero.';
    if (!f.get('vencimento')) novos.vencimento = 'Informe a data de vencimento.';
    setErros(novos);
    if (Object.keys(novos).length) return;
    setEnviando(true);
    await salvarAdiantamento(Object.fromEntries(f));
    setEnviando(false);
  }

  const mensagens = Object.values(erros);

  return (
    <form onSubmit={enviar} noValidate className="space-y-4">
      {mensagens.length > 0 && (
        <Alert variant="destructive" role="alert" title="Corrija antes de salvar">
          <ul>{mensagens.map((m) => <li key={m}>{m}</li>)}</ul>
        </Alert>
      )}
      <div>
        <label htmlFor="fornecedor">Fornecedor</label>
        <input id="fornecedor" name="fornecedor" className="w-full rounded border p-2" />
      </div>
      <div>
        <label htmlFor="valor">Valor do adiantamento (R$)</label>
        <input id="valor" name="valor" inputMode="decimal" className="w-full rounded border p-2" />
      </div>
      <div>
        <label htmlFor="vencimento">Vencimento</label>
        <input id="vencimento" name="vencimento" type="date" className="w-full rounded border p-2" />
      </div>
      <Button type="submit" disabled={enviando}>{enviando ? 'Salvando...' : 'Salvar adiantamento'}</Button>
    </form>
  );
}
