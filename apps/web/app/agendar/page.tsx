import type { Metadata } from 'next';
import Link from 'next/link';
import { ConfirmarAgendamento } from '@/components/confirmar-agendamento';
import { texto, type ParametrosBusca } from '@/lib/busca';
import { obterPerfil, obterSlots } from '@/lib/perfil';

export const metadata: Metadata = { title: 'Confirmar horário' };
type Props = { searchParams: Promise<ParametrosBusca> };

export default async function Agendar({ searchParams }: Props) {
  const parametros = await searchParams;
  const profissionalId = texto(parametros, 'profissionalId');
  const ofertaId = texto(parametros, 'ofertaId');
  const inicio = texto(parametros, 'inicio');
  const fim = texto(parametros, 'fim');
  const retorno = `/agendar?${new URLSearchParams({ profissionalId, ofertaId, inicio, fim })}`;

  let perfil = null;
  let slots = null;
  try {
    [perfil, slots] = await Promise.all([obterPerfil(profissionalId), obterSlots(profissionalId)]);
  } catch {
    // A mesma tela explica a escolha inválida sem vazar detalhe da infraestrutura.
  }

  const oferta = perfil?.ofertas.find((item) => item.id === ofertaId);
  const slot = slots?.find((item) => item.slot_inicio === inicio && item.slot_fim === fim);

  if (!perfil || !oferta || !slot || oferta.financiamento === 'SUS') {
    return (
      <div className="mx-auto max-w-[720px] px-6 py-16">
        <h1 className="font-display text-[32px] font-semibold">Este horário não está mais disponível.</h1>
        <p className="mt-3 text-grafite">Volte ao perfil para ver as ofertas e os horários atualizados.</p>
        {profissionalId && (
          <Link href={`/profissional/${profissionalId}`} className="mt-5 inline-flex min-h-11 items-center font-semibold text-terracota">
            Ver horários atualizados
          </Link>
        )}
        <Link href="/busca" className="ml-4 inline-flex min-h-11 items-center font-medium text-grafite">Voltar à busca</Link>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[960px] px-6 py-12 lg:py-16">
      <h1 className="font-display text-[30px] font-semibold tracking-[-0.02em] sm:text-[32px]">Confirmar horário</h1>
      <div className="mt-8">
        <ConfirmarAgendamento
          profissionalId={perfil.id}
          nome={perfil.nomePublico}
          especialidades={perfil.especialidades}
          oferta={oferta}
          slot={slot}
          retorno={retorno}
        />
      </div>
    </div>
  );
}
