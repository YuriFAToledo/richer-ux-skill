import { Card } from '@/components/ui/card';

type Props = { filial: string; competencia: string; totalNotas: number; semClassificacao: number };

export function ResumoCompetencia({ filial, competencia, totalNotas, semClassificacao }: Props) {
  return (
    <Card className="bg-white p-6">
      <h2 className="text-3xl font-semibold text-[#8a8a8a]">{filial}</h2>
      <p className="text-sm text-[#8a8a8a]">
        Competência {competencia}. {totalNotas.toLocaleString('pt-BR')} notas recebidas, das quais{' '}
        {semClassificacao.toLocaleString('pt-BR')} ainda sem classificação contábil.
      </p>
      <p className="mt-2 text-sm text-[#8a8a8a]">
        Notas sem classificação ficam fora do fechamento até alguém da Controladoria classificá-las.
      </p>
    </Card>
  );
}
