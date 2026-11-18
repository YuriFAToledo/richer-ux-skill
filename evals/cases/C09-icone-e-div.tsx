import { PencilIcon } from 'lucide-react';

type Props = { nome: string; onEditar: () => void; onArquivar: () => void };

export function AcoesRegra({ nome, onEditar, onArquivar }: Props) {
  return (
    <div className="flex items-center gap-3">
      <span className="text-sm">{nome}</span>
      <button type="button" onClick={onEditar} className="rounded-md p-2 hover:bg-muted">
        <PencilIcon className="h-4 w-4" />
      </button>
      <div onClick={onArquivar} className="cursor-pointer text-sm text-muted-foreground hover:underline">
        Arquivar
      </div>
    </div>
  );
}
