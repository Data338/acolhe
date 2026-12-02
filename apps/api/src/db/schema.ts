/**
 * Espelho Drizzle do F1 (identidade/auth/papeis) de db/acolhe.sql.
 * Fonte de verdade continua sendo o DDL entregue; este arquivo nao gera
 * migracao. Constraints CHECK e triggers ficam no banco (02_trigger.sql).
 */
import {
  boolean,
  char,
  date,
  inet,
  pgEnum,
  pgTable,
  primaryKey,
  text,
  timestamp,
  uniqueIndex,
  uuid
} from 'drizzle-orm/pg-core';
import type { AnyPgColumn } from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import {
  BASE_LEGAL,
  FINALIDADE_CONSENTIMENTO,
  PAPEL_USUARIO,
  STATUS_REGISTRO,
  TIPO_CONSELHO,
  TIPO_PROFISSIONAL
} from '@acolhe/shared';

// ---------------------------------------------------------------------------
// DOMINIO (db/acolhe.sql:25-47)
// ---------------------------------------------------------------------------
export const papelUsuario = pgEnum('papel_usuario', PAPEL_USUARIO);
export const tipoProfissional = pgEnum('tipo_profissional', TIPO_PROFISSIONAL);
export const tipoConselho = pgEnum('tipo_conselho', TIPO_CONSELHO);
export const statusRegistro = pgEnum('status_registro', STATUS_REGISTRO);
export const finalidadeConsentimento = pgEnum(
  'finalidade_consentimento',
  FINALIDADE_CONSENTIMENTO
);
export const baseLegal = pgEnum('base_legal', BASE_LEGAL);

const criadoEm = () =>
  timestamp('criado_em', { withTimezone: true, mode: 'date' }).notNull().defaultNow();

// ---------------------------------------------------------------------------
// IDENTIDADE E SESSAO (RF001, RF004; D11 refresh persistido com rotacao)
// ---------------------------------------------------------------------------
export const usuario = pgTable('usuario', {
  id: uuid('id').primaryKey().defaultRandom(),
  email: text('email').notNull().unique(),
  senhaHash: text('senha_hash').notNull(),
  papel: papelUsuario('papel').notNull(),
  ativo: boolean('ativo').notNull().default(true),
  criadoEm: criadoEm()
});

export const sessao = pgTable('sessao', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id')
    .notNull()
    .references(() => usuario.id, { onDelete: 'cascade' }),
  refreshHash: text('refresh_hash').notNull().unique(),
  expiraEm: timestamp('expira_em', { withTimezone: true, mode: 'date' }).notNull(),
  substituidoPor: uuid('substituido_por').references((): AnyPgColumn => sessao.id, {
    onDelete: 'set null'
  }),
  revogadoEm: timestamp('revogado_em', { withTimezone: true, mode: 'date' }),
  ip: inet('ip'),
  userAgent: text('user_agent'),
  criadoEm: criadoEm()
});

export const consentimentoLgpd = pgTable('consentimento_lgpd', {
  id: uuid('id').primaryKey().defaultRandom(),
  titularUsuarioId: uuid('titular_usuario_id')
    .notNull()
    .references(() => usuario.id, { onDelete: 'restrict' }),
  representadoUsuarioId: uuid('representado_usuario_id').references(() => usuario.id, {
    onDelete: 'restrict'
  }),
  aceitanteUsuarioId: uuid('aceitante_usuario_id')
    .notNull()
    .references(() => usuario.id, { onDelete: 'restrict' }),
  finalidade: finalidadeConsentimento('finalidade').notNull(),
  baseLegal: baseLegal('base_legal').notNull(),
  versaoTermo: text('versao_termo').notNull(),
  aceitoEm: timestamp('aceito_em', { withTimezone: true, mode: 'date' }).notNull().defaultNow(),
  ip: inet('ip'),
  revogadoEm: timestamp('revogado_em', { withTimezone: true, mode: 'date' })
});

