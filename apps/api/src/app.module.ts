import { Module } from '@nestjs/common';
import { AcompanhamentoModule } from './modules/acompanhamento/acompanhamento.module';
import { AdminModule } from './modules/admin/admin.module';
import { AppController } from './app.controller';
import { AgendaModule } from './modules/agenda/agenda.module';
import { AgendamentoModule } from './modules/agendamento/agendamento.module';
import { AuthModule } from './modules/auth/auth.module';
import { BuscaModule } from './modules/busca/busca.module';
import { CadastrosModule } from './modules/cadastros/cadastros.module';
import { CriseModule } from './modules/crise/crise.module';
import { PerfisModule } from './modules/perfis/perfis.module';
import { SusModule } from './modules/sus/sus.module';
import { VinculosModule } from './modules/vinculos/vinculos.module';

@Module({
  imports: [
    AuthModule,
    CadastrosModule,
    BuscaModule,
    PerfisModule,
    AgendaModule,
    AgendamentoModule,
    VinculosModule,
    AcompanhamentoModule,
    SusModule,
    CriseModule,
    AdminModule
  ],
  controllers: [AppController]
})
export class AppModule {}
