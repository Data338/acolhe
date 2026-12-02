import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { ExcecaoInput, HorarioAtualizacaoInput, HorarioInput } from '@acolhe/shared';
import { comIdentidade, db, type Transacao } from '../../db';
import { traduzirErroBanco } from '../../common/erros';

type Horario = { id: string };
type Slot = {
  profissional_id: string;
  estabelecimento_id: string | null;
  slot_inicio: string;
  slot_fim: string;
};

/**
 * F3 — agenda do profissional. `fn_current_profissional()` resolve o dono a
 * partir do SET LOCAL app.usuario_id, entao o WITH CHECK da RLS e a regra de
 * elegibilidade ficam no mesmo caminho do banco (sem id vindo do cliente).
 */
@Injectable()
export class AgendaService {
  async criarHorario(usuarioId: string, dados: HorarioInput): Promise<Horario> {
    return comIdentidade(usuarioId, async (tx) => {
      await this.exigirElegivel(tx);
      const r = await tx.execute<Horario>(sql`
        insert into horario_disponibilidade
          (profissional_id, estabelecimento_id, dia_semana, hora_inicio, hora_fim,
           duracao_min, timezone, vigencia_inicio, vigencia_fim)
        select fn_current_profissional(), ${dados.estabelecimentoId ?? null}::uuid,
               ${dados.diaSemana}::smallint, ${dados.horaInicio}::time, ${dados.horaFim}::time,
               ${dados.duracaoMin}::integer, ${dados.timezone}::text,
               coalesce(${dados.vigenciaInicio ?? null}::date, current_date),
               ${dados.vigenciaFim ?? null}::date
        returning id
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Profissional nao encontrado para este usuario');
      return linha;
    });
  }

  async atualizarHorario(
    usuarioId: string,
    id: string,
    dados: HorarioAtualizacaoInput
  ): Promise<Horario> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Horario>(sql`
        update horario_disponibilidade set
          dia_semana = coalesce(${dados.diaSemana ?? null}::smallint, dia_semana),
          hora_inicio = coalesce(${dados.horaInicio ?? null}::time, hora_inicio),
          hora_fim = coalesce(${dados.horaFim ?? null}::time, hora_fim),
          duracao_min = coalesce(${dados.duracaoMin ?? null}::integer, duracao_min),
          timezone = coalesce(${dados.timezone ?? null}::text, timezone),
          vigencia_inicio = coalesce(${dados.vigenciaInicio ?? null}::date, vigencia_inicio),
          vigencia_fim = coalesce(${dados.vigenciaFim ?? null}::date, vigencia_fim)
        where id = ${id}::uuid
        returning id
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      // RLS esconde horario de outro profissional: inexistente para este usuario.
      if (!linha) throw new NotFoundException('Horario nao encontrado');
      return linha;
    });
  }

  async removerHorario(usuarioId: string, id: string): Promise<Horario> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Horario>(
        sql`delete from horario_disponibilidade where id = ${id}::uuid returning id`
      ).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Horario nao encontrado');
      return linha;
    });
  }

  async criarExcecao(usuarioId: string, dados: ExcecaoInput): Promise<Horario> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Horario>(sql`
        insert into horario_excecao (profissional_id, inicio, fim, motivo)
        select fn_current_profissional(), ${dados.inicio}::timestamptz,
               ${dados.fim}::timestamptz, ${dados.motivo ?? null}::text
        returning id
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Profissional nao encontrado para este usuario');
      return linha;
    });
  }

  async removerExcecao(usuarioId: string, id: string): Promise<Horario> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Horario>(
        sql`delete from horario_excecao where id = ${id}::uuid returning id`
      ).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Excecao nao encontrada');
      return linha;
    });
  }

  /** Identidade do usuario logado para os paineis (profissional e/ou paciente). */
  async me(usuarioId: string): Promise<{ profissional_id: string | null; paciente_id: string | null }> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ profissional_id: string | null; paciente_id: string | null }>(
        sql`select fn_current_profissional() as profissional_id, fn_current_paciente() as paciente_id`
      );
      return r.rows[0] ?? { profissional_id: null, paciente_id: null };
    });
  }

  /** Horarios do proprio profissional (RLS restringe ao titular). */
  async meusHorarios(usuarioId: string): Promise<Record<string, unknown>[]> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, profissional_id, estabelecimento_id, dia_semana, hora_inicio, hora_fim,
               duracao_min, timezone, vigencia_inicio, vigencia_fim
        from horario_disponibilidade
        order by dia_semana, hora_inicio
      `);
      return r.rows;
    });
  }

  async minhasExcecoes(usuarioId: string): Promise<Record<string, unknown>[]> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, profissional_id, inicio, fim, motivo
        from horario_excecao where fim > now() order by inicio
      `);
      return r.rows;
    });
  }

  /** Leitura publica: a view ja exclui slots ocupados e cobertos por excecao. */
  async disponibilidade(profissionalId: string, limite: number): Promise<Slot[]> {
    const r = await db.execute<Slot>(sql`
      select profissional_id, estabelecimento_id, slot_inicio, slot_fim
      from vw_agenda_disponivel
      where profissional_id = ${profissionalId}::uuid
      order by slot_inicio
      limit ${limite}
    `);
    return r.rows;
  }

  private async exigirElegivel(tx: Transacao): Promise<void> {
    const r = await tx.execute<{ ok: boolean | null }>(
      sql`select fn_profissional_elegivel(fn_current_profissional()) as ok`
    );
    if (r.rows[0]?.ok !== true) {
      throw new ForbiddenException('Profissional sem perfil ativo e habilitacao compativel');
    }
  }
}
