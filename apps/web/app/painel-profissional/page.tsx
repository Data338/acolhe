'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/campo';
import { Card } from '@/components/ui/card';
import { Carregando, Erro } from '@/components/estado';
import { ListaAgendamentos, type AgendamentoItem } from '@/components/lista-agendamentos';
import { buscarAutenticado, lerSessao } from '@/lib/sessao';

type Horario = {
  id: string;
  dia_semana: number;
  hora_inicio: string;
  hora_fim: string;
  duracao_min: number;
};
type Me = { profissional_id: string | null };

const DIAS = ['Domingo', 'Segunda', 'Terca', 'Quarta', 'Quinta', 'Sexta', 'Sabado'];

export default function PainelProfissionalPage() {
  const [sessao, setSessao] = useState<ReturnType<typeof lerSessao>>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [horarios, setHorarios] = useState<Horario[]>([]);
  const [agendamentos, setAgendamentos] = useState<AgendamentoItem[]>([]);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);
  const [novo, setNovo] = useState({ diaSemana: '1', horaInicio: '08:00', horaFim: '12:00', duracaoMin: '50' });
  const [bloqueio, setBloqueio] = useState({ inicio: '', fim: '', motivo: '' });

  const carregar = useCallback(async () => {
    try {
      const [identidade, listaHorarios, listaAgendamentos] = await Promise.all([
        buscarAutenticado<Me>('/agenda/me'),
        buscarAutenticado<Horario[]>('/agenda/horarios'),
        buscarAutenticado<AgendamentoItem[]>('/agendamentos')
      ]);
      setMe(identidade);
      setHorarios(listaHorarios);
      setAgendamentos(listaAgendamentos);
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Nao foi possivel carregar seu painel');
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
        <p>Entre com sua conta de profissional para gerenciar a agenda.</p>
        <Link href="/entrar" className="inline-flex min-h-11 items-center font-medium text-primary">
          Ir para o login
        </Link>
      </Card>
    );
  }
  if (carregando) return <Carregando texto="Carregando painel..." />;

  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Painel do profissional</h1>
      {erro ? <Erro mensagem={erro} /> : null}
      {me && !me.profissional_id ? (
        <Erro mensagem="Esta conta nao tem um perfil profissional associado. Conclua o cadastro profissional." />
      ) : null}

      <section aria-labelledby="solicitacoes" className="flex flex-col gap-3">
        <h2 id="solicitacoes" className="text-lg font-semibold">
          Solicitacoes e consultas
        </h2>
        <ListaAgendamentos
          itens={agendamentos}
          papel="PROFISSIONAL"
          onAcao={async (id, status) => {
            await buscarAutenticado(`/agendamentos/${id}/status`, {
              method: 'POST',
              body: JSON.stringify({ status })
            });
            await carregar();
          }}
        />
      </section>

      <section aria-labelledby="horarios" className="flex flex-col gap-3">
        <h2 id="horarios" className="text-lg font-semibold">
          Meus horarios recorrentes
        </h2>
        {horarios.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum horario cadastrado ainda.</p>
        ) : (
          <ul className="flex flex-col gap-2">
            {horarios.map((h) => (
              <li key={h.id} className="flex items-center justify-between rounded-xl border bg-card p-3 text-sm">
                <span>
                  {DIAS[h.dia_semana]} · {h.hora_inicio.slice(0, 5)}-{h.hora_fim.slice(0, 5)} · sessoes de{' '}
                  {h.duracao_min} min
                </span>
                <Button
                  variante="fantasma"
                  onClick={async () => {
                    await buscarAutenticado(`/agenda/horarios/${h.id}`, { method: 'DELETE' });
                    await carregar();
                  }}
                >
                  Remover
                </Button>
              </li>
            ))}
          </ul>
        )}
        <Card>
          <form
            className="grid gap-3 sm:grid-cols-4"
            onSubmit={async (evento) => {
              evento.preventDefault();
              setErro('');
              try {
                await buscarAutenticado('/agenda/horarios', {
                  method: 'POST',
                  body: JSON.stringify({
                    diaSemana: Number(novo.diaSemana),
                    horaInicio: novo.horaInicio,
                    horaFim: novo.horaFim,
                    duracaoMin: Number(novo.duracaoMin),
                    timezone: 'America/Sao_Paulo'
                  })
                });
                await carregar();
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Horario recusado');
              }
            }}
          >
            <Select rotulo="Dia" value={novo.diaSemana} onChange={(e) => setNovo({ ...novo, diaSemana: e.target.value })}>
              {DIAS.map((dia, indice) => (
                <option key={dia} value={indice}>
                  {dia}
                </option>
              ))}
            </Select>
            <Input rotulo="Inicio" type="time" required value={novo.horaInicio} onChange={(e) => setNovo({ ...novo, horaInicio: e.target.value })} />
            <Input rotulo="Fim" type="time" required value={novo.horaFim} onChange={(e) => setNovo({ ...novo, horaFim: e.target.value })} />
            <Input
              rotulo="Duracao (min)"
              type="number"
              min={10}
              required
              value={novo.duracaoMin}
              onChange={(e) => setNovo({ ...novo, duracaoMin: e.target.value })}
            />
            <div className="sm:col-span-4">
              <Button type="submit">Adicionar horario</Button>
            </div>
          </form>
        </Card>
      </section>

      <section aria-labelledby="bloqueios" className="flex flex-col gap-3">
        <h2 id="bloqueios" className="text-lg font-semibold">
          Bloquear um periodo
        </h2>
        <Card>
          <form
            className="grid gap-3 sm:grid-cols-3"
            onSubmit={async (evento) => {
              evento.preventDefault();
              setErro('');
              try {
                await buscarAutenticado('/agenda/excecoes', {
                  method: 'POST',
                  body: JSON.stringify({
                    inicio: new Date(bloqueio.inicio).toISOString(),
                    fim: new Date(bloqueio.fim).toISOString(),
                    motivo: bloqueio.motivo || undefined
                  })
                });
                setBloqueio({ inicio: '', fim: '', motivo: '' });
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Bloqueio recusado');
              }
            }}
          >
            <Input rotulo="Inicio" type="datetime-local" required value={bloqueio.inicio} onChange={(e) => setBloqueio({ ...bloqueio, inicio: e.target.value })} />
            <Input rotulo="Fim" type="datetime-local" required value={bloqueio.fim} onChange={(e) => setBloqueio({ ...bloqueio, fim: e.target.value })} />
            <Input rotulo="Motivo (opcional)" value={bloqueio.motivo} onChange={(e) => setBloqueio({ ...bloqueio, motivo: e.target.value })} />
            <div className="sm:col-span-3">
              <Button type="submit" variante="secundario">
                Registrar bloqueio
              </Button>
            </div>
          </form>
        </Card>
      </section>

      {me?.profissional_id ? (
        <Link href={`/profissional/${me.profissional_id}`} className="inline-flex min-h-11 items-center font-medium text-primary">
          Ver meu perfil publico
        </Link>
      ) : null}
    </div>
  );
}
