import { Body, Controller, Get, Param, Post, Query, UseGuards } from '@nestjs/common';
import { moderarAvaliacaoSchema, verificarRegistroSchema } from '@acolhe/shared';
import { GuardAutenticado, UsuarioAtual, type Identidade } from '../../common/autenticacao';
import { validarCorpo } from '../../common/validacao';
import { AdminService, exigirAdmin } from './admin.service';

@Controller('admin')
@UseGuards(GuardAutenticado)
export class AdminController {
  constructor(private readonly admin: AdminService) {}

  @Get('registros')
  registros(@UsuarioAtual() usuario: Identidade, @Query('status') status?: string) {
    exigirAdmin(usuario);
    return this.admin.registros(status);
  }

  @Post('registros/:id/verificar')
  verificar(@UsuarioAtual() usuario: Identidade, @Param('id') id: string, @Body() corpo: unknown) {
    exigirAdmin(usuario);
    return this.admin.verificarRegistro(id, validarCorpo(verificarRegistroSchema, corpo));
  }

  @Get('avaliacoes')
  avaliacoes(@UsuarioAtual() usuario: Identidade, @Query('status') status?: string) {
    exigirAdmin(usuario);
    return this.admin.avaliacoes(status);
  }

  @Post('avaliacoes/:id/moderar')
  moderar(@UsuarioAtual() usuario: Identidade, @Param('id') id: string, @Body() corpo: unknown) {
    exigirAdmin(usuario);
    return this.admin.moderarAvaliacao(id, validarCorpo(moderarAvaliacaoSchema, corpo));
  }

  @Get('auditoria')
  auditoria(@UsuarioAtual() usuario: Identidade, @Query('limite') limite?: string) {
    exigirAdmin(usuario);
    const numero = Number(limite ?? '50');
    return this.admin.auditoria(Number.isFinite(numero) && numero > 0 ? Math.min(numero, 200) : 50);
  }
}
