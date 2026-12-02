'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { Badge, Card } from '@/components/ui/card';
import { Carregando, Erro } from '@/components/estado';
import { buscarJson } from '@/lib/api';
import type { Clinica } from '@/lib/tipos';

export default function PerfilClinicaPage() {
  const { id } = useParams<{ id: string }>();
  const [clinica, setClinica] = useState<Clinica | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    buscarJson<Clinica>(`/clinica/${id}`)
      .then(setClinica)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Clinica indisponivel'));
  }, [id]);

  if (erro) return <Erro mensagem={erro} />;
  if (!clinica) return <Carregando texto="Carregando clinica..." />;

  const mapa = `https://www.openstreetmap.org/search?query=${encodeURIComponent(
    `${clinica.razaoSocial} ${clinica.cidade} ${clinica.uf}`
  )}`;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-semibold">{clinica.nomeFantasia ?? clinica.razaoSocial}</h1>
      <Card className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-2">
          <Badge>{clinica.tipo.replaceAll('_', ' ').toLowerCase()}</Badge>
          <Badge>{clinica.natureza.toLowerCase()}</Badge>
          {clinica.atendeSus ? <Badge tom="verificado">Atende SUS</Badge> : null}
          {clinica.funcionamento24h ? <Badge tom="verificado">Funcionamento 24h</Badge> : null}
        </div>
        <p>
          {clinica.cidade}/{clinica.uf}
        </p>
        <a
          href={mapa}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center text-sm font-medium text-primary"
        >
          Ver no mapa
        </a>
      </Card>
      <p className="text-sm text-muted-foreground">
        Profissionais vinculados, convenios vigentes e codigo CNES (para servicos SUS) sao exibidos
        quando o cadastro completo do estabelecimento estiver disponivel na API.
      </p>
    </div>
  );
}
