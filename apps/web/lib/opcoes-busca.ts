import type { OpcoesBusca } from '@acolhe/shared';

/** Fallback editorial: a Home continua utilizável mesmo se a API estiver fora. */
export const OPCOES_ESTATICAS: OpcoesBusca = {
  especialidades: ['Psicologia', 'Psiquiatria', 'Terapia Ocupacional', 'Fonoaudiologia', 'Serviço Social'],
  modalidades: ['PRESENCIAL', 'ONLINE'],
  cidades: [
    { nome: 'Maceió', uf: 'AL' },
    { nome: 'Arapiraca', uf: 'AL' },
    { nome: 'Palmas', uf: 'TO' }
  ]
};

/** Leitura somente no servidor; indisponibilidade da API não vira erro na Home. */
export async function obterOpcoesBusca(): Promise<OpcoesBusca> {
  const origem = process.env.ACOLHE_API_URL ?? 'http://127.0.0.1:3001';
  try {
    const resposta = await fetch(`${origem}/busca/opcoes`, {
      cache: 'no-store',
      signal: AbortSignal.timeout(2000)
    });
    if (!resposta.ok) return OPCOES_ESTATICAS;
    const corpo = (await resposta.json()) as Partial<OpcoesBusca>;
    if (!Array.isArray(corpo.especialidades) || !Array.isArray(corpo.modalidades) || !Array.isArray(corpo.cidades)) {
      return OPCOES_ESTATICAS;
    }
    return {
      especialidades: corpo.especialidades.length > 0 ? corpo.especialidades : OPCOES_ESTATICAS.especialidades,
      modalidades: corpo.modalidades.length > 0 ? corpo.modalidades : OPCOES_ESTATICAS.modalidades,
      cidades: corpo.cidades.length > 0 ? corpo.cidades : OPCOES_ESTATICAS.cidades
    };
  } catch {
    return OPCOES_ESTATICAS;
  }
}
