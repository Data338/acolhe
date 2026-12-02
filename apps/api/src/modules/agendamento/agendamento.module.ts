import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import { AgendamentoController } from './agendamento.controller';
import { AgendamentoService } from './agendamento.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AgendamentoController],
  providers: [AgendamentoService, GuardAutenticado]
})
export class AgendamentoModule {}
