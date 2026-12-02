import { z } from 'zod';

const dataHora = z
  .string()
  .refine((v) => !Number.isNaN(Date.parse(v)), 'data/hora invalida')
  .optional();

/** F4 — marcos manuais. INICIO/TERCEIRA_SESSAO nascem de agendamento (trigger). */
export const marcoSchema = z.object({
  tipo: z.enum(['ALTA', 'ENCERRAMENTO']),
  data: dataHora
});

/** Avaliacao anonima por marco; a trigger valida elegibilidade e fixa o paciente. */
export const avaliacaoSchema = z.object({
  marcoId: z.string().uuid(),
  nota: z.number().int().min(1).max(5),
  comentarioPrivado: z.string().max(2000).nullish()
});

/** Aceite de teleatendimento: libera o agendamento ONLINE (trg_03). */
export const teleconsentimentoSchema = z.object({
  versaoTermo: z.string().min(1).max(50).default('termo-tele-v1')
});

export type MarcoInput = z.infer<typeof marcoSchema>;
export type AvaliacaoInput = z.infer<typeof avaliacaoSchema>;
export type TeleconsentimentoInput = z.infer<typeof teleconsentimentoSchema>;
