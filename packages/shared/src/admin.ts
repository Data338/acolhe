import { z } from 'zod';

/** F6 — verificacao de registro profissional e moderacao de avaliacoes. */
export const verificarRegistroSchema = z.object({
  status: z.enum(['ATIVO', 'SUSPENSO', 'CANCELADO']),
  evidenciaUrl: z.string().min(1).max(500)
});

export const moderarAvaliacaoSchema = z
  .object({
    status: z.enum(['APROVADO', 'REJEITADO']),
    motivoRejeicao: z.string().max(500).nullish()
  })
  .refine((v) => v.status !== 'REJEITADO' || Boolean(v.motivoRejeicao), {
    message: 'Rejeicao exige motivo (ck_avaliacao_rejeicao)',
    path: ['motivoRejeicao']
  });

export type VerificarRegistroInput = z.infer<typeof verificarRegistroSchema>;
export type ModerarAvaliacaoInput = z.infer<typeof moderarAvaliacaoSchema>;
