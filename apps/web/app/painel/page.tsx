'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { Carregando, Erro } from '@/components/estado';
import { ListaAgendamentos, type AgendamentoItem } from '@/components/lista-agendamentos';
import { buscarAutenticado, lerSessao } from '@/lib/sessao';

export default function PainelPacientePage() {
  const [itens, setItens] = useState<AgendamentoItem[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [sessao, setSessao] = useState<ReturnType<typeof lerSessao>>(null);

  const carregar = useCallback(async () => {
    try {
      setItens(await buscarAutenticado<AgendamentoItem[]>('/agendamentos'));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Nao foi possivel carregar seus agendamentos');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    const atual = lerSessao();
    setSessao(atual);
    if (atual) void carregar();
    else setCarregando(false);
  }, [carregar]);

  if (!sessao) {
    return (
      <Card className="mx-auto max-w-md">
        <p>Entre para ver suas consultas.</p>
        <Link href="/entrar" className="inline-flex min-h-11 items-center font-medium text-primary">
          Ir para o login
        </Link>
      </Card>
    );
  }

  const agora = Date.now();
  const proximas = itens.filter((i) => Date.parse(i.inicio) >= agora && !['CANCELADO', 'REALIZADO', 'FALTOU'].includes(i.status));
  const historico = itens.filter((i) => !proximas.includes(i));

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Minhas consultas</h1>
      {erro ? <Erro mensagem={erro} /> : null}
      {carregando ? <Carregando /> : null}
      <section aria-labelledby="proximas">
        <h2 id="proximas" className="mb-3 text-lg font-semibold">
          Proximas
        </h2>
        <ListaAgendamentos
          itens={proximas}
          papel="PACIENTE"
          onAcao={async (id) => {
            await buscarAutenticado(`/agendamentos/${id}/status`, {
              method: 'POST',
              body: JSON.stringify({ status: 'CANCELADO' })
            });
            await carregar();
          }}
        />
      </section>
      <section aria-labelledby="historico">
        <h2 id="historico" className="mb-3 text-lg font-semibold">
          Historico
        </h2>
        <ListaAgendamentos itens={historico} papel="PACIENTE" onAcao={() => undefined} />
      </section>
      <p className="text-sm text-muted-foreground">
        Acompanhamento longitudinal, compartilhamento de resumos e consentimentos ativos entram nesta
        tela quando a fase de acompanhamento (F5) for liberada na API.
      </p>
    </div>
  );
}
