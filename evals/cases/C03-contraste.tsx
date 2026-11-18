type Nota = { numero: string; emitente: string; emitidaEm: string; valor: number };

export function ResumoNota({ nota }: { nota: Nota }) {
  return (
    <section className="rounded-lg border bg-white p-6">
      <h2 className="text-lg font-semibold text-gray-900">Nota fiscal {nota.numero}</h2>
      <p className="text-sm text-gray-300">Emitente: {nota.emitente}</p>
      <p className="text-sm" style={{ color: '#b0b0b0' }}>
        Emitida em {nota.emitidaEm}
      </p>
      <p className="mt-4 text-2xl font-semibold text-gray-900">
        {nota.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
      </p>
    </section>
  );
}
