import { z } from 'zod';
import { STATUS_AGENDAMENTO } from './enums';

/**
 * F3 — agenda e agendamento (RF007/RF008).
 * Datas chegam como string ISO: o Postgres converte para timestamptz e a
 * constraint EXCLUDE + triggers do DDL congelado continuam sendo a regra.
 */
const dataHora = z
  .string()
  .refine((valor) => !Number.isNaN(Date.parse(valor)), 'data/hora invalida (use ISO 8601)');

const data = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'data invalida (use AAAA-MM-DD)');

const hora = z.string().regex(/^\d{2}:\d{2}(:\d{2})?$/, 'hora invalida (use HH:MM)');

// Base separada: no Zod 4 `.partial()` nao funciona sobre objeto com refine.
const horarioBase = z.object({
  diaSemana: z.number().int().min(0).max(6),
  horaInicio: hora,
  horaFim: hora,
  duracaoMin: z.number().int().positive(),
  estabelecimentoId: z.string().uuid().nullish(),
  timezone: z.string().min(1).default('America/Sao_Paulo'),
  vigenciaInicio: data.optional(),
  vigenciaFim: data.nullish()
});

export const horarioSchema = horarioBase.refine((v) => v.horaFim > v.horaInicio, {
  message: 'horaFim precisa ser maior que horaInicio',
  path: ['horaFim']
});

export const horarioAtualizacaoSchema = horarioBase.partial();

export const excecaoSchema = z
  .object({
    inicio: dataHora,
    fim: dataHora,
    motivo: z.string().max(500).nullish()
  })
  .refine((v) => Date.parse(v.fim) > Date.parse(v.inicio), {
    message: 'fim precisa ser maior que inicio',
    path: ['fim']
  });

export const agendamentoSchema = z
  .object({
    ofertaId: z.string().uuid(),
    inicio: dataHora,
    fim: dataHora,
    // Exigidos pelo DDL apenas quando a oferta for ONLINE (ck_agendamento_online).
    consentimentoId: z.string().uuid().nullish(),
    contratoAceitoEm: dataHora.nullish(),
    contratoVersao: z.string().max(60).nullish()
  })
  .refine((v) => Date.parse(v.fim) > Date.parse(v.inicio), {
    message: 'fim precisa ser maior que inicio',
    path: ['fim']
  });

// SOLICITADO e o estado inicial; as transicoes validas sao decididas pela
// trigger fn_valida_transicao_agendamento, nao pela aplicacao.
export const transicaoAgendamentoSchema = z.object({
  status: z.enum(STATUS_AGENDAMENTO)
});

export type HorarioInput = z.infer<typeof horarioSchema>;
export type HorarioAtualizacaoInput = z.infer<typeof horarioAtualizacaoSchema>;
export type ExcecaoInput = z.infer<typeof excecaoSchema>;
export type AgendamentoInput = z.infer<typeof agendamentoSchema>;
export type TransicaoAgendamentoInput = z.infer<typeof transicaoAgendamentoSchema>;
