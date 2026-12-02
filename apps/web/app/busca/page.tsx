import { Suspense } from 'react';
import type { Metadata } from 'next';
import { BuscaClient } from './busca-client';

export const metadata: Metadata = { title: 'Buscar profissionais | Acolhe' };

export default function BuscaPage() {
  return (
    <Suspense fallback={<p className="py-8 text-center text-muted-foreground">Carregando busca...</p>}>
      <BuscaClient />
    </Suspense>
  );
}
