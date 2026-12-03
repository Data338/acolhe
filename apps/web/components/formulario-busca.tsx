'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import type { OpcoesBusca } from '@acolhe/shared';

const ROTULOS_MODALIDADE: Record<string, string> = {
  PRESENCIAL: 'Presencial',
  ONLINE: 'Online',
  HIBRIDO: 'Híbrido'
};

export function FormularioBusca({ opcoes }: { opcoes: OpcoesBusca }) {
  const router = useRouter();
  const [enviando, setEnviando] = useState(false);

  function buscar(evento: FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    const parametros = new URLSearchParams();
    for (const campo of ['q', 'especialidade', 'modalidade', 'cidade']) {
      const valor = String(dados.get(campo) ?? '').trim();
      if (valor) parametros.set(campo, valor);
    }
    setEnviando(true);
    const consulta = parametros.toString();
    router.push(consulta ? `/busca?${consulta}` : '/busca');
  }

  return (
    <form
      aria-label="Buscar profissionais"
      onSubmit={buscar}
      className="grid grid-cols-1 gap-4 rounded-lg border border-borda bg-branco p-4 shadow-[0_1px_0_rgba(28,25,23,0.03)] sm:p-5 md:grid-cols-12"
    >
      <div className="order-2 overflow-x-auto md:order-1 md:col-span-12 md:overflow-visible">
        <div className="grid min-w-[540px] grid-cols-3 gap-3 md:min-w-0">
          <label className="sr-only" htmlFor="especialidade">Especialidade</label>
          <select
            id="especialidade"
            name="especialidade"
            defaultValue=""
            className="min-h-11 rounded-md border border-borda bg-casca px-3 text-[15px] text-tinta"
          >
            <option value="">Especialidade</option>
            {opcoes.especialidades.map((especialidade) => (
              <option key={especialidade} value={especialidade}>{especialidade}</option>
            ))}
          </select>

          <label className="sr-only" htmlFor="modalidade">Modalidade</label>
          <select
            id="modalidade"
            name="modalidade"
            defaultValue=""
            className="min-h-11 rounded-md border border-borda bg-casca px-3 text-[15px] text-tinta"
          >
            <option value="">Modalidade</option>
            {opcoes.modalidades.map((modalidade) => (
              <option key={modalidade} value={modalidade}>
                {ROTULOS_MODALIDADE[modalidade] ?? modalidade}
              </option>
            ))}
          </select>

          <label className="sr-only" htmlFor="cidade">Cidade</label>
          <select
            id="cidade"
            name="cidade"
            defaultValue=""
            className="min-h-11 rounded-md border border-borda bg-casca px-3 text-[15px] text-tinta"
          >
            <option value="">Cidade</option>
            {opcoes.cidades.map((cidade) => (
              <option key={`${cidade.nome}-${cidade.uf}`} value={cidade.nome}>
                {cidade.nome} · {cidade.uf}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="relative order-1 md:order-2 md:col-span-8">
        <label className="sr-only" htmlFor="q">Nome, especialidade ou o que você procura</label>
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-grafite-claro"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          <circle cx="11" cy="11" r="6.5" />
          <path d="m16 16 4 4" strokeLinecap="round" />
        </svg>
        <input
          id="q"
          name="q"
          type="search"
          minLength={2}
          maxLength={120}
          placeholder="Nome, especialidade ou o que você procura"
          className="min-h-[54px] w-full rounded-md border border-borda bg-casca pl-12 pr-4 text-[18px] text-tinta placeholder:text-grafite-claro"
        />
      </div>

      <button
        type="submit"
        disabled={enviando}
        className="order-3 flex min-h-[50px] items-center justify-center gap-2 rounded-md bg-terracota px-5 text-[16px] font-semibold text-white transition-colors hover:bg-terracota-forte disabled:cursor-wait disabled:opacity-70 md:col-span-4"
      >
        {enviando ? 'Buscando…' : 'Buscar'}
        {!enviando && <span aria-hidden="true">→</span>}
      </button>
    </form>
  );
}
