import { Suspense } from 'react';
import { AgendarClient } from './agendar-client';

export default function AgendarPage() {
  return (
    <Suspense fallback={<p className="py-8 text-center text-muted-foreground">Carregando agenda...</p>}>
      <AgendarClient />
    </Suspense>
  );
}
