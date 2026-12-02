import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LightMyRequestResponse } from 'fastify';
import {
  cabecalhoSetCookie,
  cookieRefresh,
  criarAplicacao,
  injetar,
  payloadPaciente,
  type AppTeste
} from './apoiar';

type Sessao = { accessToken: string; expiraEm: string; usuario: { id: string; papel: string } };

describe('auth (e2e contra compose)', () => {
  let app: AppTeste;
  const conta = { email: '', senha: '' };

  beforeAll(async () => {
    app = await criarAplicacao();
    const payload = payloadPaciente();
    const cadastro = await injetar(app, { method: 'POST', url: '/paciente', payload });
    if (cadastro.statusCode !== 201) {
      throw new Error(`pre-condicao falhou: cadastro ${cadastro.statusCode} ${cadastro.body}`);
    }
    conta.email = payload.email;
    conta.senha = payload.senha;
  });

  afterAll(async () => {
    await app.close();
  });

  const login = (): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url: '/auth/login', payload: { ...conta } });

  const refresh = (token: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url: '/auth/refresh', headers: { cookie: `acolhe_rt=${token}` } });

  it('login devolve access token e refresh apenas em cookie httpOnly', async () => {
    const resposta = await login();
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json<Sessao>();
    expect(typeof corpo.accessToken).toBe('string');
    expect(corpo.usuario.papel).toBe('PACIENTE');
    expect(Object.keys(corpo)).not.toContain('refreshToken');

    const cabecalho = cabecalhoSetCookie(resposta);
    expect(cabecalho).toContain('HttpOnly');
    expect(cabecalho).toContain('SameSite=Strict');
    expect(cabecalho).toContain('Path=/auth');
    expect(cookieRefresh(resposta)).not.toBe('');
  });

  it('senha errada responde 401 sem emitir sessao', async () => {
    const resposta = await injetar(app, {
      method: 'POST',
      url: '/auth/login',
      payload: { email: conta.email, senha: 'senha-errada-000' }
    });
    expect(resposta.statusCode).toBe(401);
    expect(cabecalhoSetCookie(resposta)).toBe('');
  });

  it('refresh rotaciona o cookie e o token novo continua valido', async () => {
    const primeira = cookieRefresh(await login());
    const rotacao = await refresh(primeira);
    expect(rotacao.statusCode).toBe(200);
    const segunda = cookieRefresh(rotacao);
    expect(segunda).not.toBe(primeira);

    const terceira = await refresh(segunda);
    expect(terceira.statusCode).toBe(200);
    expect(cookieRefresh(terceira)).not.toBe(segunda);
  });

  it('reuso de refresh revoga a familia inteira', async () => {
    const antigo = cookieRefresh(await login());
    const rotacao = await refresh(antigo);
    expect(rotacao.statusCode).toBe(200);
    const atual = cookieRefresh(rotacao);

    const reuso = await refresh(antigo);
    expect(reuso.statusCode).toBe(401);

    // O token que era valido tambem cai: a familia foi revogada no mesmo commit.
    const depoisDoReuso = await refresh(atual);
    expect(depoisDoReuso.statusCode).toBe(401);
  });

  it('logout revoga a sessao corrente', async () => {
    const token = cookieRefresh(await login());
    const saida = await injetar(app, {
      method: 'POST',
      url: '/auth/logout',
      headers: { cookie: `acolhe_rt=${token}` }
    });
    expect(saida.statusCode).toBe(204);
    expect(cabecalhoSetCookie(saida)).toContain('Max-Age=0');

    const apos = await refresh(token);
    expect(apos.statusCode).toBe(401);
  });
});
