import Link from 'next/link';

export function Rodape() {
  return (
    <footer className="mx-auto w-full max-w-[1120px] px-6 pb-7 lg:px-12">
      <div className="flex flex-col gap-2 border-t border-borda py-5 text-[15px] text-grafite sm:flex-row sm:items-center sm:justify-between">
        <p>
          <strong className="font-semibold text-tinta">Em crise?</strong>{' '}
          <span className="font-semibold text-terracota">CVV 188</span> — apoio emocional 24h, gratuito.{' '}
          <a href="tel:188" className="inline-flex min-h-11 items-center font-medium sm:min-h-0">Ligar agora →</a>
        </p>
        <Link href="/crise" className="flex min-h-11 shrink-0 items-center font-medium sm:min-h-0">
          SAMU 192 ›
        </Link>
      </div>
      <div className="flex flex-col gap-2 text-[13px] text-grafite-claro sm:flex-row sm:items-center sm:justify-between">
        <p>O Acolhe não substitui atendimento médico.</p>
        <p>
          Privacidade · Termos · <Link href="/confiavel" className="inline-flex min-h-11 items-center sm:min-h-0">Registro verificado</Link>
        </p>
      </div>
    </footer>
  );
}
