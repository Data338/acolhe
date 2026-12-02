import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { CifradorAesGcm } from '@acolhe/domain';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import { AcompanhamentoController } from './acompanhamento.controller';
import { AcompanhamentoService } from './acompanhamento.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AcompanhamentoController],
  providers: [
    AcompanhamentoService,
    GuardAutenticado,
    // Implementação concreta fica na borda do módulo; o service só vê a interface.
    { provide: 'CIFRADOR', useClass: CifradorAesGcm }
  ]
})
export class AcompanhamentoModule {}
