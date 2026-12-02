/** Acesso a API do Acolhe. Usado por client components: a var precisa ser PUBLIC. */
export const API_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:3001';

export class ErroApi extends Error {
  constructor(
    public readonly status: number,
    mensagem: string
  ) {
    super(mensagem);
    this.name = 'ErroApi';
  }
}

export async function buscarJson<T>(caminho: string, init?: RequestInit): Promise<T> {
  const resposta = await fetch(`${API_URL}${caminho}`, {
    ...init,
    headers: { 'content-type': 'application/json', ...init?.headers },
    cache: 'no-store'
  });
  if (!resposta.ok) {
    const corpo = (await resposta.json().catch(() => null)) as { message?: string } | null;
    throw new ErroApi(resposta.status, corpo?.message ?? `Falha na API (${resposta.status})`);
  }
  return (await resposta.json()) as T;
}

export function queryString(params: Record<string, string | number | null | undefined>): string {
  const qs = new URLSearchParams();
  for (const [chave, valor] of Object.entries(params)) {
    if (valor === undefined || valor === null || valor === '') continue;
    qs.set(chave, String(valor));
  }
  const texto = qs.toString();
  return texto ? `?${texto}` : '';
}

export function formatarCentavos(valor: number | null | undefined): string {
  if (valor === null || valor === undefined) return 'Sob consulta';
  return (valor / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}
