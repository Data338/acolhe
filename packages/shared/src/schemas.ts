import { z } from 'zod';
import {
  BASE_LEGAL,
  CONSELHO_COMPATIVEL,
  FINALIDADE_CONSENTIMENTO,
  TIPO_CONSELHO,
  TIPO_PROFISSIONAL
} from './enums';

/** CPF: 11 digitos (ck_paciente_cpf, db/acolhe.sql). */
export const cpfSchema = z.string().regex(/^[0-9]{11}$/, 'CPF deve ter 11 digitos');

/** E-mail: formato de ck_usuario_email e limite de 200 caracteres (RF001). */
export const emailSchema = z
  .string()
  .max(200, 'E-mail deve ter no maximo 200 caracteres')
  .regex(/^[^@\s]+@[^@\s]+\.[^@\s]+$/, 'E-mail invalido');

/**
 * Senha em claro apenas na borda; persistida como argon2id (RF001 e RF004).
 * O hash e responsabilidade do servico de auth (F1), nunca do schema.
 */
export const senhaSchema = z
  .string()
  .min(8, 'Senha deve ter no minimo 8 caracteres')
  .max(128, 'Senha deve ter no maximo 128 caracteres');

/** Data civil no formato ISO (YYYY-MM-DD), sem fuso. */
export const dataCivilSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data deve estar no formato YYYY-MM-DD');

export const loginSchema = z.object({
  email: emailSchema,
  senha: senhaSchema
});
export type LoginInput = z.infer<typeof loginSchema>;

/** Consentimento aceito pelo proprio aceitante autenticado (RF001, regra 9). */
export const consentimentoSchema = z.object({
  finalidade: z.enum(FINALIDADE_CONSENTIMENTO),
  baseLegal: z.enum(BASE_LEGAL),
  versaoTermo: z.string().min(1).max(50),
  aceito: z.literal(true)
});
export type ConsentimentoInput = z.infer<typeof consentimentoSchema>;

/** Responsavel legal exigido quando o paciente e menor de idade (RF001, regra 2). */
export const responsavelLegalSchema = z.object({
  nome: z.string().min(1).max(120),
  cpf: cpfSchema,
  parentesco: z.string().min(1).max(50),
  consentimento: consentimentoSchema
});
export type ResponsavelLegalInput = z.infer<typeof responsavelLegalSchema>;

function idadeEmAnos(dataNascimento: string, hoje = new Date()): number {
  const nascimento = new Date(`${dataNascimento}T00:00:00Z`);
  let idade = hoje.getUTCFullYear() - nascimento.getUTCFullYear();
  const mes = hoje.getUTCMonth() - nascimento.getUTCMonth();
  if (mes < 0 || (mes === 0 && hoje.getUTCDate() < nascimento.getUTCDate())) {
    idade -= 1;
  }
  return idade;
}

export const cadastroPacienteSchema = z
  .object({
    cpf: cpfSchema,
    nome: z.string().min(1).max(120),
    email: emailSchema,
    celular: z.string().min(10).max(14).regex(/^[0-9+()\-\s]+$/),
    dataNascimento: dataCivilSchema,
    senha: senhaSchema,
    consentimento: consentimentoSchema,
    responsavelLegal: responsavelLegalSchema.optional()
  })
  .superRefine((dados, ctx) => {
    const nascimento = new Date(`${dados.dataNascimento}T00:00:00Z`);
    if (Number.isNaN(nascimento.getTime())) {
      ctx.addIssue({ code: 'custom', path: ['dataNascimento'], message: 'Data invalida' });
      return;
    }
    if (nascimento.getTime() > Date.now()) {
      ctx.addIssue({
        code: 'custom',
        path: ['dataNascimento'],
        message: 'Data de nascimento no futuro'
      });
      return;
    }
    if (idadeEmAnos(dados.dataNascimento) < 18 && !dados.responsavelLegal) {
      ctx.addIssue({
        code: 'custom',
        path: ['responsavelLegal'],
        message: 'Menor de 18 anos exige responsavel legal com consentimento'
      });
    }
  });
export type CadastroPacienteInput = z.infer<typeof cadastroPacienteSchema>;

export const registroProfissionalSchema = z
  .object({
    tipoConselho: z.enum(TIPO_CONSELHO),
    numero: z.string().min(1).max(20).optional(),
    uf: z.string().regex(/^[A-Z]{2}$/, 'UF deve ter 2 letras maiusculas').optional(),
    rqe: z.string().max(20).optional(),
    rqeEspecialidade: z.string().max(120).optional()
  })
  .superRefine((registro, ctx) => {
    const exigeNumeroUf = registro.tipoConselho === 'CRP' || registro.tipoConselho === 'CRM';
    if (exigeNumeroUf && (!registro.numero || !registro.uf)) {
      ctx.addIssue({
        code: 'custom',
        path: ['numero'],
        message: `${registro.tipoConselho} exige numero e UF`
      });
      return;
    }
    if (registro.tipoConselho === 'CRP' && registro.numero && !/^\d{2}\/\d{5,6}$/.test(registro.numero)) {
      ctx.addIssue({
        code: 'custom',
        path: ['numero'],
        message: 'Registro CRP deve seguir o padrao NN/NNNNN'
      });
    }
    if (registro.tipoConselho === 'CRM' && registro.numero && !/^\d{4,6}$/.test(registro.numero)) {
      ctx.addIssue({
        code: 'custom',
        path: ['numero'],
        message: 'Registro CRM deve ter de 4 a 6 digitos'
      });
    }
    if (registro.tipoConselho === 'NENHUM' && (registro.numero || registro.uf || registro.rqe)) {
      ctx.addIssue({
        code: 'custom',
        path: ['numero'],
        message: 'NENHUM nao admite numero, UF ou RQE'
      });
    }
  });

export const cadastroProfissionalSchema = z
  .object({
    email: emailSchema,
    senha: senhaSchema,
    tipo: z.enum(TIPO_PROFISSIONAL),
    nomePublico: z.string().min(1).max(200),
    bio: z.string().max(2000).optional(),
    registro: registroProfissionalSchema,
    consentimento: consentimentoSchema
  })
  .superRefine((dados, ctx) => {
    const esperado = CONSELHO_COMPATIVEL[dados.tipo];
    if (dados.registro.tipoConselho !== esperado) {
      ctx.addIssue({
        code: 'custom',
        path: ['registro', 'tipoConselho'],
        message: `${dados.tipo} exige conselho ${esperado} (fn_conselho_compativel)`
      });
    }
  });
export type CadastroProfissionalInput = z.infer<typeof cadastroProfissionalSchema>;
