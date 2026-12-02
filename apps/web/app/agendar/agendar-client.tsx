'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/campo';
import { Card } from '@/components/ui/card';
import { Carregando, Erro } from '@/components/estado';
import { buscarJson, formatarCentavos } from '@/lib/api';
import { buscarAutenticado, lerSessao } from '@/lib/sessao';
import type { PerfilProfissional } from '@/lib/tipos';

type Slot = { slot_inicio: string; slot_fim: string };

export function AgendarClient() {
  const params = useSearchParams();
  const profissionalId = params.get('profissionalId') ?? '';
  const [perfil, setPerfil] = useState<PerfilProfissional | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [ofertaId, setOfertaId] = useState('');
  const [slotEscolhido, setSlotEscolhido] = useState('');
  const [erro, setErro] = useState('');
  const [confirmado, setConfirmado] = useState('');
  const [carregando, setCarregando] = useState(true);
  const sessao = typeof window === 'undefined' ? null : lerSessao();

  useEffect(() => {
    async function carregar() {
      try {
        const [p, s] = await Promise.all([
          buscarJson<PerfilProfissional>(`/profissional/${profissionalId}`),
          buscarJson<Slot[]>(`/agenda/disponibilidade?profissionalId=${profissionalId}&limite=60`)
        ]);
        setPerfil(p);
        setSlots(s);
        // Teleconsulta fica de fora ate existir o aceite de teleatendimento na API.
        const presencial = p.ofertas.find((o) => o.modalidade === 'PRESENCIAL');
        if (presencial) setOfertaId(presencial.id);
        if (s[0]) setSlotEscolhido(`${s[0].slot_inicio}|${s[0].slot_fim}`);
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Nao foi possivel carregar a agenda');
      } finally {
        setCarregando(false);
      }
    }
    void carregar();
  }, [profissionalId]);

  if (carregando) return <Carregando texto="Carregando horarios..." />;
  if (erro) return <Erro mensagem={erro} />;
  if (!perfil) return null;

  const ofertasPresenciais = perfil.ofertas.filter((o) => o.modalidade === 'PRESENCIAL');
  const ofertaSelecionada = perfil.ofertas.find((o) => o.id === ofertaId);

  return (
    <div className="mx-auto flex max-w-lg flex-col gap-6">
      <h1 className="text-2xl font-semibold">Agendar com {perfil.nomePublico}</h1>

      {!sessao ? (
        <Card>
          <p>Para agendar voce precisa entrar na sua conta de paciente.</p>
          <Link href="/entrar" className="inline-flex min-h-11 items-center font-medium text-primary">
            Ir para o login
          </Link>
        </Card>
      ) : confirmado ? (
        <Card className="flex flex-col gap-2">
          <h2 className="font-semibold text-primary-hover">Solicitacao enviada</h2>
          <p className="text-sm">Reserva registrada com status SOLICITADO. O profissional confirma o horario.</p>
          <p className="text-xs text-muted-foreground">Protocolo: {confirmado}</p>
          <Link href="/painel" className="inline-flex min-h-11 items-center font-medium text-primary">
            Ver meus agendamentos
          </Link>
        </Card>
      ) : (
        <Card>
          <form
            className="flex flex-col gap-4"
            onSubmit={async (evento) => {
              evento.preventDefault();
              setErro('');
              const [inicio, fim] = slotEscolhido.split('|');
              try {
                const resposta = await buscarAutenticado<{ id: string }>('/agendamentos', {
                  method: 'POST',
                  body: JSON.stringify({ ofertaId, inicio, fim })
                });
                setConfirmado(resposta.id);
              } catch (e) {
                setErro(e instanceof Error ? e.message : 'Nao foi possivel reservar este horario');
              }
            }}
          >
            <Select rotulo="Modalidade e valor" value={ofertaId} onChange={(e) => setOfertaId(e.target.value)} required>
              {ofertasPresenciais.length === 0 ? <option value="">Nenhuma oferta presencial ativa</option> : null}
              {ofertasPresenciais.map((oferta) => (
                <option key={oferta.id} value={oferta.id}>
                  Presencial · {formatarCentavos(oferta.precoCentavos)}
                  {oferta.cidade ? ` · ${oferta.cidade}/${oferta.uf ?? ''}` : ''}
                </option>
              ))}
            </Select>
            <p className="text-xs text-muted-foreground">
              Teleconsulta sera liberada junto com o aceite digital do termo de teleatendimento
              (exigencia do banco de dados).
            </p>

            <Select rotulo="Horario" value={slotEscolhido} onChange={(e) => setSlotEscolhido(e.target.value)} required>
              {slots.length === 0 ? <option value="">Sem horarios livres nos proximos 30 dias</option> : null}
              {slots.map((slot) => (
                <option key={slot.slot_inicio} value={`${slot.slot_inicio}|${slot.slot_fim}`}>
                  {new Date(slot.slot_inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
                </option>
              ))}
            </Select>

            {ofertaSelecionada ? (
              <p className="text-sm">
                Resumo: 1 sessao presencial de {formatarCentavos(ofertaSelecionada.precoCentavos)} com{' '}
                {perfil.nomePublico}.
              </p>
            ) : null}
            {erro ? <Erro mensagem={erro} /> : null}
            <Button type="submit" disabled={!ofertaId || !slotEscolhido}>
              Solicitar reserva
            </Button>
          </form>
        </Card>
      )}
    </div>
  );
}
