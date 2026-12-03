import type { Metadata } from 'next';
import Link from 'next/link';
import { FormularioBusca } from '@/components/formulario-busca';
import { obterOpcoesBusca } from '@/lib/opcoes-busca';

export const metadata: Metadata = { title: 'Encontre quem pode te ajudar' };

const ATALHOS = [
  { rotulo: 'Psicólogo', href: '/busca?especialidade=Psicologia' },
  { rotulo: 'Psiquiatra', href: '/busca?especialidade=Psiquiatria' },
  { rotulo: 'CAPS', href: '/busca?tipo=CAPS' }
];

export default async function Home() {
  const opcoes = await obterOpcoesBusca();

  return (
    <div className="mx-auto w-full max-w-[1120px] px-6 pb-16 pt-12 sm:pt-16 lg:px-12 lg:pb-20 lg:pt-20">
      <section aria-labelledby="titulo-home" className="max-w-[820px]">
        <h1
          id="titulo-home"
          className="font-display text-[32px] font-semibold leading-[1.15] tracking-[-0.025em] text-tinta sm:text-[36px] lg:text-[40px]"
        >
          Encontre quem pode te ajudar.
        </h1>
        <p className="mt-3 text-[18px] leading-relaxed text-grafite">
          Profissionais de saúde mental com registro verificado.
        </p>
        <div className="mt-8">
          <FormularioBusca opcoes={opcoes} />
        </div>
      </section>

      <nav aria-label="Atalhos de busca" className="mt-7">
        <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[16px] font-medium text-grafite">
          {ATALHOS.map((atalho, indice) => (
            <li key={atalho.rotulo} className="flex items-center gap-5">
              {indice > 0 && <span aria-hidden="true" className="text-borda">|</span>}
              <Link href={atalho.href} className="group flex min-h-11 items-center gap-2">
                {atalho.rotulo}
                <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">›</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </div>
  );
}
