'use client';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { fornecedorSchema, type FornecedorInput } from './schemas/fornecedor';

export function NovoFornecedorForm({ onSalvar }: { onSalvar: (f: FornecedorInput) => Promise<void> }) {
  const { register, handleSubmit, formState: { errors } } = useForm<FornecedorInput>({
    resolver: zodResolver(fornecedorSchema),
  });

  return (
    <form onSubmit={handleSubmit(onSalvar)} className="space-y-4">
      <input {...register('taxId')} placeholder="Identificador fiscal do fornecedor" className="input" />
      <input {...register('razaoSocial')} placeholder="Razão social" className="input" />
      <input {...register('email')} type="email" placeholder="E-mail para contato" className="input" />
      {Object.keys(errors).length > 0 && <p className="text-sm text-red-700">Formulário inválido.</p>}
      <button type="submit" className="btn-primary">Salvar fornecedor</button>
    </form>
  );
}
