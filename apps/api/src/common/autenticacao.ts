import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  Injectable,
  UnauthorizedException
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';

export type Identidade = { id: string; papel: string };

type RequisicaoComUsuario = {
  headers: { authorization?: string };
  usuario?: Identidade;
};

/**
 * Guarda minima do access token emitido em /auth/login (HS256, sub = usuario).
 * O `papel` vem do token, mas a autorizacao real continua no banco: RLS e as
 * triggers de transicao decidem quem pode escrever em cada tabela.
 */
@Injectable()
export class GuardAutenticado implements CanActivate {
  constructor(private readonly jwt: JwtService) {}

  async canActivate(contexto: ExecutionContext): Promise<boolean> {
    const req = contexto.switchToHttp().getRequest<RequisicaoComUsuario>();
    const autorizacao = req.headers.authorization;
    if (!autorizacao?.startsWith('Bearer ')) {
      throw new UnauthorizedException('Token ausente');
    }
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; papel: string }>(
        autorizacao.slice('Bearer '.length)
      );
      req.usuario = { id: payload.sub, papel: payload.papel };
      return true;
    } catch {
      throw new UnauthorizedException('Token invalido ou expirado');
    }
  }
}

export const UsuarioAtual = createParamDecorator(
  (_: unknown, contexto: ExecutionContext): Identidade => {
    const req = contexto.switchToHttp().getRequest<RequisicaoComUsuario>();
    if (!req.usuario) throw new UnauthorizedException('Token ausente');
    return req.usuario;
  }
);
