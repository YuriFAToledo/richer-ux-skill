import { FormField } from '@/components/form-field';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function RegraCategoriaForm() {
  return (
    <form className="space-y-4">
      <FormField label="Categorias (códigos separados por vírgula)" htmlFor="categorias">
        <Input id="categorias" name="categorias" placeholder="11, 12" />
      </FormField>
      <FormField label="Ativo (0/1)" htmlFor="ativo">
        <Input id="ativo" name="ativo" type="number" min={0} max={1} />
      </FormField>
      <Button type="submit">Salvar regra</Button>
    </form>
  );
}
