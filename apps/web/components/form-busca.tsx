'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/campo';
import { queryString } from '@/lib/api';

export function FormBusca() {
  const router = useRouter();
  const [especialidade, setEspecialidade] = useState('');
  const [cidade, setCidade] = useState('');

  return (
    <form
      className="flex flex-col gap-3 sm:flex-row sm:items-end"
      onSubmit={(evento) => {
        evento.preventDefault();
        router.push(`/busca${queryString({ especialidade, cidade })}`);
      }}
    >
      <div className="flex-1">
        <Input
          rotulo="Especialidade ou nome"
          placeholder="Ex.: psicologo, psiquiatra, Dra. Ana"
          value={especialidade}
          onChange={(e) => setEspecialidade(e.target.value)}
        />
      </div>
      <div className="sm:w-56">
        <Input
          rotulo="Cidade"
          placeholder="Ex.: Maceio"
          value={cidade}
          onChange={(e) => setCidade(e.target.value)}
        />
      </div>
      <Button type="submit">Buscar</Button>
    </form>
  );
}
