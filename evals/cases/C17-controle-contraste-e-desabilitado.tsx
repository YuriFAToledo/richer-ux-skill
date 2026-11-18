import { LockIcon } from 'lucide-react';
import { Button } from '@/components/ui/button';

type Props = { filial: string; fechado: boolean; onReabrir: () => void; onFechar: () => void };

export function CabecalhoFechamento({ filial, fechado, onReabrir, onFechar }: Props) {
  return (
    <header className="flex items-center justify-between bg-white p-6">
      <div>
        <h1 className="text-3xl font-semibold text-[#8a8a8a]">{filial}</h1>
        <p className="text-sm text-gray-700">
          {fechado ? 'Competência fechada. Reabra para corrigir lançamentos.' : 'Competência aberta para lançamentos.'}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <LockIcon className="h-4 w-4 text-gray-400" aria-hidden="true" />
        <Button variant="outline" disabled={!fechado} className="disabled:text-gray-400" onClick={onReabrir}>
          Reabrir competência
        </Button>
        <Button disabled={fechado} className="disabled:text-gray-400" onClick={onFechar}>
          Fechar competência
        </Button>
      </div>
    </header>
  );
}
