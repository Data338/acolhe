import type { Metadata } from 'next';
import '@fontsource-variable/inter';
import '@fontsource-variable/fraunces';
import './globals.css';
import { Cabecalho } from '@/components/cabecalho';
import { Rodape } from '@/components/rodape';

export const metadata: Metadata = {
  title: { default: 'Acolhe', template: '%s · Acolhe' },
  description: 'Encontre profissionais de saúde mental com registro verificado.'
};

export default function LayoutRaiz({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="pt-BR">
      <body className="flex min-h-screen flex-col antialiased">
        <Cabecalho />
        <main className="flex-1">{children}</main>
        <Rodape />
      </body>
    </html>
  );
}
