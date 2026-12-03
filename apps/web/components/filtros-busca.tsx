import Link from 'next/link';
import type { OpcoesBusca } from '@acolhe/shared';
import { texto, type ParametrosBusca } from '@/lib/busca';

const campo = 'min-h-11 w-full rounded-md border border-borda bg-branco px-3 text-[15px] text-tinta';
const rotulo = 'mb-1.5 block text-[14px] font-medium text-grafite';

export function FiltrosBusca({ aba, parametros, opcoes }: {
  aba: string;
  parametros: ParametrosBusca;
  opcoes: OpcoesBusca;
}) {
  const valor = (chave: string) => texto(parametros, chave);
  return (
    <form action="/busca" method="get" className="space-y-4" aria-label="Filtros da busca">
      <input type="hidden" name="aba" value={aba} />
      {aba !== 'sus' && (
        <div>
          <label htmlFor="q" className={rotulo}>Nome ou termo</label>
          <input id="q" name="q" defaultValue={valor('q')} maxLength={120} className={campo} />
        </div>
      )}
      {aba === 'profissionais' && (
        <>
          <div>
            <label htmlFor="especialidade" className={rotulo}>Especialidade</label>
            <select id="especialidade" name="especialidade" defaultValue={valor('especialidade')} className={campo}>
              <option value="">Todas</option>
              {opcoes.especialidades.map((item) => <option key={item} value={item}>{item}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="modalidade" className={rotulo}>Modalidade</label>
            <select id="modalidade" name="modalidade" defaultValue={valor('modalidade')} className={campo}>
              <option value="">Todas</option>
              <option value="PRESENCIAL">Presencial</option>
              <option value="ONLINE">Online</option>
              <option value="HIBRIDO">Híbrido</option>
            </select>
          </div>
        </>
      )}
      <div className="grid grid-cols-[1fr_76px] gap-3">
        <div>
          <label htmlFor="cidade" className={rotulo}>Cidade</label>
          <input id="cidade" name="cidade" defaultValue={valor('cidade')} maxLength={120} className={campo} />
        </div>
        <div>
          <label htmlFor="uf" className={rotulo}>UF</label>
          <input id="uf" name="uf" defaultValue={valor('uf')} maxLength={2} pattern="[A-Za-z]{2}" className={`${campo} uppercase`} />
        </div>
      </div>
      {aba !== 'profissionais' && (
        <div>
          <label htmlFor="tipo" className={rotulo}>Tipo de serviço</label>
          <input id="tipo" name="tipo" defaultValue={valor('tipo')} placeholder={aba === 'sus' ? 'CAPS, UBS…' : 'Clínica'} className={campo} />
        </div>
      )}
      {aba === 'profissionais' && (
        <>
          <div>
            <label htmlFor="precoMax" className={rotulo}>Preço máximo por sessão (R$)</label>
            <input id="precoMax" name="precoMax" defaultValue={valor('precoMax')} inputMode="decimal" placeholder="Ex.: 200" className={campo} />
          </div>
          <div>
            <label htmlFor="convenio" className={rotulo}>Convênio</label>
            <input id="convenio" name="convenio" defaultValue={valor('convenio')} maxLength={120} className={campo} />
          </div>
          <div>
            <label htmlFor="financiamento" className={rotulo}>Financiamento</label>
            <select id="financiamento" name="financiamento" defaultValue={valor('financiamento')} className={campo}>
              <option value="">Todos</option>
              <option value="PARTICULAR">Particular</option>
              <option value="CONVENIO">Convênio</option>
              <option value="SUS">SUS</option>
              <option value="FILANTROPICO">Filantrópico</option>
              <option value="SOCIAL">Social</option>
            </select>
          </div>
          <div>
            <label htmlFor="ordenar" className={rotulo}>Ordenar por</label>
            <select id="ordenar" name="ordenar" defaultValue={valor('ordenar') || 'nome'} className={campo}>
              <option value="nome">Nome</option>
              <option value="preco">Menor preço</option>
            </select>
          </div>
        </>
      )}
      {aba === 'sus' && (
        <label className="flex min-h-11 items-center gap-3 text-[15px] text-grafite">
          <input type="checkbox" name="somente24h" value="true" defaultChecked={valor('somente24h') === 'true'} className="size-5" />
          Funciona 24 horas
        </label>
      )}
      <div className="flex items-center gap-4 pt-1">
        <button type="submit" className="min-h-11 rounded-md bg-terracota px-5 font-semibold text-white hover:bg-terracota-forte">
          Aplicar
        </button>
        <Link href={`/busca?aba=${aba}`} className="inline-flex min-h-11 items-center font-medium text-grafite">Limpar</Link>
      </div>
    </form>
  );
}
