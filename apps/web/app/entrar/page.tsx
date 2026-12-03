import type { Metadata } from 'next';
import { FormularioEntrar } from '@/components/formulario-entrar';

export const metadata: Metadata = { title: 'Entrar' };

export default async function Entrar({ searchParams }: {
  searchParams: Promise<{ retorno?: string | string[] }>;
}) {
  const parametros = await searchParams;
  const retorno = Array.isArray(parametros.retorno) ? parametros.retorno[0] : parametros.retorno;
  return (
    <div className="mx-auto w-full max-w-[1120px] px-6 py-12 lg:px-12 lg:py-16">
      <div className="max-w-[440px]">
        <h1 className="font-display text-[32px] font-semibold tracking-[-0.02em] sm:text-[36px]">Entrar</h1>
        <p className="mt-3 text-[17px] text-grafite">Acesse sua conta com e-mail e senha.</p>
        <FormularioEntrar retorno={retorno} />
      </div>
    </div>
  );
}
