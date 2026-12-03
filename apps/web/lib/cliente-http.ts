export type Papel = 'PACIENTE' | 'PROFISSIONAL' | 'CLINICA' | 'ADMIN';

export type Sessao = {
  accessToken: string;
  expiraEm: string;
  usuario: { id: string; papel: Papel };
};

export class ErroHttp extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly corpo?: unknown
  ) {
    super(message);
    this.name = 'ErroHttp';
  }
}

export class ErroRede extends Error {
  constructor() {
    super('Sem conexão com o serviço. Verifique sua rede e tente novamente.');
    this.name = 'ErroRede';
  }
}

let sessao: Sessao | null = null;
let renovacao: Promise<boolean> | null = null;

export function definirSessao(nova: Sessao): void {
  sessao = nova;
}

export function limparSessao(): void {
  sessao = null;
}

export function sessaoAtual(): Sessao | null {
  return sessao;
}

async function corpoDaResposta(resposta: Response): Promise<unknown> {
  if (resposta.status === 204) return null;
  const texto = await resposta.text();
  if (!texto) return null;
  try {
    return JSON.parse(texto) as unknown;
  } catch {
    return texto;
  }
}

function mensagemDeErro(corpo: unknown, padrao: string): string {
  if (typeof corpo === 'object' && corpo !== null && 'message' in corpo) {
    const mensagem = (corpo as { message?: unknown }).message;
    if (typeof mensagem === 'string') return mensagem;
    if (Array.isArray(mensagem)) return mensagem.join(' ');
  }
  return padrao;
}

async function garantirSucesso(resposta: Response): Promise<unknown> {
  const corpo = await corpoDaResposta(resposta);
  if (!resposta.ok) {
    throw new ErroHttp(
      resposta.status,
      mensagemDeErro(corpo, 'Não foi possível concluir a solicitação.'),
      corpo
    );
  }
  return corpo;
}

async function chamada(caminho: string, opcoes: RequestInit): Promise<Response> {
  try {
    return await fetch(caminho, { ...opcoes, credentials: 'same-origin' });
  } catch (erro) {
    if (erro instanceof ErroHttp) throw erro;
    throw new ErroRede();
  }
}

async function executarRefresh(): Promise<boolean> {
  const resposta = await chamada('/api/auth/refresh', { method: 'POST' });
  if (!resposta.ok) {
    limparSessao();
    return false;
  }
  const nova = (await corpoDaResposta(resposta)) as Sessao;
  definirSessao(nova);
  return true;
}

/** Uma única renovação por vez, inclusive quando várias telas recebem 401 juntas. */
export function restaurarSessao(): Promise<boolean> {
  renovacao ??= executarRefresh().finally(() => {
    renovacao = null;
  });
  return renovacao;
}

function avisarSessaoExpirada(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('acolhe:sessao-expirada'));
  }
}

export async function requisicao<T>(caminho: string, opcoes: RequestInit = {}): Promise<T> {
  const montar = (): RequestInit => {
    const cabecalhos = new Headers(opcoes.headers);
    cabecalhos.set('accept', 'application/json');
    if (opcoes.body && !cabecalhos.has('content-type')) {
      cabecalhos.set('content-type', 'application/json');
    }
    if (sessao?.accessToken) cabecalhos.set('authorization', `Bearer ${sessao.accessToken}`);
    return { ...opcoes, headers: cabecalhos };
  };

  let resposta = await chamada(caminho, montar());
  if (resposta.status === 401) {
    const renovou = await restaurarSessao();
    if (!renovou) {
      avisarSessaoExpirada();
      throw new ErroHttp(401, 'Sua sessão expirou. Entre novamente.');
    }
    // Um único retry: um novo 401 é erro definitivo, nunca um loop de refresh.
    resposta = await chamada(caminho, montar());
  }
  return (await garantirSucesso(resposta)) as T;
}

export async function entrar(email: string, senha: string): Promise<Sessao> {
  const resposta = await chamada('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, senha }),
    headers: { 'content-type': 'application/json' }
  });
  const nova = (await garantirSucesso(resposta)) as Sessao;
  definirSessao(nova);
  return nova;
}

export async function sair(): Promise<void> {
  try {
    await chamada('/api/auth/sair', { method: 'POST' });
  } finally {
    limparSessao();
  }
}
