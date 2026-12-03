import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
  definirSessao,
  entrar,
  ErroHttp,
  ErroRede,
  limparSessao,
  requisicao,
  sessaoAtual,
  type Sessao
} from '@/lib/cliente-http';

const SESSAO_ANTIGA: Sessao = {
  accessToken: 'token-antigo',
  expiraEm: '2026-12-03T12:00:00.000Z',
  usuario: { id: 'u1', papel: 'PACIENTE' }
};
const SESSAO_NOVA: Sessao = { ...SESSAO_ANTIGA, accessToken: 'token-novo' };

const json = (corpo: unknown, status = 200) =>
  new Response(JSON.stringify(corpo), {
    status,
    headers: { 'content-type': 'application/json' }
  });

describe('cliente HTTP same-origin', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    limparSessao();
    localStorage.clear();
    sessionStorage.clear();
  });

  it('entra pelo BFF e mantém o access token somente em memória', async () => {
    const busca = vi.fn().mockResolvedValue(json(SESSAO_NOVA));
    vi.stubGlobal('fetch', busca);

    await expect(entrar('pessoa@exemplo.br', 'segredo')).resolves.toEqual(SESSAO_NOVA);
    expect(sessaoAtual()?.accessToken).toBe('token-novo');
    expect(localStorage.length).toBe(0);
    expect(sessionStorage.length).toBe(0);
    expect(busca).toHaveBeenCalledWith(
      '/api/auth/login',
      expect.objectContaining({ method: 'POST', credentials: 'same-origin' })
    );
  });

  it('renova uma vez após 401 e repete com o novo token', async () => {
    definirSessao(SESSAO_ANTIGA);
    const busca = vi
      .fn()
      .mockResolvedValueOnce(json({ message: 'expirado' }, 401))
      .mockResolvedValueOnce(json(SESSAO_NOVA))
      .mockResolvedValueOnce(json({ ok: true }));
    vi.stubGlobal('fetch', busca);

    await expect(requisicao<{ ok: boolean }>('/api/agendamentos')).resolves.toEqual({ ok: true });
    expect(busca).toHaveBeenCalledTimes(3);
    const ultima = busca.mock.calls[2][1] as RequestInit;
    expect(new Headers(ultima.headers).get('authorization')).toBe('Bearer token-novo');
  });

  it('não entra em loop quando o refresh também falha', async () => {
    definirSessao(SESSAO_ANTIGA);
    const busca = vi
      .fn()
      .mockResolvedValueOnce(json({ message: 'expirado' }, 401))
      .mockResolvedValueOnce(json({ message: 'sessão ausente' }, 401));
    vi.stubGlobal('fetch', busca);

    await expect(requisicao('/api/agendamentos')).rejects.toMatchObject<Partial<ErroHttp>>({
      status: 401
    });
    expect(busca).toHaveBeenCalledTimes(2);
    expect(sessaoAtual()).toBeNull();
  });

  it('compartilha um único refresh entre requisições simultâneas', async () => {
    definirSessao(SESSAO_ANTIGA);
    const busca = vi.fn((caminho: string, opcoes: RequestInit) => {
      if (caminho === '/api/auth/refresh') return Promise.resolve(json(SESSAO_NOVA));
      const token = new Headers(opcoes.headers).get('authorization');
      return Promise.resolve(token === 'Bearer token-antigo' ? json({}, 401) : json({ caminho }));
    });
    vi.stubGlobal('fetch', busca);

    await Promise.all([requisicao('/api/agendamentos'), requisicao('/api/vinculos')]);
    expect(busca.mock.calls.filter(([caminho]) => caminho === '/api/auth/refresh')).toHaveLength(1);
  });

  it('distingue falha de rede de erro HTTP', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    await expect(requisicao('/api/agendamentos')).rejects.toBeInstanceOf(ErroRede);
  });
});
