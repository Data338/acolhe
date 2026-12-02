import { Module } from '@nestjs/common';
import { CriseController } from './crise.controller';

@Module({ controllers: [CriseController] })
export class CriseModule {}
