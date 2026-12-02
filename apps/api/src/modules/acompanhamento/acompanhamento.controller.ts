import { Body, Controller, Get, Param, Post, UseGuards } from '@nestjs/common';
import { compartilharResumoSchema, interacaoSchema, statusResumoSchema } from '@acolhe/shared';
import { GuardAutenticado, UsuarioAtual, type Identidade } from '../../common/autenticacao';
import { validarCorpo } from '../../common/validacao';
import { AcompanhamentoService } from './acompanhamento.service';

@Controller('acompanhamento')
@UseGuards(GuardAutenticado)
export class AcompanhamentoController {
  constructor(private readonly acompanhamento: AcompanhamentoService) {}

  @Post('interacoes')
  criarInteracao(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.acompanhamento.criarInteracao(usuario.id, validarCorpo(interacaoSchema, corpo));
  }

  @Post('interacoes/:id/resumos')
  gerarResumo(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.acompanhamento.gerarResumo(usuario.id, id);
  }

  @Get('resumos')
  listarResumos(@UsuarioAtual() usuario: Identidade) {
    return this.acompanhamento.listarResumos(usuario.id);
  }

  @Post('resumos/:id/status')
  mudarStatus(@UsuarioAtual() usuario: Identidade, @Param('id') id: string, @Body() corpo: unknown) {
    return this.acompanhamento.mudarStatus(usuario.id, id, validarCorpo(statusResumoSchema, corpo));
  }

  @Post('resumos/:id/compartilhar')
  compartilhar(@UsuarioAtual() usuario: Identidade, @Param('id') id: string, @Body() corpo: unknown) {
    return this.acompanhamento.compartilhar(usuario.id, id, validarCorpo(compartilharResumoSchema, corpo));
  }

  @Get('compartilhamentos')
  listarCompartilhamentos(@UsuarioAtual() usuario: Identidade) {
    return this.acompanhamento.listarCompartilhamentos(usuario.id);
  }

  @Post('compartilhamentos/:id/revogar')
  revogar(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.acompanhamento.revogar(usuario.id, id);
  }

  @Get('profissional/compartilhados')
  compartilhados(@UsuarioAtual() usuario: Identidade) {
    return this.acompanhamento.compartilhadosComProfissional(usuario.id);
  }

  @Get('profissional/resumos/:id')
  lerCompartilhado(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.acompanhamento.lerCompartilhado(usuario.id, id);
  }
}
