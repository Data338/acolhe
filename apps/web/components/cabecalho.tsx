import Link from 'next/link';

export function Cabecalho() {
  return (
    <header className="h-16 border-b border-borda/70">
      <div className="mx-auto flex h-full w-full max-w-[1120px] items-center justify-between px-6 lg:px-12">
        <Link href="/" className="flex min-h-11 items-center font-display text-[20px] font-semibold tracking-[-0.02em]">
          Acolhe
        </Link>
        <Link href="/entrar" className="flex min-h-11 items-center text-[16px] font-medium text-grafite">
          Entrar
        </Link>
      </div>
    </header>
  );
}
