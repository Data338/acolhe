import { randomUUID } from 'node:crypto';
import type { FastifyAdapter } from '@nestjs/platform-fastify';
import { FastifyAdapter as Adapter, type NestFastifyApplication } from '@nestjs/platform-fastify';
import { Test } from '@nestjs/testing';
import type { InjectOptions, LightMyRequestResponse } from 'fastify';
import { AppModule } from '../src/app.module';

export type AppTeste = NestFastifyApplication;

export async function criarAplicacao(): Promise<AppTeste> {
  // O adapter e instanciado aqui de proposito: mantem o mesmo tipo usado no main.ts.
  const adapter: FastifyAdapter = new Adapter({ logger: false });
  const modulo = await Test.createTestingModule({ imports: [AppModule] }).compile();
  const app = modulo.createNestApplication<NestFastifyApplication>(adapter);
  await app.init();
  await app.getHttpAdapter().getInstance().ready();
  return app;
}

export function injetar(app: AppTeste, opcoes: InjectOptions): Promise<LightMyRequestResponse> {
  return app.getHttpAdapter().getInstance().inject(opcoes);
}

export function inteiroAleatorio(tamanho: number): string {
  let saida = '';
  for (let i = 0; i < tamanho; i += 1) saida += String(Math.floor(Math.random() * 10));
  return saida;
}

export const cpfAleatorio = (): string => inteiroAleatorio(11);
export const emailAleatorio = (): string => `teste-${randomUUID()}@acolhe.test`;

export const SENHA_VALIDA = 'SenhaForte123';

export const CONSENTIMENTO = {
  finalidade: 'CADASTRO',
  baseLegal: 'CONSENTIMENTO',
  versaoTermo: 'termo-v1',
  aceito: true
} as const;

export type PayloadPaciente = {
  cpf: string;
  nome: string;
  email: string;
  celular: string;
  dataNascimento: string;
  senha: string;
  consentimento: typeof CONSENTIMENTO;
  responsavelLegal?: {
    nome: string;
    cpf: string;
    parentesco: string;
    consentimento: typeof CONSENTIMENTO;
  };
};

export function payloadPaciente(opcoes: { menor?: boolean; comResponsavel?: boolean } = {}): PayloadPaciente {
  const ano = new Date().getUTCFullYear();
  const dataNascimento = opcoes.menor ? `${ano - 10}-03-04` : `${ano - 30}-05-10`;
  const payload: PayloadPaciente = {
    cpf: cpfAleatorio(),
    nome: 'Paciente Teste',
    email: emailAleatorio(),
    celular: '11999999999',
    dataNascimento,
    senha: SENHA_VALIDA,
    consentimento: CONSENTIMENTO
  };
  if (opcoes.comResponsavel) {
    payload.responsavelLegal = {
      nome: 'Responsavel Teste',
      cpf: cpfAleatorio(),
      parentesco: 'MAE',
      consentimento: CONSENTIMENTO
    };
  }
  return payload;
}

export function cabecalhoSetCookie(resposta: LightMyRequestResponse): string {
  const bruto = resposta.headers['set-cookie'];
  const valor = Array.isArray(bruto) ? bruto[0] : bruto;
  return typeof valor === 'string' ? valor : '';
}

/** Extrai apenas o valor de `acolhe_rt` (sem atributos). */
export function cookieRefresh(resposta: LightMyRequestResponse): string {
  const cabecalho = cabecalhoSetCookie(resposta);
  const par = cabecalho.split(';')[0] ?? '';
  const posicao = par.indexOf('=');
  return posicao >= 0 ? par.slice(posicao + 1) : '';
}
