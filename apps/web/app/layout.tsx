import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import Link from 'next/link';
import './globals.css';

export const metadata: Metadata = {
  title: 'Acolhe',
  description: 'Conexao e acompanhamento em saude mental'
};

const NAV = [
  { href: '/busca', rotulo: 'Buscar profissionais' },
  { href: '/clinicas', rotulo: 'Para clinicas' },
  { href: '/entrar', rotulo: 'Entrar' }
];

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen flex-col">
        <a
          href="#conteudo"
          className="sr-only focus:not-sr-only focus:absolute focus:z-50 focus:bg-card focus:p-3"
        >
          Ir para o conteudo
        </a>
        <header className="sticky top-0 z-40 border-b bg-card">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3">
            <Link href="/" className="text-xl font-semibold text-primary-hover">
              Acolhe
            </Link>
            <nav aria-label="Principal" className="flex flex-wrap items-center gap-4 text-sm">
              {NAV.map((item) => (
                <Link key={item.href} href={item.href} className="min-h-11 content-center hover:text-primary">
                  {item.rotulo}
                </Link>
              ))}
            </nav>
            <Link
              href="/crise"
              className="ml-auto inline-flex min-h-11 items-center rounded-xl border border-danger px-4 py-2 text-sm font-medium text-danger hover:bg-warning-bg"
            >
              Precisa de ajuda agora?
            </Link>
          </div>
        </header>

        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
          {children}
        </main>

        <footer className="border-t bg-card">
          <div className="mx-auto max-w-6xl space-y-2 px-4 py-6 text-sm text-muted-foreground">
            <p>
              O Acolhe conecta voce a profissionais de saude mental. Nao somos servico de emergencia e
              nao substituimos atendimento medico.
            </p>
            <p>
              Em crise: <a className="font-medium text-danger" href="tel:188">CVV 188</a> ·{' '}
              <a className="font-medium text-danger" href="tel:192">SAMU 192</a> ·{' '}
              <Link className="font-medium text-primary" href="/crise">
                ver orientacoes
              </Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
