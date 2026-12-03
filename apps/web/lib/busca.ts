export type Pagina<T> = { total: number; pagina: number; porPagina: number; itens: T[] };

export type Profissional = {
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

export type ServicoSus = {
  id: string;
  razaoSocial: string;
  nomeFantasia: string | null;
  tipo: string;
  cnes: string;
  funcionamento24h: boolean;
  fonte: string;
  dataAtualizacao: string | null;
  cidade: string;
  uf: string;
};

export type ParametrosBusca = Record<string, string | string[] | undefined>;

export function texto(parametros: ParametrosBusca, chave: string): string {
  const valor = parametros[chave];
  return (Array.isArray(valor) ? valor[0] : valor)?.trim() ?? '';
}

export class ErroApi extends Error {
  constructor(public readonly status: number) {
    super(`API respondeu ${status}`);
    this.name = 'ErroApi';
  }
}

export async function consultarApi<T>(caminho: string, parametros: Record<string, string>): Promise<T> {
  const origem = process.env.ACOLHE_API_URL ?? 'http://127.0.0.1:3001';
  const consulta = new URLSearchParams();
  for (const [chave, valor] of Object.entries(parametros)) {
    if (valor) consulta.set(chave, valor);
  }
  const url = `${origem}${caminho}${consulta.size > 0 ? `?${consulta}` : ''}`;
  const resposta = await fetch(url, { cache: 'no-store', signal: AbortSignal.timeout(5000) });
  if (!resposta.ok) throw new ErroApi(resposta.status);
  return (await resposta.json()) as T;
}

export function urlBusca(atual: ParametrosBusca, mudancas: Record<string, string>): string {
  const consulta = new URLSearchParams();
  for (const [chave, valor] of Object.entries(atual)) {
    const item = Array.isArray(valor) ? valor[0] : valor;
    if (item) consulta.set(chave, item);
  }
  for (const [chave, valor] of Object.entries(mudancas)) {
    if (valor) consulta.set(chave, valor);
    else consulta.delete(chave);
  }
  return `/busca${consulta.size > 0 ? `?${consulta}` : ''}`;
}

export const preco = (centavos: number | null): string =>
  centavos === null
    ? 'Preço sob consulta'
    : `A partir de ${new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(centavos / 100)}`;

export const rotuloTipo = (tipo: string): string =>
  ({
    PSICOLOGO: 'Psicólogo(a)',
    PSIQUIATRA: 'Psiquiatra',
    MEDICO_OUTRO: 'Médico(a)',
    TERAPEUTA_OCUPACIONAL: 'Terapeuta ocupacional',
    ASSISTENTE_SOCIAL: 'Assistente social',
    ENFERMEIRO: 'Enfermeiro(a)',
    PSICANALISTA: 'Psicanalista',
    COUNSELOR: 'Counselor'
  })[tipo] ?? tipo.replaceAll('_', ' ').toLowerCase();
