'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import { Badge, Card } from '@/components/ui/card';
import { Carregando, Erro, SeloVerificado } from '@/components/estado';
import { buscarJson, formatarCentavos } from '@/lib/api';
import type { PerfilProfissional } from '@/lib/tipos';

export default function PerfilProfissionalPage() {
  const { id } = useParams<{ id: string }>();
  const [perfil, setPerfil] = useState<PerfilProfissional | null>(null);
  const [erro, setErro] = useState('');

  useEffect(() => {
    buscarJson<PerfilProfissional>(`/profissional/${id}`)
      .then(setPerfil)
      .catch((e: unknown) => setErro(e instanceof Error ? e.message : 'Perfil indisponivel'));
  }, [id]);

  if (erro) return <Erro mensagem={erro} />;
  if (!perfil) return <Carregando texto="Carregando perfil..." />;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-semibold">{perfil.nomePublico}</h1>
        <SeloVerificado />
      </div>

      <Card className="flex flex-col gap-2">
        <p>
          {perfil.tipoConselho} {perfil.numeroRegistro}
          {perfil.ufRegistro ? `/${perfil.ufRegistro}` : ''}
          {perfil.rqe ? ` · RQE ${perfil.rqe}` : ''}
        </p>
        <div className="flex flex-wrap gap-1">
          {perfil.especialidades.map((e) => (
            <Badge key={e}>{e}</Badge>
          ))}
          {perfil.modalidades.map((m) => (
            <Badge key={m}>{m === 'ONLINE' ? 'Online' : 'Presencial'}</Badge>
          ))}
        </div>
        {perfil.cidade ? (
          <p className="text-sm text-muted-foreground">
            Atende em {perfil.cidade}
            {perfil.cidadeUf ? `/${perfil.cidadeUf}` : ''}
          </p>
        ) : null}
        {perfil.qtdAvaliacoes >= 3 && perfil.mediaAvaliacoes !== null ? (
          <p className="text-sm">
            Avaliacao media {perfil.mediaAvaliacoes.toFixed(1)} de 5 ({perfil.qtdAvaliacoes} avaliacoes
            verificadas)
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">
            Avaliacao agregada exibida apenas com 3 ou mais avaliacoes verificadas.
          </p>
        )}
      </Card>

      <section aria-labelledby="ofertas" className="flex flex-col gap-3">
        <h2 id="ofertas" className="text-xl font-semibold">
          Valores e modalidades
        </h2>
        {perfil.ofertas.map((oferta) => (
          <Card key={oferta.id} className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="font-medium">{oferta.modalidade === 'ONLINE' ? 'Teleconsulta' : 'Presencial'}</p>
              <p className="text-sm text-muted-foreground">
                {oferta.financiamento === 'CONVENIO' ? 'Convenio' : 'Particular'}
                {oferta.cidade ? ` · ${oferta.cidade}/${oferta.uf ?? ''}` : ''}
              </p>
            </div>
            <p className="text-lg font-semibold">{formatarCentavos(oferta.precoCentavos)}</p>
          </Card>
        ))}
      </section>

      <Link
        href={`/agendar?profissionalId=${perfil.id}`}
        className="inline-flex min-h-11 items-center justify-center rounded-xl bg-primary px-6 py-2 font-medium text-primary-foreground hover:bg-primary-hover"
      >
        Agendar consulta
      </Link>

      <p className="text-sm text-muted-foreground">
        O Acolhe verifica a habilitacao profissional. Nao prometemos resultado de tratamento: o
        acompanhamento e construido com o profissional escolhido.
      </p>
    </div>
  );
}
