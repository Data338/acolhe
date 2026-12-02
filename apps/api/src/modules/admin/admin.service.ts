import { ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import type { ModerarAvaliacaoInput, VerificarRegistroInput } from '@acolhe/shared';
import { comRoleAdmin } from '../../db/admin';
import { traduzirErroBanco } from '../../common/erros';
import type { Identidade } from '../../common/autenticacao';

/** Admin exige papel ADMIN no token E role propria no banco (nunca acolhe_app). */
export function exigirAdmin(usuario: Identidade): void {
  if (usuario.papel !== 'ADMIN') throw new ForbiddenException('Acesso restrito a administradores');
}

@Injectable()
export class AdminService {
  async registros(status?: string) {
    return comRoleAdmin(async (client) => {
      const { rows } = await client.query(
        `SELECT r.id, r.profissional_id AS "profissionalId", p.nome_publico AS "nomePublico",
                r.tipo_conselho AS "tipoConselho", r.numero, r.uf, r.rqe, r.status,
                r.verificado_em AS "verificadoEm", r.evidencia_url AS "evidenciaUrl"
           FROM registro_profissional r
           JOIN profissional p ON p.id = r.profissional_id
          WHERE ($1::text IS NULL OR r.status::text = $1)
          ORDER BY r.verificado_em DESC NULLS LAST, r.numero
          LIMIT 100`,
        [status ?? null]
      );
      return rows;
    });
  }

  async verificarRegistro(id: string, dados: VerificarRegistroInput) {
    return comRoleAdmin(async (client) => {
      await client
        .query('SELECT fn_admin_verifica_registro($1, $2::status_registro, $3)', [
          id,
          dados.status,
          dados.evidenciaUrl
        ])
        .catch(traduzirErroBanco);
      const { rows } = await client.query(
        'SELECT id, status, verificado_em AS "verificadoEm" FROM registro_profissional WHERE id = $1',
        [id]
      );
      if (!rows[0]) throw new NotFoundException('Registro nao encontrado');
      return rows[0];
    });
  }

  async avaliacoes(status?: string) {
    return comRoleAdmin(async (client) => {
      const { rows } = await client.query(
        `SELECT id, marco_id AS "marcoId", paciente_id AS "pacienteId", nota, status,
                motivo_rejeicao AS "motivoRejeicao", criado_em AS "criadoEm"
           FROM avaliacao
          WHERE ($1::text IS NULL OR status::text = $1)
          ORDER BY criado_em DESC LIMIT 100`,
        [status ?? null]
      );
      return rows;
    });
  }

  async moderarAvaliacao(id: string, dados: ModerarAvaliacaoInput) {
    return comRoleAdmin(async (client) => {
      const { rows } = await client
        .query(
          `UPDATE avaliacao SET status = $2::status_avaliacao, motivo_rejeicao = $3
            WHERE id = $1 RETURNING id, status, motivo_rejeicao AS "motivoRejeicao"`,
          [id, dados.status, dados.motivoRejeicao ?? null]
        )
        .catch(traduzirErroBanco);
      if (!rows[0]) throw new NotFoundException('Avaliacao nao encontrada');
      return rows[0];
    });
  }

  async auditoria(limite: number) {
    return comRoleAdmin(async (client) => {
      const { rows } = await client.query(
        `SELECT id, ator_id AS "atorId", acao, entidade, entidade_id AS "entidadeId",
                payload, criado_em AS "criadoEm"
           FROM audit_log ORDER BY id DESC LIMIT $1`,
        [limite]
      );
      return rows;
    });
  }
}
