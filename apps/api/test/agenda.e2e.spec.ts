import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { JwtService } from '@nestjs/jwt';
import type { LightMyRequestResponse } from 'fastify';
import { criarAplicacao, injetar, type AppTeste } from './apoiar';
import { semearFase3, type CenarioFase3 } from './seed';
import { env } from '../src/common/env';

type Slot = { slot_inicio: string; slot_fim: string };
type Horario = { id: string };
type Agendamento = { id: string; status: string; preco_centavos?: number };

describe('agenda e agendamento (e2e contra compose)', () => {
  let app: AppTeste;
  let cenario: CenarioFase3;
  let profToken: string;
  let pacToken: string;
  let naoElegivelToken: string;
  let slotLivre: Slot;
  let agendamentoId: string;
  const jwt = new JwtService({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } });

  const get = (url: string): Promise<LightMyRequestResponse> => injetar(app, { method: 'GET', url });
  const post = (
    url: string,
    payload: Record<string, unknown>,
    token?: string
  ): Promise<LightMyRequestResponse> =>
    injetar(app, {
      method: 'POST',
      url,
      payload,
      headers: token ? { authorization: `Bearer ${token}` } : {}
    });

  const slots = async (): Promise<Slot[]> => {
    const resposta = await get(`/agenda/disponibilidade?profissionalId=${cenario.profissionalId}`);
    expect(resposta.statusCode).toBe(200);
    return resposta.json<Slot[]>();
  };

  beforeAll(async () => {
    app = await criarAplicacao();
    cenario = await semearFase3();
    profToken = await jwt.signAsync({ sub: cenario.usuarioProfissionalId, papel: 'PROFISSIONAL' });
    pacToken = await jwt.signAsync({ sub: cenario.usuarioPacienteId, papel: 'PACIENTE' });
    naoElegivelToken = await jwt.signAsync({ sub: cenario.usuarioNaoElegivelId, papel: 'PROFISSIONAL' });
  });

  afterAll(async () => {
    await app.close();
  });

  const horarioValido = () => ({
    // A view gera slots de current_date + 0..29; amanha sempre tem janela livre.
    diaSemana: new Date(Date.now() + 86_400_000).getUTCDay(),
    horaInicio: '08:00',
    horaFim: '12:00',
    duracaoMin: 60,
    timezone: 'America/Sao_Paulo'
  });

  it('exige access token para escrever na agenda', async () => {
    expect((await post('/agenda/horarios', horarioValido())).statusCode).toBe(401);
    expect((await post('/agendamentos', { ofertaId: cenario.ofertaId })).statusCode).toBe(401);
  });

  it('profissional cria horario e a view expoe os slots', async () => {
    const criado = await post('/agenda/horarios', horarioValido(), profToken);
    expect(criado.statusCode).toBe(201);
    expect(criado.json<Horario>().id).toBeTruthy();

    const disponiveis = await slots();
    expect(disponiveis.length).toBeGreaterThan(0);
    slotLivre = disponiveis[0];
  });

  it('profissional sem habilitacao nao publica agenda', async () => {
    expect((await post('/agenda/horarios', horarioValido(), naoElegivelToken)).statusCode).toBe(403);
  });

  it('paciente agenda slot livre e o banco congela oferta e preco', async () => {
    const resposta = await post(
      '/agendamentos',
      { ofertaId: cenario.ofertaId, inicio: slotLivre.slot_inicio, fim: slotLivre.slot_fim },
      pacToken
    );
    expect(resposta.statusCode).toBe(201);
    const corpo = resposta.json<Agendamento>();
    agendamentoId = corpo.id;
    expect(corpo.status).toBe('SOLICITADO');
    // trg_01_agendamento_oferta preenche o preco: nao veio do cliente.
    expect(corpo.preco_centavos).toBe(20000);
  });

  it('slot ocupado sai da view e a sobreposicao e rejeitada pelo banco', async () => {
    const depois = await slots();
    expect(depois.some((s) => s.slot_inicio === slotLivre.slot_inicio)).toBe(false);

    const conflito = await post(
      '/agendamentos',
      { ofertaId: cenario.ofertaId, inicio: slotLivre.slot_inicio, fim: slotLivre.slot_fim },
      pacToken
    );
    // EXCLUDE (23P01 -> 409) ou trg_05_sem_overbooking (P0001 -> 400).
    expect([400, 409]).toContain(conflito.statusCode);
  });

  it('excecao (bloqueio) retira o slot da disponibilidade', async () => {
    const livres = await slots();
    expect(livres.length).toBeGreaterThan(0);
    const alvo = livres[0];

    const bloqueio = await post(
      '/agenda/excecoes',
      { inicio: alvo.slot_inicio, fim: alvo.slot_fim, motivo: 'bloqueio de teste' },
      profToken
    );
    expect(bloqueio.statusCode).toBe(201);

    const depois = await slots();
    expect(depois.some((s) => s.slot_inicio === alvo.slot_inicio)).toBe(false);
  });

  it('transicao de status segue a trigger: so o profissional confirma', async () => {
    const pacienteConfirmando = await post(
      `/agendamentos/${agendamentoId}/status`,
      { status: 'CONFIRMADO' },
      pacToken
    );
    expect(pacienteConfirmando.statusCode).toBe(400);

    const confirmado = await post(
      `/agendamentos/${agendamentoId}/status`,
      { status: 'CONFIRMADO' },
      profToken
    );
    expect(confirmado.statusCode).toBe(200);
    expect(confirmado.json<Agendamento>().status).toBe('CONFIRMADO');

    const cancelado = await post(
      `/agendamentos/${agendamentoId}/status`,
      { status: 'CANCELADO' },
      pacToken
    );
    expect(cancelado.statusCode).toBe(200);
    expect(cancelado.json<Agendamento>().status).toBe('CANCELADO');
  });

  it('rejeita transicao fora do grafo permitido', async () => {
    const resposta = await post(
      `/agendamentos/${agendamentoId}/status`,
      { status: 'REALIZADO' },
      profToken
    );
    expect(resposta.statusCode).toBe(400);
  });

  it('leitura do agendamento respeita as partes e uuid invalido nao derruba', async () => {
    const doProfissional = await injetar(app, {
      method: 'GET',
      url: `/agendamentos/${agendamentoId}`,
      headers: { authorization: `Bearer ${profToken}` }
    });
    expect(doProfissional.statusCode).toBe(200);

    const invalido = await injetar(app, {
      method: 'GET',
      url: '/agendamentos/nao-e-uuid',
      headers: { authorization: `Bearer ${profToken}` }
    });
    expect([400, 404]).toContain(invalido.statusCode);
  });
});
