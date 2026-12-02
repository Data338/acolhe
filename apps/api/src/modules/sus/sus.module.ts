import { Module } from '@nestjs/common';
import { SusController } from './sus.controller';

@Module({ controllers: [SusController] })
export class SusModule {}
