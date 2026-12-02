'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/campo';
import { Badge, Card } from '@/components/ui/card';
import { Carregando, Erro, SeloVerificado, Vazio } from '@/components/estado';
import { buscarJson, formatarCentavos, queryString } from '@/lib/api';
import type { Pagina, ProfissionalBusca } from '@/lib/tipos';

type Filtros = {
  q: string;
  especialidade: string;
  cidade: string;
  modalidade: string;
  financiamento: string;
  precoMaxReais: string;
  notaMin: string;
  ordenar: string;
};

const VAZIO: Filtros = {
  q: '',
  especialidade: '',
  cidade: '',
  modalidade: '',
  financiamento: '',
  precoMaxReais: '',
  notaMin: '',
  ordenar: 'nome'
};

export function BuscaClient() {
  const params = useSearchParams();
  const [filtros, setFiltros] = useState<Filtros>({
    ...VAZIO,
    q: params.get('q') ?? '',
    especialidade: params.get('especialidade') ?? '',
    cidade: params.get('cidade') ?? ''
  });
  const [pagina, setPagina] = useState(1);
  const [resultado, setResultado] = useState<Pagina<ProfissionalBusca> | null>(null);
  const [carregando, setCarregando] = useState(true);
  const [erro, setErro] = useState('');

  const executar = useCallback(
    async (alvo: Filtros, paginaAlvo: number) => {
      setCarregando(true);
      setErro('');
      try {
        const preco = Number(alvo.precoMaxReais);
        const qs = queryString({
          q: alvo.q,
          especialidade: alvo.especialidade,
          cidade: alvo.cidade,
          modalidade: alvo.modalidade,
          financiamento: alvo.financiamento,
          precoMaxCentavos: alvo.precoMaxReais && preco > 0 ? Math.round(preco * 100) : undefined,
          notaMin: alvo.notaMin,
          ordenar: alvo.ordenar,
          pagina: paginaAlvo,
          porPagina: 9
        });
        setResultado(await buscarJson<Pagina<ProfissionalBusca>>(`/busca/profissionais${qs}`));
      } catch (e) {
        setErro(e instanceof Error ? e.message : 'Nao foi possivel buscar agora');
        setResultado(null);
      } finally {
        setCarregando(false);
      }
    },
    []
  );

  useEffect(() => {
    void executar(filtros, pagina);
    // Busca inicial com os parametros da URL; as demais passam pelo botao Aplicar.
  }, [pagina]);

  const atualizar = (campo: keyof Filtros, valor: string) =>
    setFiltros((atual) => ({ ...atual, [campo]: valor }));

  const totalPaginas = resultado ? Math.max(1, Math.ceil(resultado.total / resultado.porPagina)) : 1;

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Buscar profissionais</h1>

      <Card>
        <form
          className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            setPagina(1);
            void executar(filtros, 1);
          }}
        >
          <Input rotulo="Nome" value={filtros.q} onChange={(e) => atualizar('q', e.target.value)} />
          <Input
            rotulo="Especialidade"
            value={filtros.especialidade}
            onChange={(e) => atualizar('especialidade', e.target.value)}
          />
          <Input rotulo="Cidade" value={filtros.cidade} onChange={(e) => atualizar('cidade', e.target.value)} />
          <Select rotulo="Modalidade" value={filtros.modalidade} onChange={(e) => atualizar('modalidade', e.target.value)}>
            <option value="">Todas</option>
            <option value="ONLINE">Online</option>
            <option value="PRESENCIAL">Presencial</option>
          </Select>
          <Select
            rotulo="Financiamento"
            value={filtros.financiamento}
            onChange={(e) => atualizar('financiamento', e.target.value)}
          >
            <option value="">Todos</option>
            <option value="PARTICULAR">Particular</option>
            <option value="CONVENIO">Convenio</option>
          </Select>
          <Input
            rotulo="Preco maximo (R$)"
            inputMode="decimal"
            placeholder="200"
            value={filtros.precoMaxReais}
            onChange={(e) => atualizar('precoMaxReais', e.target.value)}
          />
          <Select rotulo="Avaliacao minima" value={filtros.notaMin} onChange={(e) => atualizar('notaMin', e.target.value)}>
            <option value="">Qualquer</option>
            <option value="3">3+</option>
            <option value="4">4+</option>
            <option value="4.5">4,5+</option>
          </Select>
          <Select rotulo="Ordenar por" value={filtros.ordenar} onChange={(e) => atualizar('ordenar', e.target.value)}>
            <option value="nome">Nome (A-Z)</option>
            <option value="preco">Menor preco</option>
          </Select>
          <div className="sm:col-span-2 lg:col-span-4">
            <Button type="submit">Aplicar filtros</Button>
          </div>
        </form>
      </Card>

      {carregando ? <Carregando texto="Buscando profissionais..." /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {!carregando && resultado && resultado.itens.length === 0 ? (
        <Vazio texto="Nenhum profissional encontrado com esses filtros. Tente ampliar a busca." />
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {resultado?.itens.map((profissional) => (
          <Card key={profissional.id} className="flex flex-col gap-2">
            <div className="flex items-start justify-between gap-2">
              <h2 className="font-semibold">{profissional.nomePublico}</h2>
              <SeloVerificado />
            </div>
            <p className="text-sm text-muted-foreground">
              {profissional.tipoConselho} {profissional.numeroRegistro}
              {profissional.ufRegistro ? `/${profissional.ufRegistro}` : ''}
              {profissional.rqe ? ` · RQE ${profissional.rqe}` : ''}
            </p>
            <div className="flex flex-wrap gap-1">
              {profissional.especialidades.map((e) => (
                <Badge key={e}>{e}</Badge>
              ))}
              {profissional.modalidades.map((m) => (
                <Badge key={m}>{m === 'ONLINE' ? 'Online' : 'Presencial'}</Badge>
              ))}
            </div>
            {profissional.cidade ? (
              <p className="text-sm text-muted-foreground">
                {profissional.cidade}
                {profissional.cidadeUf ? `/${profissional.cidadeUf}` : ''}
              </p>
            ) : null}
            <p className="text-sm">A partir de {formatarCentavos(profissional.precoMinCentavos)}</p>
            {profissional.qtdAvaliacoes >= 3 && profissional.mediaAvaliacoes !== null ? (
              <p className="text-sm">Avaliacao media {profissional.mediaAvaliacoes.toFixed(1)} ({profissional.qtdAvaliacoes})</p>
            ) : null}
            <Link
              href={`/profissional/${profissional.id}`}
              className="mt-auto inline-flex min-h-11 items-center text-sm font-medium text-primary"
            >
              Ver perfil e horarios
            </Link>
          </Card>
        ))}
      </div>

      {resultado && resultado.total > 0 ? (
        <div className="flex items-center justify-between">
          <Button
            variante="secundario"
            disabled={pagina <= 1}
            onClick={() => setPagina((p) => Math.max(1, p - 1))}
          >
            Anterior
          </Button>
          <p className="text-sm text-muted-foreground">
            Pagina {pagina} de {totalPaginas} · {resultado.total} profissionais
          </p>
          <Button
            variante="secundario"
            disabled={pagina >= totalPaginas}
            onClick={() => setPagina((p) => p + 1)}
          >
            Proxima
          </Button>
        </div>
      ) : null}
    </div>
  );
}
