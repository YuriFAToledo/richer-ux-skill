'use client';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';

type Regra = { id: string; nome: string };

export function LinhaRegra({ regra }: { regra: Regra }) {
  const router = useRouter();

  async function excluir() {
    try {
      await api.delete(`/regras/${regra.id}`);
      toast.success('Regra excluída');
      router.refresh();
    } catch (e) {
      console.error(e);
      toast.error('Erro');
    }
  }

  return (
    <div className="flex items-center justify-between py-2">
      <span>{regra.nome}</span>
      <Button variant="ghost" onClick={excluir}>Excluir</Button>
    </div>
  );
}
