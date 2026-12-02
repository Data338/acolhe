import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { avaliacaoSchema, marcoSchema, teleconsentimentoSchema } from '@acolhe/shared';
import { GuardAutenticado, UsuarioAtual, type Identidade } from '../../common/autenticacao';
import { validarCorpo } from '../../common/validacao';
import { VinculosService } from './vinculos.service';

@Controller('vinculos')
@UseGuards(GuardAutenticado)
export class VinculosController {
  constructor(private readonly vinculos: VinculosService) {}

  @Get()
  listar(@UsuarioAtual() usuario: Identidade) {
    return this.vinculos.listar(usuario.id);
  }

  @Post(':id/marcos')
  registrarMarco(
    @UsuarioAtual() usuario: Identidade,
    @Param('id') id: string,
    @Body() corpo: unknown
  ) {
    return this.vinculos.registrarMarco(usuario.id, id, validarCorpo(marcoSchema, corpo));
  }
}

@Controller('avaliacoes')
@UseGuards(GuardAutenticado)
export class AvaliacoesController {
  constructor(private readonly vinculos: VinculosService) {}

  @Post()
  avaliar(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.vinculos.avaliar(usuario.id, validarCorpo(avaliacaoSchema, corpo));
  }
}

@Controller('consentimentos/teleatendimento')
@UseGuards(GuardAutenticado)
export class ConsentimentosController {
  constructor(private readonly vinculos: VinculosService) {}

  @Get()
  ativos(@UsuarioAtual() usuario: Identidade) {
    return this.vinculos.teleAtivos(usuario.id);
  }

  @Post()
  aceitar(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.vinculos.aceitarTele(usuario.id, validarCorpo(teleconsentimentoSchema, corpo));
  }
}
