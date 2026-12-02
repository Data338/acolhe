import { Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { AvaliacaoInput, MarcoInput, TeleconsentimentoInput } from '@acolhe/shared';
import { comIdentidade } from '../../db';
import { traduzirErroBanco } from '../../common/erros';

/**
 * F4 — vínculo, marcos, avaliação e aceite de teleatendimento.
 * Elegibilidade (3 sessões, alta com vínculo encerrado, titularidade) fica nas
 * triggers do DDL congelado: trg_11_valida_marco, trg_12_valida_avaliacao e
 * trg_03_valida_consentimento_tele. Aqui só entramos pelas colunas com GRANT.
 */
@Injectable()
export class VinculosService {
  async listar(usuarioId: string): Promise<Record<string, unknown>[]> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select v.id, v.paciente_id, v.profissional_id, v.inicio, v.fim, v.status,
               coalesce(
                 json_agg(json_build_object('id', m.id, 'tipo', m.tipo, 'data', m.data, 'origem', m.origem)
                          order by m.data) filter (where m.id is not null),
                 '[]'::json
               ) as marcos
        from vinculo_terapeutico v
        left join marco_terapeutico m on m.vinculo_id = v.id
        group by v.id
        order by v.inicio desc
      `);
      return r.rows;
    });
  }

  async registrarMarco(usuarioId: string, vinculoId: string, dados: MarcoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; tipo: string }>(sql`
        insert into marco_terapeutico (vinculo_id, tipo, origem, data)
        values (${vinculoId}::uuid, ${dados.tipo}::tipo_marco, 'MANUAL',
                coalesce(${dados.data ?? null}::timestamptz, now()))
        returning id, tipo, data
      `).catch(traduzirErroBanco);
      const marco = r.rows[0];
      if (!marco) throw new NotFoundException('Vinculo nao encontrado');

      // Avaliacao de alta exige vinculo ENCERRADO (fn_valida_avaliacao).
      if (dados.tipo === 'ALTA') {
        await tx.execute(
          sql`update vinculo_terapeutico set status = 'ENCERRADO' where id = ${vinculoId}::uuid`
        ).catch(traduzirErroBanco);
      }
      return marco;
    });
  }

  async avaliar(usuarioId: string, dados: AvaliacaoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; status: string; anonimo: boolean }>(sql`
        insert into avaliacao (marco_id, nota, comentario_privado)
        values (${dados.marcoId}::uuid, ${dados.nota}::smallint, ${dados.comentarioPrivado ?? null}::text)
        returning id, marco_id, nota, status, anonimo
      `).catch(traduzirErroBanco);
      return r.rows[0];
    });
  }

  async aceitarTele(usuarioId: string, dados: TeleconsentimentoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; versao_termo: string }>(sql`
        insert into consentimento_lgpd
          (titular_usuario_id, aceitante_usuario_id, finalidade, base_legal, versao_termo)
        select fn_current_usuario(), fn_current_usuario(),
               'TELEATENDIMENTO'::finalidade_consentimento, 'CONSENTIMENTO'::base_legal,
               ${dados.versaoTermo}::text
        returning id, versao_termo, aceito_em
      `).catch(traduzirErroBanco);
      return r.rows[0];
    });
  }

  async teleAtivos(usuarioId: string): Promise<Record<string, unknown>[]> {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, versao_termo, aceito_em from consentimento_lgpd
        where finalidade = 'TELEATENDIMENTO' and revogado_em is null
        order by aceito_em desc
      `);
      return r.rows;
    });
  }
}
