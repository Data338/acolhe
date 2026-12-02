import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import { AgendaController } from './agenda.controller';
import { AgendaService } from './agenda.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AgendaController],
  providers: [AgendaService, GuardAutenticado]
})
export class AgendaModule {}
