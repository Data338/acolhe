import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { LightMyRequestResponse } from 'fastify';
import { criarAplicacao, injetar, type AppTeste } from './apoiar';
import { semearFase2, type Cenario } from './seed';

type ItemProfissional = {
  id: string;
  nomePublico: string;
  especialidades: string[];
  modalidades: string[];
  precoMinCentavos: number | null;
  mediaAvaliacoes: number | null;
  qtdAvaliacoes: number;
};

type Pagina<T> = { total: number; pagina: number; porPagina: number; itens: T[] };

describe('busca e perfis publicos (e2e contra compose)', () => {
  let app: AppTeste;
  let cenario: Cenario;

  beforeAll(async () => {
    app = await criarAplicacao();
    cenario = await semearFase2();
  });

  afterAll(async () => {
    await app.close();
  });

  const get = (url: string): Promise<LightMyRequestResponse> => injetar(app, { method: 'GET', url });

  const busca = async (params: Record<string, string | number>): Promise<Pagina<ItemProfissional>> => {
    const query = new URLSearchParams();
    for (const [chave, valor] of Object.entries(params)) query.set(chave, String(valor));
    const resposta = await get(`/busca/profissionais?${query.toString()}`);
    expect(resposta.statusCode).toBe(200);
    return resposta.json<Pagina<ItemProfissional>>();
  };

  it('busca por especialidade encontra o perfil elegivel', async () => {
    const pagina = await busca({ especialidade: cenario.especialidade });
    expect(pagina.total).toBeGreaterThanOrEqual(1);
    const encontrado = pagina.itens.find((item) => item.id === cenario.profissionalId);
    expect(encontrado).toBeDefined();
    expect(encontrado?.especialidades).toContain(cenario.especialidade);
    // enum[] do Postgres precisa ser convertido em array JS (cast ::text[] na query)
    expect(Array.isArray(encontrado?.modalidades)).toBe(true);
    expect(encontrado?.modalidades).toContain('ONLINE');
  });

  it('perfil sem registro verificado nao aparece na busca (RF005 regra 1)', async () => {
    const pagina = await busca({ especialidade: cenario.especialidade, porPagina: 50 });
    expect(pagina.itens.some((item) => item.id === cenario.profissionalNaoElegivelId)).toBe(false);
  });

  it('filtra por convenio credenciado', async () => {
    const comConvenio = await busca({ especialidade: cenario.especialidade, convenio: cenario.operadora });
    expect(comConvenio.itens.some((item) => item.id === cenario.profissionalId)).toBe(true);

    const semConvenio = await busca({
      especialidade: cenario.especialidade,
      convenio: `Operadora Inexistente ${randomUUID().slice(0, 8)}`
    });
    expect(semConvenio.total).toBe(0);
  });

  it('filtra por faixa de preco', async () => {
    const barato = await busca({ especialidade: cenario.especialidade, precoMaxCentavos: 10000 });
    expect(barato.itens.some((item) => item.id === cenario.profissionalId)).toBe(false);

    const cabe = await busca({ especialidade: cenario.especialidade, precoMaxCentavos: 25000 });
    const item = cabe.itens.find((linha) => linha.id === cenario.profissionalId);
    expect(item?.precoMinCentavos).toBe(cenario.precoCentavos);
  });

  it('filtra por avaliacao minima usando a media de aprovadas', async () => {
    const acima = await busca({ especialidade: cenario.especialidade, notaMin: 4 });
    const item = acima.itens.find((linha) => linha.id === cenario.profissionalId);
    expect(item?.mediaAvaliacoes).toBeGreaterThanOrEqual(4);
    expect(item?.qtdAvaliacoes).toBe(3);

    const exigente = await busca({ especialidade: cenario.especialidade, notaMin: 5 });
    expect(exigente.itens.some((linha) => linha.id === cenario.profissionalId)).toBe(false);
  });

  it('busca de clinicas por nome e por UF', async () => {
    const resposta = await get(
      `/busca/clinicas?uf=SP&porPagina=50`
    );
    expect(resposta.statusCode).toBe(200);
    const pagina = resposta.json<Pagina<{ id: string; uf: string }>>();
    expect(pagina.itens.some((item) => item.id === cenario.estabelecimentoId)).toBe(true);
    expect(pagina.itens.every((item) => item.uf === 'SP')).toBe(true);
  });

  it('expõe opções reais dos filtros de busca', async () => {
    const resposta = await get('/busca/opcoes');
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.json<{
      especialidades: string[];
      modalidades: string[];
      cidades: Array<{ nome: string; uf: string }>;
    }>();
    expect(corpo.especialidades).toContain(cenario.especialidade);
    expect(corpo.modalidades).toContain('ONLINE');
    expect(corpo.cidades).toEqual(
      expect.arrayContaining([expect.objectContaining({ nome: 'Sao Paulo', uf: 'SP' })])
    );
  });

  it('perfil publico do profissional nao expoe dado sensivel', async () => {
    const resposta = await get(`/profissional/${cenario.profissionalId}`);
    expect(resposta.statusCode).toBe(200);
    const corpo = resposta.body;

    expect(corpo).not.toContain(cenario.cpfPaciente);
    expect(corpo).not.toContain(cenario.emailProfissional);
    for (const proibido of ['cpf', 'senha', 'email', 'telefone', 'comentario']) {
      expect(corpo.toLowerCase()).not.toContain(proibido);
    }

    const perfil = resposta.json<{
      id: string;
      numeroRegistro: string | null;
      ofertas: Array<{ precoCentavos: number; modalidade: string; estabelecimentoId: string | null }>;
      mediaAvaliacoes: number | null;
    }>();
    expect(perfil.id).toBe(cenario.profissionalId);
    expect(perfil.numeroRegistro).not.toBeNull();
    expect(perfil.ofertas.length).toBeGreaterThanOrEqual(1);
    expect(perfil.ofertas[0].precoCentavos).toBe(cenario.precoCentavos);
    expect(perfil.ofertas[0].estabelecimentoId).toBe(cenario.estabelecimentoId);
  });

  it('perfil de clinica responde e perfil inexistente devolve 404', async () => {
    const clinica = await get(`/clinica/${cenario.estabelecimentoId}`);
    expect(clinica.statusCode).toBe(200);
    expect(clinica.json<{ uf: string }>().uf).toBe('SP');

    expect((await get(`/profissional/${randomUUID()}`)).statusCode).toBe(404);
    expect((await get(`/clinica/${randomUUID()}`)).statusCode).toBe(404);
    expect((await get('/profissional/nao-e-uuid')).statusCode).toBe(404);
  });

  it('rejeita pagina invalida com 400', async () => {
    const resposta = await get('/busca/profissionais?pagina=0');
    expect(resposta.statusCode).toBe(400);
  });
});
