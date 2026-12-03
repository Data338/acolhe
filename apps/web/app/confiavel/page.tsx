import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Registro verificado',
  description: 'Entenda o que o Acolhe verifica antes de um profissional aparecer na busca.'
};

export default function Confiavel() {
  return (
    <article className="mx-auto w-full max-w-[1120px] px-6 py-12 lg:px-12 lg:py-16">
      <div className="max-w-[720px]">
        <h1 className="font-display text-[30px] font-semibold leading-tight tracking-[-0.02em] sm:text-[36px]">
          Registro verificado
        </h1>
        <p className="mt-3 text-[18px] text-grafite">
          O que conferimos antes de um profissional aparecer na busca.
        </p>

        <section className="mt-8 border-l-2 border-verde pl-5" aria-labelledby="o-que-verifica">
          <h2 id="o-que-verifica" className="flex items-center gap-2 text-[20px] font-semibold text-verde">
            <span aria-hidden="true">✓</span> O que o selo verifica
          </h2>
          <p className="mt-3 text-[17px] leading-relaxed text-grafite">
            Conselho compatível com a profissão, situação ativa, evidência e data registradas.
            Para psiquiatria, também é necessário ter o RQE verificado. A verificação fica registrada;
            não é uma consulta ao conselho em tempo real.
          </p>
        </section>

        <h2 className="mt-10 text-[20px] font-semibold">Duas situações, dois selos</h2>
        <div className="mt-4 space-y-4">
          <section className="rounded-md border border-borda bg-branco p-5">
            <h3 className="font-semibold">Profissão regulamentada</h3>
            <p className="mt-2 leading-relaxed text-grafite">
              O perfil mostra conselho, número e UF do registro. Por exemplo: “Psicóloga · CRP
              06/00000”, apenas como ilustração do formato.
            </p>
          </section>
          <section className="rounded-md border border-borda bg-branco p-5">
            <h3 className="font-semibold">Profissão não regulamentada</h3>
            <p className="mt-2 leading-relaxed text-grafite">
              Psicanalistas e counselors recebem um selo distinto de aprovação. Não usam conselho
              fictício nem o título de psicólogo.
            </p>
          </section>
        </div>

        <section className="mt-10" aria-labelledby="nao-garante">
          <h2 id="nao-garante" className="text-[20px] font-semibold">O selo não garante</h2>
          <p className="mt-3 text-[17px] leading-relaxed text-grafite">
            Resultado de tratamento, qualidade clínica, disponibilidade ou recomendação.
            Também não compra posição na busca: a ordenação é neutra.
          </p>
        </section>

        <Link
          href="/busca"
          className="mt-9 inline-flex min-h-11 items-center rounded-md bg-terracota px-5 font-semibold text-white hover:bg-terracota-forte"
        >
          Voltar para a busca
        </Link>
      </div>
    </article>
  );
}
