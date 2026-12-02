import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { LightMyRequestResponse } from 'fastify';
import { criarAplicacao, injetar, type AppTeste } from './apoiar';
import { semearFase4, type CenarioFase4 } from './seed';
import { env } from '../src/common/env';

type Marco = { id: string; tipo: string };
type Vinculo = { id: string; status: string; marcos: Marco[] };

describe('vinculo, marcos, avaliacao e teleatendimento (e2e contra compose)', () => {
  let app: AppTeste;
  let cenario: CenarioFase4;
  let profToken: string;
  let pacToken: string;
  let vinculoId: string;
  let marcoTerceira: string;
  let marcoInicio: string;
  let marcoAlta: string;
  const jwt = new JwtService({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } });

  const post = (url: string, payload: Record<string, unknown>, token: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url, payload, headers: { authorization: `Bearer ${token}` } });
  const get = (url: string, token: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'GET', url, headers: { authorization: `Bearer ${token}` } });

  beforeAll(async () => {
    app = await criarAplicacao();
    cenario = await semearFase4();
    profToken = await jwt.signAsync({ sub: cenario.usuarioProfissionalId, papel: 'PROFISSIONAL' });
    pacToken = await jwt.signAsync({ sub: cenario.usuarioPacienteId, papel: 'PACIENTE' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('profissional declara as 3 sessoes realizadas', async () => {
    for (const id of cenario.agendamentosPassados) {
      const resposta = await post(`/agendamentos/${id}/status`, { status: 'REALIZADO' }, profToken);
      expect(resposta.statusCode).toBe(200);
    }
  });

  it('banco deriva vinculo e marcos (INICIO e TERCEIRA_SESSAO)', async () => {
    const resposta = await get('/vinculos', pacToken);
    expect(resposta.statusCode).toBe(200);
    const vinculos = resposta.json<Vinculo[]>();
    expect(vinculos.length).toBe(1);
    vinculoId = vinculos[0].id;
    const tipos = vinculos[0].marcos.map((m) => m.tipo);
    expect(tipos).toContain('INICIO');
    expect(tipos).toContain('TERCEIRA_SESSAO');
    marcoTerceira = vinculos[0].marcos.find((m) => m.tipo === 'TERCEIRA_SESSAO')!.id;
    marcoInicio = vinculos[0].marcos.find((m) => m.tipo === 'INICIO')!.id;
  });

  it('paciente avalia a terceira sessao: anonima e pendente de moderacao', async () => {
    const resposta = await post('/avaliacoes', { marcoId: marcoTerceira, nota: 5 }, pacToken);
    expect(resposta.statusCode).toBe(201);
    const corpo = resposta.json<{ status: string; anonimo: boolean }>();
    expect(corpo.status).toBe('PENDENTE');
    expect(corpo.anonimo).toBe(true);
  });

  it('marco INICIO nao e elegivel para avaliacao', async () => {
    expect((await post('/avaliacoes', { marcoId: marcoInicio, nota: 4 }, pacToken)).statusCode).toBe(400);
  });

  it('segunda avaliacao no mesmo marco e recusada', async () => {
    const resposta = await post('/avaliacoes', { marcoId: marcoTerceira, nota: 3 }, pacToken);
    expect([400, 409]).toContain(resposta.statusCode);
  });

  it('paciente nao pode registrar alta/encerramento', async () => {
    const resposta = await post(`/vinculos/${vinculoId}/marcos`, { tipo: 'ENCERRAMENTO' }, pacToken);
    expect(resposta.statusCode).toBe(400);
  });

  it('profissional registra ALTA, vinculo e encerrado e a alta pode ser avaliada', async () => {
    const alta = await post(`/vinculos/${vinculoId}/marcos`, { tipo: 'ALTA' }, profToken);
    expect(alta.statusCode).toBe(201);
    marcoAlta = alta.json<Marco>().id;

    const vinculos = (await get('/vinculos', pacToken)).json<Vinculo[]>();
    expect(vinculos[0].status).toBe('ENCERRADO');

    const avaliacao = await post('/avaliacoes', { marcoId: marcoAlta, nota: 4 }, pacToken);
    expect(avaliacao.statusCode).toBe(201);
  });

  it('aceite de teleatendimento e listado', async () => {
    const aceite = await post('/consentimentos/teleatendimento', { versaoTermo: 'termo-tele-v1' }, pacToken);
    expect(aceite.statusCode).toBe(201);
    const consentimentoId = aceite.json<{ id: string }>().id;

    const lista = await get('/consentimentos/teleatendimento', pacToken);
    expect(lista.statusCode).toBe(200);
    expect(lista.json<Array<{ id: string }>>().some((c) => c.id === consentimentoId)).toBe(true);
  });

  it('agendamento ONLINE exige aceite; com aceite passa', async () => {
    const inicio = new Date(Date.now() + 7 * 86_400_000).toISOString();
    const fim = new Date(Date.now() + 7 * 86_400_000 + 50 * 60_000).toISOString();

    const semAceite = await post('/agendamentos', { ofertaId: cenario.ofertaOnlineId, inicio, fim }, pacToken);
    expect(semAceite.statusCode).toBe(400);

    const aceite = await post('/consentimentos/teleatendimento', { versaoTermo: 'termo-tele-v1' }, pacToken);
    const consentimentoId = aceite.json<{ id: string }>().id;

    const comAceite = await post(
      '/agendamentos',
      {
        ofertaId: cenario.ofertaOnlineId,
        inicio,
        fim,
        consentimentoId,
        contratoAceitoEm: new Date().toISOString(),
        contratoVersao: 'termo-tele-v1'
      },
      pacToken
    );
    expect(comAceite.statusCode).toBe(201);
  });
});
