import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Query,
  UseGuards
} from '@nestjs/common';
import {
  excecaoSchema,
  horarioAtualizacaoSchema,
  horarioSchema
} from '@acolhe/shared';
import { GuardAutenticado, UsuarioAtual, type Identidade } from '../../common/autenticacao';
import { validarCorpo } from '../../common/validacao';
import { AgendaService } from './agenda.service';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Controller('agenda')
export class AgendaController {
  constructor(private readonly agenda: AgendaService) {}

  @Post('horarios')
  @UseGuards(GuardAutenticado)
  criarHorario(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.agenda.criarHorario(usuario.id, validarCorpo(horarioSchema, corpo));
  }

  @Patch('horarios/:id')
  @UseGuards(GuardAutenticado)
  atualizarHorario(
    @UsuarioAtual() usuario: Identidade,
    @Param('id') id: string,
    @Body() corpo: unknown
  ) {
    return this.agenda.atualizarHorario(usuario.id, id, validarCorpo(horarioAtualizacaoSchema, corpo));
  }

  @Delete('horarios/:id')
  @UseGuards(GuardAutenticado)
  removerHorario(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.agenda.removerHorario(usuario.id, id);
  }

  @Post('excecoes')
  @UseGuards(GuardAutenticado)
  criarExcecao(@UsuarioAtual() usuario: Identidade, @Body() corpo: unknown) {
    return this.agenda.criarExcecao(usuario.id, validarCorpo(excecaoSchema, corpo));
  }

  @Delete('excecoes/:id')
  @UseGuards(GuardAutenticado)
  removerExcecao(@UsuarioAtual() usuario: Identidade, @Param('id') id: string) {
    return this.agenda.removerExcecao(usuario.id, id);
  }

  @Get('me')
  @UseGuards(GuardAutenticado)
  me(@UsuarioAtual() usuario: Identidade) {
    return this.agenda.me(usuario.id);
  }

  @Get('horarios')
  @UseGuards(GuardAutenticado)
  meusHorarios(@UsuarioAtual() usuario: Identidade) {
    return this.agenda.meusHorarios(usuario.id);
  }

  @Get('excecoes')
  @UseGuards(GuardAutenticado)
  minhasExcecoes(@UsuarioAtual() usuario: Identidade) {
    return this.agenda.minhasExcecoes(usuario.id);
  }

  /** Publico: o paciente precisa ver os slots antes de existir agendamento. */
  @Get('disponibilidade')
  disponibilidade(@Query('profissionalId') profissionalId: string, @Query('limite') limite?: string) {
    if (!UUID.test(profissionalId ?? '')) return [];
    const numero = Number(limite ?? '60');
    return this.agenda.disponibilidade(
      profissionalId,
      Number.isFinite(numero) && numero > 0 ? Math.min(numero, 200) : 60
    );
  }
}
