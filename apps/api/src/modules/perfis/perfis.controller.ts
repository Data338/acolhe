import { Controller, Get, Param } from '@nestjs/common';
import { PerfisService, type PerfilClinica, type PerfilProfissional } from './perfis.service';

@Controller()
export class PerfisController {
  constructor(private readonly perfis: PerfisService) {}

  @Get('profissional/:id')
  profissional(@Param('id') id: string): Promise<PerfilProfissional> {
    return this.perfis.profissional(id);
  }

  @Get('clinica/:id')
  clinica(@Param('id') id: string): Promise<PerfilClinica> {
    return this.perfis.clinica(id);
  }
}
