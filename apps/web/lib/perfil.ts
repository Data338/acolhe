import { consultarApi } from '@/lib/busca';

export type OfertaPublica = {
  id: string;
  estabelecimentoId: string | null;
  modalidade: string;
  financiamento: string;
  precoCentavos: number;
  cidade: string | null;
  uf: string | null;
};

export type PerfilProfissional = {
  id: string;
  nomePublico: string;
  tipo: string;
  tipoConselho: string | null;
  numeroRegistro: string | null;
  ufRegistro: string | null;
  rqe: string | null;
  especialidades: string[];
  modalidades: string[];
  cidade: string | null;
  cidadeUf: string | null;
  precoMinCentavos: number | null;
  mediaAvaliacoes: number | null;
  qtdAvaliacoes: number;
  ofertas: OfertaPublica[];
};

export type Slot = {
  profissional_id: string;
  estabelecimento_id: string | null;
  slot_inicio: string;
  slot_fim: string;
};

export const obterPerfil = (id: string) =>
  consultarApi<PerfilProfissional>(`/profissional/${encodeURIComponent(id)}`, {});

export const obterSlots = (id: string, limite = 60) =>
  consultarApi<Slot[]>('/agenda/disponibilidade', { profissionalId: id, limite: String(limite) });

export function ofertaDoSlot(perfil: PerfilProfissional, slot: Slot): OfertaPublica | undefined {
  return perfil.ofertas.find((oferta) => oferta.estabelecimentoId === slot.estabelecimento_id);
}

const FUSO = 'America/Maceio';
export const dataSlot = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short', day: '2-digit', month: 'short', timeZone: FUSO
  }).format(new Date(iso));

export const horaSlot = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit', minute: '2-digit', hour12: false, timeZone: FUSO
  }).format(new Date(iso));

export const dataCompleta = (iso: string) =>
  new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long', day: '2-digit', month: 'long', year: 'numeric', timeZone: FUSO
  }).format(new Date(iso));

export const modalidade = (valor: string) =>
  ({ ONLINE: 'Online', PRESENCIAL: 'Presencial', HIBRIDO: 'Híbrido' })[valor] ?? valor;

export const financiamento = (valor: string) =>
  ({
    PARTICULAR: 'Particular', CONVENIO: 'Convênio', SUS: 'SUS',
    FILANTROPICO: 'Filantrópico', SOCIAL: 'Social'
  })[valor] ?? valor;
