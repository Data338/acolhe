import { Body, Controller, Post, Req } from '@nestjs/common';
import type { FastifyRequest } from 'fastify';
import { cadastroPacienteSchema, cadastroProfissionalSchema } from '@acolhe/shared';
import { validarCorpo } from '../../common/validacao';
import type { MetaRequisicao } from '../auth/auth.service';
import { CadastrosService, type CadastroCriado } from './cadastros.service';

@Controller()
export class CadastrosController {
  constructor(private readonly cadastros: CadastrosService) {}

  @Post('paciente')
  async criarPaciente(@Body() corpo: unknown, @Req() requisicao: FastifyRequest): Promise<CadastroCriado> {
    const dados = validarCorpo(cadastroPacienteSchema, corpo);
    return this.cadastros.criarPaciente(dados, this.meta(requisicao));
  }

  @Post('profissional')
  async criarProfissional(
    @Body() corpo: unknown,
    @Req() requisicao: FastifyRequest
  ): Promise<CadastroCriado> {
    const dados = validarCorpo(cadastroProfissionalSchema, corpo);
    return this.cadastros.criarProfissional(dados, this.meta(requisicao));
  }

  private meta(requisicao: FastifyRequest): MetaRequisicao {
    const userAgent = requisicao.headers['user-agent'];
    return {
      ip: requisicao.ip,
      userAgent: typeof userAgent === 'string' ? userAgent.slice(0, 500) : undefined
    };
  }
}