// ---------------------------------------------------------------------------
// CADASTROS DO F1
// ---------------------------------------------------------------------------
export const paciente = pgTable('paciente', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id')
    .notNull()
    .unique()
    .references(() => usuario.id, { onDelete: 'restrict' }),
  cpf: char('cpf', { length: 11 }).notNull().unique(),
  nome: text('nome').notNull(),
  dataNascimento: date('data_nascimento').notNull(),
  criadoEm: criadoEm()
});

export const responsavelLegal = pgTable(
  'responsavel_legal',
  {
    pacienteId: uuid('paciente_id')
      .notNull()
      .references(() => paciente.id, { onDelete: 'cascade' }),
    responsavelUsuarioId: uuid('responsavel_usuario_id')
      .notNull()
      .references(() => usuario.id, { onDelete: 'restrict' }),
    parentesco: text('parentesco').notNull(),
    consentimentoId: uuid('consentimento_id')
      .notNull()
      .references(() => consentimentoLgpd.id, { onDelete: 'restrict' }),
    ativo: boolean('ativo').notNull().default(true),
    criadoEm: criadoEm()
  },
  (tabela) => [primaryKey({ columns: [tabela.pacienteId, tabela.responsavelUsuarioId] })]
);

export const profissional = pgTable('profissional', {
  id: uuid('id').primaryKey().defaultRandom(),
  usuarioId: uuid('usuario_id')
    .notNull()
    .unique()
    .references(() => usuario.id, { onDelete: 'restrict' }),
  tipo: tipoProfissional('tipo').notNull(),
  nomePublico: text('nome_publico').notNull(),
  bio: text('bio'),
  ativo: boolean('ativo').notNull().default(true),
  aprovadoEm: timestamp('aprovado_em', { withTimezone: true, mode: 'date' }),
  criadoEm: criadoEm()
});

export const registroProfissional = pgTable(
  'registro_profissional',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    profissionalId: uuid('profissional_id')
      .notNull()
      .references(() => profissional.id, { onDelete: 'restrict' }),
    tipoConselho: tipoConselho('tipo_conselho').notNull(),
    numero: text('numero'),
    uf: char('uf', { length: 2 }),
    rqe: text('rqe'),
    rqeEspecialidade: text('rqe_especialidade'),
    status: statusRegistro('status').notNull().default('NAO_VERIFICADO'),
    verificadoEm: timestamp('verificado_em', { withTimezone: true, mode: 'date' }),
    evidenciaUrl: text('evidencia_url')
  },
  (tabela) => [
    uniqueIndex('uq_registro_conselho')
      .on(tabela.tipoConselho, tabela.uf, tabela.numero)
      .where(sql`tipo_conselho <> 'NENHUM'`)
  ]
);

// F2+: demais tabelas (db/acolhe.sql): municipio, endereco, estabelecimento,
// especialidade, profissional_especialidade, oferta, profissional_estabelecimento,
// usuario_estabelecimento, horario_disponibilidade, horario_excecao, operadora,
// plano, rede_credenciada, vinculo_terapeutico, agendamento, marco_terapeutico,
// avaliacao, interacao_ia, resumo_gerado, consentimento_acesso,
// documento_profissional, audit_log, evento_crise.

export type Usuario = typeof usuario.$inferSelect;
export type NovoUsuario = typeof usuario.$inferInsert;
export type Sessao = typeof sessao.$inferSelect;
export type NovaSessao = typeof sessao.$inferInsert;
export type Paciente = typeof paciente.$inferSelect;
export type NovoPaciente = typeof paciente.$inferInsert;
export type Profissional = typeof profissional.$inferSelect;
export type NovoProfissional = typeof profissional.$inferInsert;
export type RegistroProfissional = typeof registroProfissional.$inferSelect;
export type ConsentimentoLgpd = typeof consentimentoLgpd.$inferSelect;
