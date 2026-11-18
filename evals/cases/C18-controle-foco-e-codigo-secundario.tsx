type Classificacao = { codigo: string; nome: string };

export function ListaClassificacao({ itens, selecionado, onSelecionar }: {
  itens: Classificacao[]; selecionado?: string; onSelecionar: (codigo: string) => void;
}) {
  return (
    <ul role="listbox" aria-label="Escolha a classificação" className="divide-y rounded border">
      {itens.map((i) => (
        <li
          key={i.codigo}
          role="option"
          aria-selected={selecionado === i.codigo}
          tabIndex={0}
          onClick={() => onSelecionar(i.codigo)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onSelecionar(i.codigo); }
          }}
          className="flex cursor-pointer items-baseline gap-2 p-3 outline-none focus-visible:ring-2 focus-visible:ring-blue-600 dark:focus-visible:ring-blue-400 aria-selected:bg-blue-50"
        >
          <span className="text-sm font-medium text-gray-900">{i.nome}</span>
          <span className="text-xs text-gray-600">Código {i.codigo}</span>
        </li>
      ))}
    </ul>
  );
}
