import { Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { AgendamentoInput, TransicaoAgendamentoInput } from '@acolhe/shared';
import { comIdentidade } from '../../db';
import { traduzirErroBanco } from '../../common/erros';

export type Agendamento = {
  id: string;
  status: string;
  inicio?: string;
  fim?: string;
  preco_centavos?: number;
};

/**
 * F3 — agendamento. O DDL congelado e a regra: o INSERT so lista as colunas
 * concedidas (GRANT por coluna, db/acolhe.sql:1613-1617) e profissional,
 * modalidade, financiamento e preco sao preenchidos por trg_01_agendamento_oferta.
 * Overbooking (EXCLUDE + trg_05) e transicao de status (trg_06) NAO sao
 * revalidados aqui: o erro do banco vira 409/400 via traduzirErroBanco.
 */
@Injectable()
export class AgendamentoService {
  async criar(usuarioId: string, dados: AgendamentoInput): Promise<Agendamento> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Agendamento>(sql`
        insert into agendamento
          (paciente_id, oferta_id, inicio, fim, consentimento_id, contrato_aceito_em, contrato_versao)
        select fn_current_paciente(), ${dados.ofertaId}::uuid,
               ${dados.inicio}::timestamptz, ${dados.fim}::timestamptz,
               ${dados.consentimentoId ?? null}::uuid,
               ${dados.contratoAceitoEm ?? null}::timestamptz,
               ${dados.contratoVersao ?? null}::text
        returning id, status, inicio, fim, preco_centavos
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Paciente nao encontrado para este usuario');
      return linha;
    });
  }

  async transicionar(
    usuarioId: string,
    id: string,
    dados: TransicaoAgendamentoInput
  ): Promise<Agendamento> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Agendamento>(sql`
        update agendamento set status = ${dados.status}::status_agendamento
        where id = ${id}::uuid
        returning id, status
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      // RLS: agendamento de terceiros nem aparece para este usuario.
      if (!linha) throw new NotFoundException('Agendamento nao encontrado');
      return linha;
    });
  }

  /** Lista do proprio usuario (paciente ou profissional), via RLS p_agendamento_partes. */
  async listar(usuarioId: string): Promise<Record<string, unknown>[]> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, paciente_id, profissional_id, oferta_id, modalidade, financiamento,
               inicio, fim, status, preco_centavos, criado_em
        from agendamento
        order by inicio desc
        limit 50
      `);
      return r.rows;
    });
  }

  async obter(usuarioId: string, id: string): Promise<Record<string, unknown>> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, paciente_id, profissional_id, oferta_id, modalidade, financiamento,
               inicio, fim, status, preco_centavos, criado_em
        from agendamento where id = ${id}::uuid
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Agendamento nao encontrado');
      return linha;
    });
  }
}
