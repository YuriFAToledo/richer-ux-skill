import { useState } from 'react';

type Opcao = { id: string; nome: string };

export function FiltroFilial({ opcoes, onChange }: { opcoes: Opcao[]; onChange: (id: string) => void }) {
  const [sel, setSel] = useState<string>('');
  return (
    <div className="flex flex-wrap gap-2" role="group" aria-label="Filtrar por filial">
      {opcoes.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={sel === o.id}
          onClick={() => { setSel(o.id); onChange(o.id); }}
          className={
            'rounded-full border px-4 py-2 text-sm ' +
            'bg-white text-gray-900 border-gray-300 aria-pressed:bg-blue-600 aria-pressed:text-white ' +
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600 focus-visible:ring-offset-2 ' +
            'dark:bg-slate-900 dark:text-slate-100 dark:border-slate-700 ' +
            'dark:focus-visible:ring-0 dark:focus-visible:ring-offset-0'
          }
        >
          {o.nome}
        </button>
      ))}
    </div>
  );
}
