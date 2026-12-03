import { z } from 'zod';
import { FINANCIAMENTO, MODALIDADE, TIPO_ESTABELECIMENTO } from './enums';

const ufSchema = z
  .string()
  .trim()
  .regex(/^[A-Za-z]{2}$/, 'UF deve ter 2 letras')
  .transform((valor) => valor.toUpperCase());

const textoBusca = (maximo: number) => z.string().trim().min(2).max(maximo).optional();
const cidadeSchema = z.string().trim().min(2).max(120).optional();

const paginacao = {
  pagina: z.coerce.number().int().min(1).max(1000).default(1),
  porPagina: z.coerce.number().int().min(1).max(50).default(20)
};

const booleanoQuery = z
  .enum(['true', 'false'])
  .transform((valor) => valor === 'true')
  .optional();

/**
 * Filtros de RF005. Tudo que toca oferta (modalidade/financiamento/preço/
 * convênio/local) precisa valer para UMA mesma oferta ativa, senão a contagem e
 * a listagem divergem de granularidade (RF005 regra 5).
 */
export const filtrosBuscaSchema = z.object({
  q: textoBusca(120),
  especialidade: z.string().trim().min(2).max(120).optional(),
  modalidade: z.enum(MODALIDADE).optional(),
  financiamento: z.enum(FINANCIAMENTO).optional(),
  convenio: z.string().trim().min(2).max(120).optional(),
  uf: ufSchema.optional(),
  cidade: cidadeSchema,
  precoMaxCentavos: z.coerce.number().int().min(0).max(10_000_000).optional(),
  notaMin: z.coerce.number().min(1).max(5).optional(),
  /** Ordenação neutra: nome ou preço crescente. Ranking promocional é proibido. */
  ordenar: z.enum(['nome', 'preco']).default('nome'),
  ...paginacao
});
export type FiltrosBusca = z.infer<typeof filtrosBuscaSchema>;

export const filtrosClinicasSchema = z.object({
  q: textoBusca(200),
  uf: ufSchema.optional(),
  cidade: cidadeSchema,
  tipo: z.enum(TIPO_ESTABELECIMENTO).optional(),
  atendeSus: booleanoQuery,
  ...paginacao
});
export type FiltrosClinicas = z.infer<typeof filtrosClinicasSchema>;

/**
 * Opcoes dos filtros de busca (Home e tela /busca). Reflete o acervo publico
 * real: especialidades de `vw_profissional_publico` e modalidades/cidades de
 * `vw_oferta_publica`.
 */
export const opcoesBuscaSchema = z.object({
  especialidades: z.array(z.string()),
  modalidades: z.array(z.string()),
  cidades: z.array(z.object({ nome: z.string(), uf: z.string() }))
});
export type OpcoesBusca = z.infer<typeof opcoesBuscaSchema>;
