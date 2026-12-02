import { BadRequestException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { sql } from 'drizzle-orm';
import type { Cifrador } from '@acolhe/domain';
import type { CompartilharResumoInput, InteracaoInput, StatusResumoInput } from '@acolhe/shared';
import { comIdentidade, type Transacao } from '../../db';
import { traduzirErroBanco } from '../../common/erros';

/**
 * F5 — acompanhamento longitudinal. Texto e resumo viajam cifrados por coluna
 * (chave fora do banco, common/cripto.ts). A IA aqui e um STUB local (A03 do
 * PLANO): nao diagnostica, nao faz triagem e nao aconselha; o resumo nasce
 * RASCUNHO e so e compartilhavel depois de APROVADO pelo paciente.
 */
@Injectable()
export class AcompanhamentoService {
  // DIP: o serviço depende da abstração Cifrador, não de AES nem de node:crypto.
  constructor(@Inject('CIFRADOR') private readonly cifrador: Cifrador) {}

  async criarInteracao(usuarioId: string, dados: InteracaoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; criado_em: string }>(sql`
        insert into interacao_ia (paciente_id, texto_cifrado, key_version)
        select fn_current_paciente(), ${this.cifrador.cifrar(dados.texto)}, ${this.cifrador.versao()}
        returning id, criado_em
      `).catch(traduzirErroBanco);
      return r.rows[0];
    });
  }

  async gerarResumo(usuarioId: string, interacaoId: string) {
    return comIdentidade(usuarioId, async (tx) => {
      const original = await tx.execute<{ texto_cifrado: Buffer }>(
        sql`select texto_cifrado from interacao_ia where id = ${interacaoId}::uuid`
      );
      const linha = original.rows[0];
      if (!linha) throw new NotFoundException('Interacao nao encontrada');
      const texto = this.cifrador.decifrar(linha.texto_cifrado);

      // Stub deterministico: sem inferencia clinica e sem modelo externo.
      const conteudo =
        `[stub-local v1 — sem analise clinica] Relato de ${texto.length} caracteres. ` +
        `Trecho: ${texto.slice(0, 400)}`;

      const r = await tx.execute<{ id: string; versao: number; status: string }>(sql`
        insert into resumo_gerado (interacao_id, versao, origem, modelo, prompt_versao, conteudo_cifrado, key_version)
        select ${interacaoId}::uuid,
               coalesce((select max(versao) from resumo_gerado where interacao_id = ${interacaoId}::uuid), 0) + 1,
               'IA', 'stub-local', 'v1', ${this.cifrador.cifrar(conteudo)}, ${this.cifrador.versao()}
        returning id, versao, status
      `).catch(traduzirErroBanco);
      return r.rows[0];
    });
  }

  async listarResumos(usuarioId: string) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown> & { conteudo_cifrado: Buffer }>(sql`
        select id, interacao_id, versao, origem, modelo, status, aprovado_em, criado_em, conteudo_cifrado
        from resumo_gerado order by criado_em desc limit 50
      `);
      return r.rows.map(({ conteudo_cifrado, ...resto }) => ({
        ...resto,
        conteudo: this.cifrador.decifrar(conteudo_cifrado)
      }));
    });
  }

  async mudarStatus(usuarioId: string, resumoId: string, dados: StatusResumoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; status: string; aprovado_em: string | null }>(sql`
        update resumo_gerado set status = ${dados.status}::status_resumo
        where id = ${resumoId}::uuid
        returning id, status, aprovado_em
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Resumo nao encontrado');
      return linha;
    });
  }

  async compartilhar(usuarioId: string, resumoId: string, dados: CompartilharResumoInput) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; expira_em: string }>(sql`
        insert into consentimento_acesso (paciente_id, profissional_id, resumo_id, resumo_versao, escopo, expira_em)
        select fn_current_paciente(), ${dados.profissionalId}::uuid, r.id, r.versao, '{}'::jsonb,
               ${dados.expiraEm}::timestamptz
        from resumo_gerado r
        where r.id = ${resumoId}::uuid and r.status = 'APROVADO'
        returning id, expira_em
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) {
        throw new BadRequestException('Resumo precisa estar APROVADO e pertencer ao paciente');
      }
      return linha;
    });
  }

  async revogar(usuarioId: string, consentimentoId: string) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<{ id: string; revogado_em: string }>(sql`
        update consentimento_acesso set revogado_em = now()
        where id = ${consentimentoId}::uuid and revogado_em is null
        returning id, revogado_em
      `).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Compartilhamento nao encontrado');
      return linha;
    });
  }

  async listarCompartilhamentos(usuarioId: string) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select id, resumo_id, profissional_id, expira_em, revogado_em
        from consentimento_acesso order by criado_em desc limit 50
      `);
      return r.rows;
    });
  }

  /** Lista do profissional: so o que esta vigente; o conteudo exige a leitura auditada. */
  async compartilhadosComProfissional(usuarioId: string) {
    return comIdentidade(usuarioId, async (tx) => {
      const r = await tx.execute<Record<string, unknown>>(sql`
        select resumo_id, resumo_versao, paciente_id, expira_em
        from consentimento_acesso
        where profissional_id = fn_current_profissional()
          and revogado_em is null and expira_em > now()
        order by expira_em
      `);
      return r.rows;
    });
  }

  /**
   * Leitura auditada e com falha fechada: fn_ler_resumo_autorizado confere
   * consentimento vigente + resumo APROVADO e grava audit_log antes de retornar.
   */
  async lerCompartilhado(usuarioId: string, resumoId: string) {
    return comIdentidade(usuarioId, async (tx: Transacao) => {
      const r = await tx.execute<{ conteudo_cifrado: Buffer; key_version: number }>(
        sql`select conteudo_cifrado, key_version from fn_ler_resumo_autorizado(${resumoId}::uuid)`
      ).catch(traduzirErroBanco);
      const linha = r.rows[0];
      if (!linha) throw new NotFoundException('Resumo nao encontrado');
      return { resumoId, keyVersion: linha.key_version, conteudo: this.cifrador.decifrar(linha.conteudo_cifrado) };
    });
  }
}
