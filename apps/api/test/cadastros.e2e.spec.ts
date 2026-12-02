import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { eq } from 'drizzle-orm';
import type { LightMyRequestResponse } from 'fastify';
import { comIdentidade } from '../src/db';
import { consentimentoLgpd, paciente, responsavelLegal } from '../src/db/schema';
import {
  CONSENTIMENTO,
  cpfAleatorio,
  criarAplicacao,
  emailAleatorio,
  injetar,
  payloadPaciente,
  SENHA_VALIDA,
  type AppTeste,
  type PayloadPaciente
} from './apoiar';

type Criado = { id: string; usuarioId: string };

describe('cadastros (e2e contra compose)', () => {
  let app: AppTeste;

  beforeAll(async () => {
    app = await criarAplicacao();
  });

  afterAll(async () => {
    await app.close();
  });

  const cadastrarPaciente = (payload: PayloadPaciente): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url: '/paciente', payload });

  const cadastrarProfissional = (payload: Record<string, unknown>): Promise<LightMyRequestResponse> =>
    injetar(app, { method: 'POST', url: '/profissional', payload });

  const payloadProfissional = (registro: Record<string, unknown>) => ({
    email: emailAleatorio(),
    senha: SENHA_VALIDA,
    tipo: 'PSICOLOGO',
    nomePublico: 'Psicologa Teste',
    registro,
    consentimento: CONSENTIMENTO
  });

  it('menor de 18 sem responsavel legal responde 400', async () => {
    const resposta = await cadastrarPaciente(payloadPaciente({ menor: true }));
    expect(resposta.statusCode).toBe(400);
    const corpo = resposta.json<{ issues: Array<{ path: string }> }>();
    expect(corpo.issues.some((questao) => questao.path === 'responsavelLegal')).toBe(true);
  });

  it('CRP malformado responde 400 antes de tocar o banco', async () => {
    const resposta = await cadastrarProfissional(
      payloadProfissional({ tipoConselho: 'CRP', numero: '12/123', uf: 'SP' })
    );
    expect(resposta.statusCode).toBe(400);
    const corpo = resposta.json<{ issues: Array<{ path: string }> }>();
    expect(corpo.issues.some((questao) => questao.path === 'registro.numero')).toBe(true);
  });

  it('conselho incompativel com a profissao responde 400', async () => {
    const resposta = await cadastrarProfissional(
      payloadProfissional({ tipoConselho: 'CRM', numero: '123456', uf: 'SP' })
    );
    expect(resposta.statusCode).toBe(400);
  });

  it('cadastro de paciente grava usuario, paciente e consentimento', async () => {
    const payload = payloadPaciente();
    const resposta = await cadastrarPaciente(payload);
    expect(resposta.statusCode).toBe(201);
    const criado = resposta.json<Criado>();
    expect(criado.usuarioId).toMatch(/^[0-9a-f-]{36}$/);

    const gravado = await comIdentidade(criado.usuarioId, async (tx) => ({
      pacientes: await tx
        .select({ id: paciente.id, cpf: paciente.cpf })
        .from(paciente)
        .where(eq(paciente.usuarioId, criado.usuarioId)),
      consentimentos: await tx
        .select({ id: consentimentoLgpd.id })
        .from(consentimentoLgpd)
        .where(eq(consentimentoLgpd.aceitanteUsuarioId, criado.usuarioId))
    }));

    expect(gravado.pacientes).toHaveLength(1);
    expect(gravado.pacientes[0]?.cpf).toBe(payload.cpf);
    expect(gravado.consentimentos.length).toBeGreaterThanOrEqual(1);
  });

  it('cadastro de menor com responsavel grava responsavel_legal', async () => {
    const payload = payloadPaciente({ menor: true, comResponsavel: true });
    const resposta = await cadastrarPaciente(payload);
    expect(resposta.statusCode).toBe(201);
    const criado = resposta.json<Criado>();

    const responsaveis = await comIdentidade(criado.usuarioId, (tx) =>
      tx
        .select({ parentesco: responsavelLegal.parentesco })
        .from(responsavelLegal)
        .where(eq(responsavelLegal.pacienteId, criado.id))
    );
    expect(responsaveis).toHaveLength(1);
    expect(responsaveis[0]?.parentesco).toBe('MAE');
  });

  it('cpf duplicado responde 409', async () => {
    const primeiro = payloadPaciente();
    expect((await cadastrarPaciente(primeiro)).statusCode).toBe(201);
    const segundo = { ...payloadPaciente(), cpf: primeiro.cpf };
    expect((await cadastrarPaciente(segundo)).statusCode).toBe(409);
  });

  it('cadastro de profissional valido cria registro com status inicial', async () => {
    const resposta = await cadastrarProfissional(
      payloadProfissional({ tipoConselho: 'CRP', numero: `${cpfAleatorio().slice(0, 2)}/${cpfAleatorio().slice(0, 5)}`, uf: 'SP' })
    );
    expect(resposta.statusCode).toBe(201);
  });
});
