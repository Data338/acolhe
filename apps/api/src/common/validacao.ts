import { BadRequestException } from '@nestjs/common';

/**
 * Interface estrutural minima do Zod: evita depender dos parametros de
 * variancia de `ZodType` (Zod 4 torna `T` o Input quando o generico e parcial)
 * e mantem o corpo tipado no retorno.
 */
type SchemaSeguro<T> = {
  safeParse(dados: unknown):
    | { success: true; data: T }
    | {
        success: false;
        error: { issues: Array<{ path?: PropertyKey[]; message: string }> };
      };
};

/** Converte falha de schema Zod em 400 com os campos ofensores (sem ecoar valores). */
export function validarCorpo<T>(schema: SchemaSeguro<T>, corpo: unknown): T {
  const resultado = schema.safeParse(corpo ?? {});
  if (!resultado.success) {
    throw new BadRequestException({
      message: 'Dados invalidos',
      issues: resultado.error.issues.map((questao) => ({
        path: (questao.path ?? []).map(String).join('.'),
        message: questao.message
      }))
    });
  }
  return resultado.data;
}
