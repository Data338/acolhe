import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import { AcompanhamentoController } from './acompanhamento.controller';
import { AcompanhamentoService } from './acompanhamento.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AcompanhamentoController],
  providers: [AcompanhamentoService, GuardAutenticado]
})
export class AcompanhamentoModule {}
