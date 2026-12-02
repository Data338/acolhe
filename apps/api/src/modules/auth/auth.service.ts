import { Injectable, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Algorithm, verify as verificarSenha } from '@node-rs/argon2';
import { and, eq, isNull, sql } from 'drizzle-orm';
import type { LoginInput, PapelUsuario } from '@acolhe/shared';
import { comIdentidade, pool, type Transacao } from '../../db';
import { sessao, usuario } from '../../db/schema';
import { env } from '../../common/env';
import { gerarRefreshToken, hashRefreshToken, usuarioIdDoRefreshToken } from './tokens';

/** argon2id com os parametros recomendados pela OWASP (19 MiB, t=2, p=1). */
export const ARGON2 = {
  algorithm: Algorithm.Argon2id,
  memoryCost: 19456,
  timeCost: 2,
  parallelism: 1,
  outputLen: 32
} as const;

export type MetaRequisicao = { ip?: string; userAgent?: string };

type Credencial = { id: string; senha_hash: string; papel: PapelUsuario; ativo: boolean };

export type SessaoEmitida = {
  accessToken: string;
  expiraEm: Date;
  refreshToken: string;
  usuario: { id: string; papel: PapelUsuario };
};

type Rotacao =
  | { estado: 'rotacionado'; sessao: SessaoEmitida }
  | { estado: 'invalido'; motivo: 'desconhecida' | 'reuso' | 'revogada' | 'expirada' | 'conta' };

@Injectable()
export class AuthService {
  constructor(private readonly jwt: JwtService) {}

  async login(dados: LoginInput, meta: MetaRequisicao): Promise<SessaoEmitida> {
    const credencial = await this.buscarCredencial(dados.email);
    const confere = credencial
      ? await verificarSenha(credencial.senha_hash, dados.senha).catch(() => false)
      : false;
    if (!credencial || !credencial.ativo || !confere) {
      throw new UnauthorizedException('Credenciais invalidas');
    }
    return this.abrirSessao(credencial.id, credencial.papel, meta);
  }

  async refresh(token: string, meta: MetaRequisicao): Promise<SessaoEmitida> {
    const usuarioId = usuarioIdDoRefreshToken(token);
    if (!usuarioId) throw new UnauthorizedException('Sessao invalida');
    const hash = hashRefreshToken(token);

    const resultado = await comIdentidade<Rotacao>(usuarioId, async (tx) => {
      const atual = await this.localizarSessao(tx, hash);
      if (!atual) return { estado: 'invalido', motivo: 'desconhecida' };

      // Reuso: token ja rotacionado. Revoga a familia inteira (D11) e o
      // commit preserva a revogacao mesmo com a resposta 401.
      if (atual.substituidoPor) {
        await this.revogarFamilia(tx, atual.id);
        return { estado: 'invalido', motivo: 'reuso' };
      }
      if (atual.revogadoEm) return { estado: 'invalido', motivo: 'revogada' };
      if (atual.expiraEm.getTime() <= Date.now()) {
        await this.revogarFamilia(tx, atual.id);
        return { estado: 'invalido', motivo: 'expirada' };
      }

      const conta = await this.lerConta(tx, usuarioId);
      if (!conta || !conta.ativo) {
        await this.revogarFamilia(tx, atual.id);
        return { estado: 'invalido', motivo: 'conta' };
      }

      const { token: novoToken, hash: novoHash } = gerarRefreshToken(usuarioId);
      const expiraEm = new Date(Date.now() + env.refreshTokenTtlSegundos * 1000);
      const [nova] = await tx
        .insert(sessao)
        .values({
          usuarioId,
          refreshHash: novoHash,
          expiraEm,
          ip: meta.ip ?? null,
          userAgent: meta.userAgent ?? null
        })
        .returning({ id: sessao.id, expiraEm: sessao.expiraEm });
      await tx.update(sessao).set({ substituidoPor: nova.id }).where(eq(sessao.id, atual.id));

      return {
        estado: 'rotacionado',
        sessao: await this.emitir(usuarioId, conta.papel, novoToken, nova.expiraEm)
      };
    });

    if (resultado.estado === 'invalido') {
      throw new UnauthorizedException(
        resultado.motivo === 'reuso' ? 'Reuso de refresh detectado' : 'Sessao invalida'
      );
    }
    return resultado.sessao;
  }

