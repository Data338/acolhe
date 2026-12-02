import { Body, Controller, HttpCode, Post, Req, Res, UnauthorizedException } from '@nestjs/common';
import type { FastifyReply, FastifyRequest } from 'fastify';
import type { PapelUsuario } from '@acolhe/shared';
import { loginSchema } from '@acolhe/shared';
import { COOKIE_REFRESH, cookieExpirado, lerCookie, serializarCookie } from '../../common/cookies';
import { env } from '../../common/env';
import { validarCorpo } from '../../common/validacao';
import { AuthService, type MetaRequisicao, type SessaoEmitida } from './auth.service';

type CorpoSessao = {
  accessToken: string;
  expiraEm: string;
  usuario: { id: string; papel: PapelUsuario };
};

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('login')
  @HttpCode(200)
  async login(
    @Body() corpo: unknown,
    @Req() requisicao: FastifyRequest,
    @Res({ passthrough: true }) resposta: FastifyReply
  ): Promise<CorpoSessao> {
    const dados = validarCorpo(loginSchema, corpo);
    const sessao = await this.auth.login(dados, this.meta(requisicao));
    return this.publicar(resposta, sessao);
  }

  @Post('refresh')
  @HttpCode(200)
  async refresh(
    @Req() requisicao: FastifyRequest,
    @Res({ passthrough: true }) resposta: FastifyReply
  ): Promise<CorpoSessao> {
    const token = lerCookie(requisicao.headers.cookie, COOKIE_REFRESH);
    if (!token) {
      resposta.header('set-cookie', cookieExpirado(COOKIE_REFRESH));
      throw new UnauthorizedException('Sessao ausente');
    }
    const sessao = await this.auth.refresh(token, this.meta(requisicao));
    return this.publicar(resposta, sessao);
  }

  @Post('logout')
  @HttpCode(204)
  async logout(
    @Req() requisicao: FastifyRequest,
    @Res({ passthrough: true }) resposta: FastifyReply
  ): Promise<void> {
    const token = lerCookie(requisicao.headers.cookie, COOKIE_REFRESH);
    if (token) await this.auth.logout(token);
    resposta.header('set-cookie', cookieExpirado(COOKIE_REFRESH));
  }

  private publicar(resposta: FastifyReply, sessao: SessaoEmitida): CorpoSessao {
    const { refreshToken, expiraEm, ...resto } = sessao;
    const maxAgeSegundos = Math.max(0, Math.floor((expiraEm.getTime() - Date.now()) / 1000));
    resposta.header(
      'set-cookie',
      serializarCookie(COOKIE_REFRESH, refreshToken, {
        maxAgeSegundos,
        seguro: env.cookieSeguro
      })
    );
    return { ...resto, expiraEm: expiraEm.toISOString() };
  }

  private meta(requisicao: FastifyRequest): MetaRequisicao {
    const userAgent = requisicao.headers['user-agent'];
    return {
      ip: requisicao.ip,
      userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 500) : undefined
    };
  }
}
