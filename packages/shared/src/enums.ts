/**
 * Enums espelhados de db/acolhe.sql (CREATE TYPE, linhas 25-47).
 * A ordem dos valores segue o DDL; nao reordenar (pg_enum tem ordem propria).
 */

export const PAPEL_USUARIO = ['PACIENTE', 'PROFISSIONAL', 'CLINICA', 'ADMIN'] as const;
export type PapelUsuario = (typeof PAPEL_USUARIO)[number];

export const TIPO_PROFISSIONAL = [
  'PSICOLOGO',
  'PSIQUIATRA',
  'MEDICO_OUTRO',
  'TERAPEUTA_OCUPACIONAL',
  'ASSISTENTE_SOCIAL',
  'ENFERMEIRO',
  'PSICANALISTA',
  'COUNSELOR',
  'OUTRO'
] as const;
export type TipoProfissional = (typeof TIPO_PROFISSIONAL)[number];

export const TIPO_CONSELHO = ['CRP', 'CRM', 'CREFITO', 'CRESS', 'COREN', 'NENHUM'] as const;
export type TipoConselho = (typeof TIPO_CONSELHO)[number];

export const STATUS_REGISTRO = ['ATIVO', 'SUSPENSO', 'CANCELADO', 'NAO_VERIFICADO'] as const;
export type StatusRegistro = (typeof STATUS_REGISTRO)[number];

export const STATUS_AGENDAMENTO = [
  'SOLICITADO',
  'AGUARDANDO_REGULACAO',
  'CONFIRMADO',
  'REALIZADO',
  'FALTOU',
  'CANCELADO'
] as const;
export type StatusAgendamento = (typeof STATUS_AGENDAMENTO)[number];

export const FINALIDADE_CONSENTIMENTO = [
  'CADASTRO',
  'TELEATENDIMENTO',
  'ACOMPANHAMENTO',
  'COMPARTILHAMENTO'
] as const;
export type FinalidadeConsentimento = (typeof FINALIDADE_CONSENTIMENTO)[number];

export const BASE_LEGAL = [
  'CONSENTIMENTO',
  'TUTELA_DA_SAUDE',
  'OBRIGACAO_LEGAL',
  'PROTECAO_DA_VIDA'
] as const;
export type BaseLegal = (typeof BASE_LEGAL)[number];

/**
 * Compatibilidade profissao x conselho (fn_conselho_compativel, db/acolhe.sql:49-62).
 * Usada por trigger e view; replicada aqui para validacao de entrada.
 */
export const CONSELHO_COMPATIVEL: Record<TipoProfissional, TipoConselho> = {
  PSICOLOGO: 'CRP',
  PSIQUIATRA: 'CRM',
  MEDICO_OUTRO: 'CRM',
  TERAPEUTA_OCUPACIONAL: 'CREFITO',
  ASSISTENTE_SOCIAL: 'CRESS',
  ENFERMEIRO: 'COREN',
  PSICANALISTA: 'NENHUM',
  COUNSELOR: 'NENHUM',
  OUTRO: 'NENHUM'
};

export const MODALIDADE = ['PRESENCIAL', 'ONLINE', 'HIBRIDO'] as const;
export type Modalidade = (typeof MODALIDADE)[number];

export const FINANCIAMENTO = [
  'PARTICULAR',
  'CONVENIO',
  'SUS',
  'FILANTROPICO',
  'SOCIAL'
] as const;
export type Financiamento = (typeof FINANCIAMENTO)[number];

export const TIPO_ESTABELECIMENTO = [
  'CONSULTORIO',
  'CLINICA_PRIVADA',
  'CLINICA_POPULAR',
  'CAPS_I',
  'CAPS_II',
  'CAPS_III',
  'CAPS_AD',
  'CAPS_AD_III',
  'CAPS_I_INFANTIL',
  'UBS',
  'UPA',
  'HOSPITAL_GERAL',
  'HOSPITAL_PSIQUIATRICO',
  'SRT',
  'ONG'
] as const;
export type TipoEstabelecimento = (typeof TIPO_ESTABELECIMENTO)[number];

export const NATUREZA_ESTABELECIMENTO = ['PUBLICA', 'PRIVADA', 'FILANTROPICA'] as const;
export type NaturezaEstabelecimento = (typeof NATUREZA_ESTABELECIMENTO)[number];
