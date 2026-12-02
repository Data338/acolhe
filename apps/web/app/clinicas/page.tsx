'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Input, Select } from '@/components/ui/campo';
import { Badge, Card } from '@/components/ui/card';
import { Carregando, Erro, Vazio } from '@/components/estado';
import { buscarJson, queryString } from '@/lib/api';
import type { Clinica, Pagina } from '@/lib/tipos';

export default function ClinicasPage() {
  const [q, setQ] = useState('');
  const [uf, setUf] = useState('');
  const [atendeSus, setAtendeSus] = useState('');
  const [resultado, setResultado] = useState<Pagina<Clinica> | null>(null);
  const [erro, setErro] = useState('');
  const [carregando, setCarregando] = useState(true);

  const executar = useCallback(async (filtros: { q: string; uf: string; atendeSus: string }) => {
    setCarregando(true);
    setErro('');
    try {
      const qs = queryString({ ...filtros, atendeSus: filtros.atendeSus, porPagina: 24 });
      setResultado(await buscarJson<Pagina<Clinica>>(`/busca/clinicas${qs}`));
    } catch (e) {
      setErro(e instanceof Error ? e.message : 'Nao foi possivel listar clinicas');
    } finally {
      setCarregando(false);
    }
  }, []);

  useEffect(() => {
    void executar({ q: '', uf: '', atendeSus: '' });
  }, [executar]);

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-2xl font-semibold">Clinicas e servicos</h1>
      <Card>
        <form
          className="grid gap-3 sm:grid-cols-4"
          onSubmit={(e) => {
            e.preventDefault();
            void executar({ q, uf, atendeSus });
          }}
        >
          <Input rotulo="Nome" value={q} onChange={(e) => setQ(e.target.value)} />
          <Input rotulo="UF" maxLength={2} placeholder="AL" value={uf} onChange={(e) => setUf(e.target.value)} />
          <Select rotulo="Atendimento SUS" value={atendeSus} onChange={(e) => setAtendeSus(e.target.value)}>
            <option value="">Todos</option>
            <option value="true">Atende SUS</option>
            <option value="false">Nao atende SUS</option>
          </Select>
          <div className="flex items-end">
            <Button type="submit">Filtrar</Button>
          </div>
        </form>
      </Card>

      {carregando ? <Carregando texto="Buscando clinicas..." /> : null}
      {erro ? <Erro mensagem={erro} /> : null}
      {!carregando && resultado?.itens.length === 0 ? <Vazio texto="Nenhuma clinica encontrada." /> : null}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {resultado?.itens.map((clinica) => (
          <Card key={clinica.id} className="flex flex-col gap-2">
            <h2 className="font-semibold">{clinica.nomeFantasia ?? clinica.razaoSocial}</h2>
            <div className="flex flex-wrap gap-1">
              <Badge>{clinica.tipo.replaceAll('_', ' ').toLowerCase()}</Badge>
              {clinica.atendeSus ? <Badge tom="verificado">SUS</Badge> : null}
              {clinica.funcionamento24h ? <Badge tom="verificado">24h</Badge> : null}
            </div>
            <p className="text-sm text-muted-foreground">
              {clinica.cidade}/{clinica.uf}
            </p>
            <Link
              href={`/clinica/${clinica.id}`}
              className="mt-auto inline-flex min-h-11 items-center text-sm font-medium text-primary"
            >
              Ver detalhes
            </Link>
          </Card>
        ))}
      </div>
    </div>
  );
}
