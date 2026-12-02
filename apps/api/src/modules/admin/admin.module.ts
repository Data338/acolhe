import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { env } from '../../common/env';
import { GuardAutenticado } from '../../common/autenticacao';
import { AdminController } from './admin.controller';
import { AdminService } from './admin.service';

@Module({
  imports: [JwtModule.register({ secret: env.jwtSecret, signOptions: { algorithm: 'HS256' } })],
  controllers: [AdminController],
  providers: [AdminService, GuardAutenticado]
})
export class AdminModule {}
