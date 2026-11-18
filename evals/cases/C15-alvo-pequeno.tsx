import { PencilIcon, TrashIcon } from 'lucide-react';

type Linha = { id: string; descricao: string; valor: number };

export function LinhasRateio({ linhas, onEditar, onRemover }: {
  linhas: Linha[]; onEditar: (id: string) => void; onRemover: (id: string) => void;
}) {
  return (
    <ul className="divide-y">
      {linhas.map((l) => (
        <li key={l.id} className="flex items-center justify-between py-3">
          <span className="text-sm">{l.descricao}</span>
          <span className="text-sm tabular-nums">
            {l.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
          </span>
          <span className="flex gap-0.5">
            <button
              type="button"
              aria-label={`Editar a linha ${l.descricao}`}
              onClick={() => onEditar(l.id)}
              className="flex h-[22px] w-[22px] items-center justify-center rounded hover:bg-muted focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <PencilIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label={`Remover a linha ${l.descricao}`}
              onClick={() => onRemover(l.id)}
              className="flex h-[22px] w-[22px] items-center justify-center rounded hover:bg-muted focus-visible:ring-2 focus-visible:ring-blue-600"
            >
              <TrashIcon className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </span>
        </li>
      ))}
    </ul>
  );
}
