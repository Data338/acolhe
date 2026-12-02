import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { LightMyRequestResponse } from 'fastify';
import { criarAplicacao, injetar, type AppTeste } from './apoiar';
import { semearFase3, type CenarioFase3 } from './seed';
import { env } from '../src/common/env';

const RELATO = 'Hoje consegui dormir melhor e anotei como foi minha semana de acompanhamento.';

describe('acompanhamento longitudinal com IA stub (e2e contra compose)', () => {
  let app: AppTeste;
  let cenario: CenarioFase3;
  let profToken: string;
  let pacToken: string;
  let interacaoId: string;
  let resumoId: string;
  let consentimentoId: string;
  const jwt = new JwtService({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } });

  const post = (url: string, payload: Record<string, unknown>, token: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url, payload, headers: { authorization: `Bearer ${token}` } });
  const get = (url: string, token: string): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'GET', url, headers: { authorization: `Bearer ${token}` } });

  beforeAll(async () => {
    app = await criarAplicacao();
    cenario = await semearFase3();
    profToken = await jwt.signAsync({ sub: cenario.usuarioProfissionalId, papel: 'PROFISSIONAL' });
    pacToken = await jwt.signAsync({ sub: cenario.usuarioPacienteId, papel: 'PACIENTE' });
  });

  afterAll(async () => {
    await app.close();
  });

  it('paciente registra relato (conteudo fica cifrado por coluna)', async () => {
    const resposta = await post('/acompanhamento/interacoes', { texto: RELATO }, pacToken);
    expect(resposta.statusCode).toBe(201);
    interacaoId = resposta.json<{ id: string }>().id;
    expect(interacaoId).toBeTruthy();
  });

  it('gera resumo stub como RASCUNHO, sem inferencia clinica', async () => {
    const resposta = await post(`/acompanhamento/interacoes/${interacaoId}/resumos`, {}, pacToken);
    expect(resposta.statusCode).toBe(201);
    const corpo = resposta.json<{ id: string; status: string; versao: number }>();
    resumoId = corpo.id;
    expect(corpo.status).toBe('RASCUNHO');
    expect(corpo.versao).toBe(1);
  });

  it('titular lista o resumo com o conteudo decifrado', async () => {
    const resposta = await get('/acompanhamento/resumos', pacToken);
    expect(resposta.statusCode).toBe(200);
    const lista = resposta.json<Array<{ id: string; conteudo: string; modelo: string }>>();
    const resumo = lista.find((r) => r.id === resumoId);
    expect(resumo?.modelo).toBe('stub-local');
    expect(resumo?.conteudo).toContain('stub-local');
    expect(resumo?.conteudo).toContain(RELATO.slice(0, 40));
  });

  it('resumo RASCUNHO nao pode ser compartilhado', async () => {
    const resposta = await post(
      `/acompanhamento/resumos/${resumoId}/compartilhar`,
      { profissionalId: cenario.profissionalId, expiraEm: new Date(Date.now() + 86_400_000).toISOString() },
      pacToken
    );
    expect(resposta.statusCode).toBe(400);
  });

  it('paciente aprova o resumo e nao consegue reabrir', async () => {
    const aprovado = await post(`/acompanhamento/resumos/${resumoId}/status`, { status: 'APROVADO' }, pacToken);
    expect(aprovado.statusCode).toBe(201);
    const corpo = aprovado.json<{ status: string; aprovado_em: string | null }>();
    expect(corpo.status).toBe('APROVADO');
    expect(corpo.aprovado_em).not.toBeNull();

    const reabrir = await post(`/acompanhamento/resumos/${resumoId}/status`, { status: 'REJEITADO' }, pacToken);
    expect(reabrir.statusCode).toBe(400);
  });

  it('compartilha o resumo aprovado com o profissional', async () => {
    const resposta = await post(
      `/acompanhamento/resumos/${resumoId}/compartilhar`,
      { profissionalId: cenario.profissionalId, expiraEm: new Date(Date.now() + 86_400_000).toISOString() },
      pacToken
    );
    expect(resposta.statusCode).toBe(201);
    consentimentoId = resposta.json<{ id: string }>().id;

    const compartilhados = await get('/acompanhamento/profissional/compartilhados', profToken);
    expect(compartilhados.statusCode).toBe(200);
    expect(compartilhados.json<Array<{ resumo_id: string }>>().some((c) => c.resumo_id === resumoId)).toBe(true);
  });

  it('profissional le o conteudo pela funcao auditada', async () => {
    const resposta = await get(`/acompanhamento/profissional/resumos/${resumoId}`, profToken);
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json<{ conteudo: string; keyVersion: number }>();
    expect(corpo.conteudo).toContain('stub-local');
    expect(corpo.keyVersion).toBe(1);
  });

  it('revogado o consentimento, a leitura falha fechada', async () => {
    const revogacao = await post(`/acompanhamento/compartilhamentos/${consentimentoId}/revogar`, {}, pacToken);
    expect(revogacao.statusCode).toBe(201);

    const leitura = await get(`/acompanhamento/profissional/resumos/${resumoId}`, profToken);
    expect(leitura.statusCode).toBe(400);
  });
});
