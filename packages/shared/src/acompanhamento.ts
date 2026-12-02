import { z } from 'zod';

/** F5 — acompanhamento longitudinal (RF012/RF013). */
export const interacaoSchema = z.object({
  texto: z.string().min(1).max(10000)
});

export const statusResumoSchema = z.object({
  status: z.enum(['APROVADO', 'REJEITADO'])
});

export const compartilharResumoSchema = z.object({
  profissionalId: z.string().uuid(),
  expiraEm: z.string().refine((v) => !Number.isNaN(Date.parse(v)), 'data/hora invalida')
});

export type InteracaoInput = z.infer<typeof interacaoSchema>;
export type StatusResumoInput = z.infer<typeof statusResumoSchema>;
export type CompartilharResumoInput = z.infer<typeof compartilharResumoSchema>;
