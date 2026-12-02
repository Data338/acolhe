import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import {
  AvaliacoesController,
  ConsentimentosController,
  VinculosController
} from './vinculos.controller';
import { VinculosService } from './vinculos.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [VinculosController, AvaliacoesController, ConsentimentosController],
  providers: [VinculosService, GuardAutenticado]
})
export class VinculosModule {}
