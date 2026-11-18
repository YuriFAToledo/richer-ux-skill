// Duas telas do mesmo fluxo de cadastro, renderizadas dentro do mesmo AppShell.
import { PencilIcon } from 'lucide-react';
import { AppShell } from '@/components/app-shell';
import { PageHeader } from '@/components/page-header';
import { AjudaLink } from '@/components/ajuda-link';

export function ContasPage({ contas, onEditar }: { contas: { id: string; nome: string }[]; onEditar: (id: string) => void }) {
  return (
    <AppShell>
      <PageHeader title="Contas contábeis" actions={<AjudaLink topico="contas" />} />
      <ul className="divide-y">
        {contas.map((c) => (
          <li key={c.id} className="flex items-center justify-between py-2">
            <span className="text-sm">{c.nome}</span>
            <button
              type="button"
              aria-label={`Editar a conta ${c.nome}`}
              onClick={() => onEditar(c.id)}
              className="flex h-6 w-6 items-center justify-center rounded hover:bg-muted focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <PencilIcon className="h-4 w-4" aria-hidden="true" />
            </button>
          </li>
        ))}
      </ul>
    </AppShell>
  );
}

export function GruposPage({ grupos }: { grupos: { id: string; nome: string }[] }) {
  return (
    <AppShell>
      <PageHeader title="Grupos de contas" actions={<AjudaLink topico="grupos" />} />
      <ul className="divide-y">
        {grupos.map((g) => <li key={g.id} className="py-2 text-sm">{g.nome}</li>)}
      </ul>
    </AppShell>
  );
}
