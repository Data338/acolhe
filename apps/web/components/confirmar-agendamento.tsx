'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ErroHttp, requisicao, restaurarSessao, sessaoAtual } from '@/lib/cliente-http';
import { dataCompleta, financiamento, horaSlot, modalidade, type OfertaPublica, type Slot } from '@/lib/perfil';

type Consentimento = { id: string; versao_termo: string; aceito_em: string };
type Reserva = { id: string; status: string; inicio: string; fim: string; preco_centavos: number };

type Props = {
  profissionalId: string;
  nome: string;
  especialidades: string[];
  oferta: OfertaPublica;
  slot: Slot;
  retorno: string;
};

export function ConfirmarAgendamento({ profissionalId, nome, especialidades, oferta, slot, retorno }: Props) {
  const online = oferta.modalidade === 'ONLINE';
  const [sessaoPronta, setSessaoPronta] = useState(Boolean(sessaoAtual()));
  const [verificando, setVerificando] = useState(!sessaoAtual());
  const [consentimento, setConsentimento] = useState<Consentimento | null>(null);
  const [aceito, setAceito] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [erro, setErro] = useState('');
  const [sucesso, setSucesso] = useState<Reserva | null>(null);
  const papel = sessaoAtual()?.usuario.papel;

  useEffect(() => {
    let vivo = true;
    const preparar = async () => {
      if (!sessaoAtual()) {
        try {
          await restaurarSessao();
        } catch {
          if (vivo) setErro('Não foi possível verificar sua sessão. Tente novamente.');
        }
      }
      if (!vivo) return;
      setSessaoPronta(Boolean(sessaoAtual()));
      setVerificando(false);
      if (online && sessaoAtual()?.usuario.papel === 'PACIENTE') {
        try {
          const ativos = await requisicao<Consentimento[]>('/api/consentimentos/teleatendimento');
          if (vivo) setConsentimento(ativos[0] ?? null);
        } catch (falha) {
          if (vivo) setErro(falha instanceof Error ? falha.message : 'Não foi possível ler o consentimento.');
        }
      }
    };
    void preparar();
    return () => { vivo = false; };
  }, [online]);

  async function confirmar() {
    setErro('');
    if (!sessaoAtual()) {
      setSessaoPronta(false);
      return;
    }
    if (online && !consentimento && !aceito) {
      setErro('Leia e aceite o termo de teleatendimento para continuar.');
      return;
    }
    setEnviando(true);
    try {
      let aceiteVigente = consentimento;
      if (online && !aceiteVigente) {
        aceiteVigente = await requisicao<Consentimento>('/api/consentimentos/teleatendimento', {
          method: 'POST', body: JSON.stringify({ versaoTermo: 'termo-tele-v1' })
        });
        setConsentimento(aceiteVigente);
      }
      const reserva = await requisicao<Reserva>('/api/agendamentos', {
        method: 'POST',
        body: JSON.stringify({
          ofertaId: oferta.id,
          inicio: slot.slot_inicio,
          fim: slot.slot_fim,
          ...(online && aceiteVigente ? {
            consentimentoId: aceiteVigente.id,
            contratoVersao: aceiteVigente.versao_termo,
            contratoAceitoEm: aceiteVigente.aceito_em
          } : {})
        })
      });
      setSucesso(reserva);
    } catch (falha) {
      if (falha instanceof ErroHttp && falha.status === 409) {
        setErro('Este horário acabou de ser reservado. Volte ao perfil para escolher outro.');
      } else if (falha instanceof ErroHttp && falha.status === 403) {
        setErro('Esta ação está disponível apenas para o perfil de paciente.');
      } else {
        setErro(falha instanceof Error ? falha.message : 'Não foi possível reservar. Tente novamente.');
      }
    } finally {
      setEnviando(false);
    }
  }

  if (sucesso) {
    return (
      <section className="rounded-md border border-verde bg-branco p-6" aria-live="polite">
        <h2 className="text-[22px] font-semibold text-verde">Horário reservado.</h2>
        <p className="mt-3 text-[17px]">{nome}</p>
        <p className="mt-2 text-grafite">
          {dataCompleta(sucesso.inicio)} · {horaSlot(sucesso.inicio)}–{horaSlot(sucesso.fim)}<br />
          {modalidade(oferta.modalidade)} · status {sucesso.status.toLowerCase()}
        </p>
        <Link href="/" className="mt-5 inline-flex min-h-11 items-center rounded-md bg-terracota px-5 font-semibold text-white">
          Voltar ao início
        </Link>
      </section>
    );
  }

  return (
    <div className="grid gap-8 md:grid-cols-12">
      <section className="md:col-span-8" aria-labelledby="sua-escolha">
        <h2 id="sua-escolha" className="text-[20px] font-semibold">Sua escolha</h2>
        <p className="mt-4 text-[18px] font-medium">{nome}</p>
        <p className="mt-1 text-grafite">{especialidades.join(' · ')}</p>
        <p className="mt-4 text-[17px]">{modalidade(oferta.modalidade)}</p>
        <p className="mt-2 text-[17px]">
          {dataCompleta(slot.slot_inicio)} · {horaSlot(slot.slot_inicio)}–{horaSlot(slot.slot_fim)}
        </p>
        <p className="mt-1 text-[14px] text-grafite">Horário de Maceió.</p>
        <p className="mt-5 max-w-[560px] text-[14px] leading-relaxed text-grafite">
          O preço vem da oferta ativa e fica congelado na reserva.
        </p>
      </section>

      <section className="border-t border-borda pt-6 md:col-span-4 md:border-l md:border-t-0 md:pl-6 md:pt-0" aria-label="Confirmação">
        <p className="font-medium">{financiamento(oferta.financiamento)}</p>
        <p className="mt-1 text-[20px] font-semibold">
          {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(oferta.precoCentavos / 100)}
          <span className="text-[14px] font-normal text-grafite"> por sessão</span>
        </p>

        {verificando ? (
          <p className="mt-6 text-grafite">Verificando sua sessão…</p>
        ) : !sessaoPronta ? (
          <>
            <p className="mt-5 text-[15px] text-grafite">Entre com sua conta de paciente para confirmar.</p>
            <Link href={`/entrar?retorno=${encodeURIComponent(retorno)}`} className="mt-4 inline-flex min-h-11 items-center rounded-md bg-terracota px-5 font-semibold text-white">
              Entrar para continuar
            </Link>
          </>
        ) : papel !== 'PACIENTE' ? (
          <p role="alert" className="mt-5 text-[15px] text-vermelho">Esta ação está disponível apenas para o perfil de paciente.</p>
        ) : (
          <>
            {online && (consentimento ? (
              <p className="mt-5 text-[14px] text-grafite">
                ✓ Teleatendimento aceito em {new Date(consentimento.aceito_em).toLocaleDateString('pt-BR')} · {consentimento.versao_termo}
              </p>
            ) : (
              <label className="mt-5 flex items-start gap-3 text-[15px] leading-relaxed">
                <input type="checkbox" checked={aceito} onChange={(evento) => setAceito(evento.target.checked)} className="mt-1 size-5 shrink-0" />
                <span>Li e aceito o termo de teleatendimento, versão termo-tele-v1.</span>
              </label>
            ))}
            {erro && <p role="alert" className="mt-4 border-l-2 border-vermelho pl-3 text-[15px] text-vermelho">{erro}</p>}
            <button
              type="button"
              onClick={() => void confirmar()}
              disabled={enviando}
              className="mt-5 min-h-[50px] w-full rounded-md bg-terracota px-4 font-semibold text-white hover:bg-terracota-forte disabled:cursor-wait disabled:opacity-70"
            >
              {enviando ? 'Confirmando…' : 'Confirmar horário'}
            </button>
            {erro.includes('acabou de ser reservado') && (
              <Link href={`/profissional/${profissionalId}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-terracota">
                Escolher outro horário
              </Link>
            )}
          </>
        )}
        {erro && (!sessaoPronta || papel !== 'PACIENTE') && <p role="alert" className="mt-4 text-[15px] text-vermelho">{erro}</p>}
      </section>
    </div>
  );
}
