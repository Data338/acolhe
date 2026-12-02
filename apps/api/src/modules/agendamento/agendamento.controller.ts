import { Body, Controller, Get, HttpCode, Param, Post, UseGuards } from '@nestjs/common';
import { agendamentoSchema, transicaoAgendamentoSchema } from '@acolhe/shared';
import { GuardAutenticado, UsuarioAtual, type Identidade } from '../../common/autenticacao';
import { validarCorpo } from '../../common/validacao';
import { AgendamentoService } from './agendamento.service';

@Controller('agendamentos')
@UseGuards(GuardAutenticado)
export class AgendamentoController {
  constructor(private readonly agendamentos: AgendamentoService) {}

  @Post()
  criar(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.agendamentos.criar(usuario.id, validarCorpo(agendamentoSchema, corpo));
  }

  @Post(':id/status')
  @HttpCode(200)
  transicionar(
    @UsuarioAtual() usuario: Identidade,
    @Param('id') id: string,
    @Body() corpo: unknown
  ) {
    return this.agendamentos.transicionar(usuario.id, id, validarCorpo(transicaoAgendamentoSchema, corpo));
  }

  @Get()
  listar(@UsuarioAtual() usuario: Identidade) {
    return this.agendamentos.listar(usuario.id);
  }

  @Get(':id')
  obter(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.agendamentos.obter(usuario.id, id);
  }
}
