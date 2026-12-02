import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { LightMyRequestResponse } from 'fastify';
import { criarAplicacao, injetar, type AppTeste } from './apoiar';
import { semearFase6, type CenarioFase6 } from './seed';
import { env } from '../src/common/env';

describe('SUS, crise e administracao (e2e contra compose)', () => {
  let app: AppTeste;
  let cenario: CenarioFase6;
  let adminToken: string;
  let pacToken: string;
  const jwt = new JwtService({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } });

  const get = (url: string, token?: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'GET', url, headers: token ? { authorization: `Bearer ${token}` } : {} });
  const post = (url: string, payload: Record<string, unknown>, token?: string) =>
    injetar(app, {
      method: 'POST',
      url,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    });

  beforeAll(async () => {
    app = await criarAplicacao();
    cenario = await semearFase6();
    adminToken = await jwt.signAsync({ sub: cenario.adminUsuarioId, papel: 'ADMIN' });
    pacToken = await jwt.signAsync({ sub: cenario.usuarioPacienteId, papel: 'PACIENTE' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('diretorio SUS e publico, read-only e traz CNES', async () => {
    const resposta = await get('/sus/estabelecimentos?uf=SP');
    expect(resposta.statusCode).toBe(200);
    const lista = resposta.json<Array<{ id: string; cnes: string; atendeSus?: boolean }>>();
    const caps = lista.find((e) => e.id === cenario.estabelecimentoSusId);
    expect(caps).toBeTruthy();
    expect(caps?.cnes).toMatch(/^[0-9]{7}$/);

    const capsFiltrado = await get('/sus/caps?uf=SP');
    expect(capsFiltrado.json<Array<{ id: string }>>().some((e) => e.id === cenario.estabelecimentoSusId)).toBe(true);
  });

  it('orientacoes de crise nao dependem de login nem de banco', async () => {
    const resposta = await get('/crise/orientacoes');
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json<{ canais: Array<{ numero?: string }>; aviso: string }>();
    expect(corpo.canais.some((c) => c.numero === '188')).toBe(true);
    expect(corpo.canais.some((c) => c.numero === '192')).toBe(true);
    expect(corpo.aviso).toContain('nao garante resposta imediata');
  });

  it('registra encaminhamento de crise sem sessao', async () => {
    const resposta = await post('/crise/evento', { encaminhamento: 'CVV_188' });
    expect(resposta.statusCode).toBe(201);
    expect(resposta.json<{ id: string }>().id).toBeTruthy();
  });

  it('paciente nao acessa a area administrativa', async () => {
    expect((await get('/admin/registros', pacToken)).statusCode).toBe(403);
    expect((await get('/admin/auditoria', pacToken)).statusCode).toBe(403);
  });

  it('admin lista registros pendentes e verifica um registro', async () => {
    const pendentes = await get('/admin/registros?status=NAO_VERIFICADO', adminToken);
    expect(pendentes.statusCode).toBe(200);
    expect(
      pendentes.json<Array<{ id: string }>>().some((r) => r.id === cenario.registroNaoVerificadoId)
    ).toBe(true);

    const verificado = await post(
      `/admin/registros/${cenario.registroNaoVerificadoId}/verificar`,
      { status: 'ATIVO', evidenciaUrl: 'https://exemplo.test/evidencia-admin' },
      adminToken
    );
    expect(verificado.statusCode).toBe(201);
    expect(verificado.json<{ status: string }>().status).toBe('ATIVO');
  });

  it('admin modera avaliacao e exige motivo para rejeitar', async () => {
    const aprovada = await post(
      `/admin/avaliacoes/${cenario.avaliacaoPendenteId}/moderar`,
      { status: 'APROVADO' },
      adminToken
    );
    expect(aprovada.statusCode).toBe(201);
    expect(aprovada.json<{ status: string }>().status).toBe('APROVADO');

    const semMotivo = await post(
      `/admin/avaliacoes/${cenario.avaliacaoPendenteId}/moderar`,
      { status: 'REJEITADO' },
      adminToken
    );
    expect(semMotivo.statusCode).toBe(400);
  });

  it('auditoria e visivel apenas para admin', async () => {
    const resposta = await get('/admin/auditoria?limite=10', adminToken);
    expect(resposta.statusCode).toBe(200);
    expect(Array.isArray(resposta.json())).toBe(true);
  });
});
