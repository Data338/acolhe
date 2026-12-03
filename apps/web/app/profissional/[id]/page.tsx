import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ErroApi, preco, rotuloTipo } from '@/lib/busca';
import {
  dataSlot, financiamento, horaSlot, modalidade, obterPerfil, obterSlots, ofertaDoSlot,
  type PerfilProfissional, type Slot
} from '@/lib/perfil';

export const metadata: Metadata = { title: 'Perfil do profissional' };
type Props = { params: Promise<{ id: string }> };

function urlAgendar(perfil: PerfilProfissional, slot: Slot, ofertaId: string): string {
  const consulta = new URLSearchParams({
    profissionalId: perfil.id,
    ofertaId,
    inicio: slot.slot_inicio,
    fim: slot.slot_fim
  });
  return `/agendar?${consulta}`;
}

export default async function Perfil({ params }: Props) {
  const { id } = await params;
  let perfil: PerfilProfissional | null = null;
  let slots: Slot[] | null = null;
  let erroPerfil = false;
  let erroAgenda = false;

  try {
    perfil = await obterPerfil(id);
  } catch (erro) {
    if (erro instanceof ErroApi && erro.status === 404) notFound();
    erroPerfil = true;
  }

  if (perfil) {
    try {
      slots = await obterSlots(perfil.id, 60);
    } catch {
      erroAgenda = true;
    }
  }

  if (erroPerfil || !perfil) {
    return (
      <div className="mx-auto max-w-[720px] px-6 py-16">
        <h1 className="font-display text-[32px] font-semibold">Não foi possível abrir o perfil.</h1>
        <p className="mt-3 text-grafite">Tente novamente ou volte para a busca.</p>
        <Link href={`/profissional/${id}`} className="mt-5 inline-flex min-h-11 items-center font-semibold text-terracota">Tentar de novo</Link>
      </div>
    );
  }

  const horarios = (slots ?? []).slice(0, 6).map((slot) => ({ slot, oferta: ofertaDoSlot(perfil, slot) }))
    .filter((item) => item.oferta && item.oferta.financiamento !== 'SUS');

  return (
    <div className="mx-auto w-full max-w-[1120px] px-6 py-10 lg:px-12 lg:py-14">
      <Link href="/busca" className="inline-flex min-h-11 items-center text-[15px] font-medium text-grafite">← Voltar para a busca</Link>
      <header className="mt-4 max-w-[820px]">
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
          <h1 className="font-display text-[32px] font-semibold leading-tight tracking-[-0.02em] sm:text-[36px]">{perfil.nomePublico}</h1>
          <Link href="/confiavel" className="text-[14px] font-semibold text-verde">✓ Registro verificado</Link>
        </div>
        <p className="mt-3 text-[15px] text-grafite">
          {rotuloTipo(perfil.tipo)}
          {perfil.tipoConselho && ` · ${perfil.tipoConselho} ${perfil.numeroRegistro ?? ''}${perfil.ufRegistro ? `/${perfil.ufRegistro}` : ''}`}
          {perfil.rqe && ` · RQE ${perfil.rqe}`}
        </p>
        <p className="mt-3 text-[17px]">{perfil.especialidades.join(' · ')}</p>
      </header>

      <div className="mt-9 grid gap-10 md:grid-cols-12">
        <section className="md:col-span-8" aria-labelledby="atendimento">
          <h2 id="atendimento" className="text-[20px] font-semibold">Atendimento</h2>
          <p className="mt-2 text-grafite">
            {perfil.modalidades.map(modalidade).join(' · ')}
            {perfil.cidade && ` · ${perfil.cidade}/${perfil.cidadeUf}`}
          </p>

          <h3 className="mt-8 text-[18px] font-semibold">Ofertas</h3>
          {perfil.ofertas.length === 0 ? (
            <p className="mt-3 text-grafite">Nenhuma oferta pública ativa.</p>
          ) : (
            <ul className="mt-3 border-t border-borda">
              {perfil.ofertas.map((oferta) => (
                <li key={oferta.id} className="flex flex-wrap items-center justify-between gap-2 border-b border-borda py-4">
                  <div>
                    <p className="font-medium">{modalidade(oferta.modalidade)} · {financiamento(oferta.financiamento)}</p>
                    {oferta.cidade && <p className="mt-1 text-[14px] text-grafite">{oferta.cidade}/{oferta.uf}</p>}
                  </div>
                  <span className="font-semibold">
                    {new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(oferta.precoCentavos / 100)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-5 flex flex-wrap gap-x-5 text-[15px]">
            <span className="font-semibold">{preco(perfil.precoMinCentavos)}</span>
            {perfil.mediaAvaliacoes !== null && (
              <span className="text-grafite">Média {perfil.mediaAvaliacoes.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ({perfil.qtdAvaliacoes} avaliações)</span>
            )}
          </div>
          <p className="mt-6 max-w-[650px] text-[14px] leading-relaxed text-grafite">
            Preço informativo, sem pacote ou desconto. O perfil não promete resultado de tratamento.
          </p>
        </section>

        <aside className="md:col-span-4" aria-labelledby="horarios">
          <h2 id="horarios" className="text-[20px] font-semibold">Próximos horários</h2>
          {erroAgenda ? (
            <div className="mt-3">
              <p className="text-grafite">Não foi possível carregar os horários.</p>
              <Link href={`/profissional/${perfil.id}`} className="mt-2 inline-flex min-h-11 items-center font-semibold text-terracota">Tentar de novo</Link>
            </div>
          ) : horarios.length === 0 ? (
            <p className="mt-3 text-grafite">Nenhum horário livre nos próximos 30 dias.</p>
          ) : (
            <ul className="mt-3 border-t border-borda">
              {horarios.map(({ slot, oferta }) => oferta && (
                <li key={`${slot.slot_inicio}-${oferta.id}`} className="border-b border-borda py-3">
                  <Link href={urlAgendar(perfil, slot, oferta.id)} className="group flex min-h-11 items-center justify-between gap-3">
                    <span>
                      <span className="block font-medium">{dataSlot(slot.slot_inicio)} · {horaSlot(slot.slot_inicio)}</span>
                      <span className="text-[13px] text-grafite">{modalidade(oferta.modalidade)} · {financiamento(oferta.financiamento)}</span>
                    </span>
                    <span aria-hidden="true" className="text-terracota transition-transform group-hover:translate-x-0.5">→</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <p className="mt-4 text-[13px] leading-relaxed text-grafite">
            O agendamento só termina após login e confirmação.
          </p>
        </aside>
      </div>
    </div>
  );
}
