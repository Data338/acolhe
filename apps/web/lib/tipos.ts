/** Shapes publicos da API (espelho de busca.service.ts e perfis.service.ts). */
export type Pagina<T> = { total: number; pagina: number; porPagina: number; itens: T[] };

export type ProfissionalBusca = {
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
};

export type OfertaPublica = {
  id: string;
  modalidade: string;
  financiamento: string;
  precoCentavos: number;
  cidade: string | null;
  uf: string | null;
};

export type PerfilProfissional = ProfissionalBusca & { ofertas: OfertaPublica[] };

export type Clinica = {
  id: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  tipo: string;
  natureza: string;
  cidade: string;
  uf: string;
  atendeSus: boolean;
  funcionamento24h: boolean;
};
