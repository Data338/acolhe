import { Controller, Get, Query } from '@nestjs/common';
import { filtrosBuscaSchema, filtrosClinicasSchema } from '@acolhe/shared';
import { validarCorpo } from '../../common/validacao';
import type { OpcoesBusca } from '@acolhe/shared';
import { BuscaService, type ClinicaBusca, type Pagina, type ProfissionalBusca } from './busca.service';

@Controller('busca')
export class BuscaController {
  constructor(private readonly busca: BuscaService) {}

  @Get('profissionais')
  profissionais(@Query() consulta: unknown): Promise<Pagina<ProfissionalBusca>> {
    return this.busca.profissionais(validarCorpo(filtrosBuscaSchema, consulta));
  }

  @Get('clinicas')
  clinicas(@Query() consulta: unknown): Promise<Pagina<ClinicaBusca>> {
    return this.busca.clinicas(validarCorpo(filtrosClinicasSchema, consulta));
  }

  @Get('opcoes')
  opcoes(): Promise<OpcoesBusca> {
    return this.busca.opcoes();
  }

}