  /** Logout idempotente: revoga a sessao do cookie, se existir. */
  async logout(token: string): Promise<void> {
    const usuarioId = usuarioIdDoRefreshToken(token);
    if (!usuarioId) return;
    const hash = hashRefreshToken(token);
    await comIdentidade(usuarioId, async (tx) => {
      await tx
        .update(sessao)
        .set({ revogadoEm: new Date() })
        .where(and(eq(sessao.refreshHash, hash), isNull(sessao.revogadoEm)));
    });
  }

  private async buscarCredencial(email: string): Promise<Credencial | null> {
    // fn_autenticar e SECURITY DEFINER: necessario porque `usuario` tem RLS e
    // o login ainda nao possui identidade fixada (db/acolhe.sql:1531-1537).
    const { rows } = await pool.query<Credencial>(
      'SELECT id, senha_hash, papel, ativo FROM fn_autenticar($1)',
      [email]
    );
    return rows[0] ?? null;
  }

  private async abrirSessao(
    usuarioId: string,
    papel: PapelUsuario,
    meta: MetaRequisicao
  ): Promise<SessaoEmitida> {
    const { token, hash } = gerarRefreshToken(usuarioId);
    const expiraEm = new Date(Date.now() + env.refreshTokenTtlSegundos * 1000);
    await comIdentidade(usuarioId, async (tx) => {
      await tx.insert(sessao).values({
        usuarioId,
        refreshHash: hash,
        expiraEm,
        ip: meta.ip ?? null,
        userAgent: meta.userAgent ?? null
      });
    });
    return this.emitir(usuarioId, papel, token, expiraEm);
  }

  private async emitir(
    usuarioId: string,
    papel: PapelUsuario,
    refreshToken: string,
    expiraEm: Date
  ): Promise<SessaoEmitida> {
    const accessToken = await this.jwt.signAsync(
      { sub: usuarioId, papel },
      { expiresIn: env.accessTokenTtlSegundos }
    );
    return { accessToken, expiraEm, refreshToken, usuario: { id: usuarioId, papel } };
  }

  private async localizarSessao(tx: Transacao, hash: string) {
    const [linha] = await tx
      .select({
        id: sessao.id,
        usuarioId: sessao.usuarioId,
        substituidoPor: sessao.substituidoPor,
        revogadoEm: sessao.revogadoEm,
        expiraEm: sessao.expiraEm
      })
      .from(sessao)
      .where(eq(sessao.refreshHash, hash))
      .limit(1)
      .for('update');
    return linha ?? null;
  }

  private async lerConta(tx: Transacao, usuarioId: string) {
    const [conta] = await tx
      .select({ ativo: usuario.ativo, papel: usuario.papel })
      .from(usuario)
      .where(eq(usuario.id, usuarioId))
      .limit(1);
    return conta ?? null;
  }

  /** Percorre a cadeia de rotacoes nos dois sentidos e revoga tudo de uma vez. */
  private async revogarFamilia(tx: Transacao, sessaoId: string): Promise<void> {
    await tx.execute(sql`
      WITH RECURSIVE familia AS (
        SELECT id, substituido_por FROM sessao WHERE id = ${sessaoId}
        UNION
        SELECT s.id, s.substituido_por
          FROM sessao s
          JOIN familia f ON s.substituido_por = f.id OR f.substituido_por = s.id
      )
      UPDATE sessao
         SET revogado_em = now()
       WHERE id IN (SELECT id FROM familia)
         AND revogado_em IS NULL
    `);
  }
}
