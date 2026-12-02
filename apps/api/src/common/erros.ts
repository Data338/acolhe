import { BadRequestException, ConflictException } from '@nestjs/common';

type ErroPostgres = { code?: string; constraint?: string; message?: string; cause?: unknown };

/** Drizzle 0.45 embrulha o erro do driver; a violacao real mora no `cause`. */
function codigoPostgres(erro: unknown): ErroPostgres {
  let atual = erro as ErroPostgres | undefined;
  for (let profundidade = 0; atual && profundidade < 5; profundidade += 1) {
    if (typeof atual.code === 'string') return atual;
    atual = atual.cause as ErroPostgres | undefined;
  }
  return {};
}

/** Traduz violacoes do DDL entregue em respostas HTTP estaveis. */
export function traduzirErroBanco(erro: unknown): never {
  const { code, constraint, message } = codigoPostgres(erro);
  if (code === '23505' || code === '23P01') {
    // 23P01 = violation da EXCLUDE ex_agendamento_sem_overbooking (F3).
    throw new ConflictException(`Registro duplicado${constraint ? ` (${constraint})` : ''}`);
  }
  if (code === 'P0001') {
    // RAISE EXCEPTION das triggers de negocio (oferta, elegibilidade, transicao).
    throw new BadRequestException({ message: 'Regra de negocio do banco', detalhe: message ?? null });
  }
  if (code === '23514' || code === '23502' || code === '22P02' || code === '42501') {
    throw new BadRequestException('Dados rejeitados pelas constraints do banco');
  }
  throw erro;
}
