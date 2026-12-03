import type { Metadata } from 'next';
import Link from 'next/link';

export const metadata: Metadata = {
  title: 'Precisa de ajuda agora?',
  description: 'CVV 188, SAMU 192 e diretório de CAPS.'
};

export default function Crise() {
  return (
    <div className="mx-auto w-full max-w-[900px] px-6 py-12 lg:py-16">
      <p className="text-[15px] font-semibold uppercase tracking-[0.08em] text-vermelho">Ajuda agora</p>
      <h1 className="mt-3 max-w-[680px] font-display text-[32px] font-semibold leading-tight tracking-[-0.02em] sm:text-[40px]">
        Você não precisa passar por isso sozinho.
      </h1>
      <p className="mt-4 max-w-[680px] text-[18px] leading-relaxed text-grafite">
        O Acolhe não é um serviço de emergência e não garante resposta imediata.
        Se você estiver em risco, ligue para um destes canais gratuitos.
      </p>

      <div className="mt-9 grid gap-4 sm:grid-cols-2">
        <section className="rounded-md border-2 border-vermelho bg-branco p-6">
          <h2 className="text-[20px] font-semibold">CVV · apoio emocional</h2>
          <p className="mt-2 text-grafite">Conversa sigilosa, 24 horas por dia.</p>
          <a
            href="tel:188"
            className="mt-5 flex min-h-[52px] items-center justify-between rounded-md bg-vermelho px-5 text-[20px] font-semibold text-white hover:brightness-90"
            aria-label="Ligar para o CVV no número 188"
          >
            <span>Ligar 188</span><span aria-hidden="true">→</span>
          </a>
          <a href="https://www.cvv.org.br" className="mt-2 inline-flex min-h-11 items-center text-[15px] font-medium text-grafite">
            Acessar o site do CVV
          </a>
        </section>

        <section className="rounded-md border border-borda bg-branco p-6">
          <h2 className="text-[20px] font-semibold">SAMU · emergência médica</h2>
          <p className="mt-2 text-grafite">Em risco de vida ou emergência de saúde.</p>
          <a
            href="tel:192"
            className="mt-5 flex min-h-[52px] items-center justify-between rounded-md border-2 border-vermelho px-5 text-[20px] font-semibold text-vermelho hover:bg-areia"
            aria-label="Ligar para o SAMU no número 192"
          >
            <span>Ligar 192</span><span aria-hidden="true">→</span>
          </a>
        </section>
      </div>

      <section className="mt-8 border-t border-borda pt-6">
        <h2 className="text-[20px] font-semibold">CAPS · atenção psicossocial do SUS</h2>
        <p className="mt-2 max-w-[680px] leading-relaxed text-grafite">
          Procure a unidade de referência do seu município. Muitas funcionam 24 horas e aceitam
          demanda espontânea; o diretório não reserva vaga nem garante atendimento imediato.
        </p>
        <Link href="/busca?aba=sus&tipo=CAPS" className="mt-3 inline-flex min-h-11 items-center gap-2 font-semibold text-terracota">
          Encontrar CAPS <span aria-hidden="true">→</span>
        </Link>
      </section>
    </div>
  );
}
