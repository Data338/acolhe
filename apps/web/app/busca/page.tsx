import type { Metadata } from 'next';
import Link from 'next/link';
import { FiltrosBusca } from '@/components/filtros-busca';
import { obterOpcoesBusca } from '@/lib/opcoes-busca';
import {
  consultarApi, preco, rotuloTipo, texto, urlBusca,
  type Clinica, type Pagina, type ParametrosBusca, type Profissional, type ServicoSus
} from '@/lib/busca';

export const metadata: Metadata = { title: 'Resultados da busca' };

type Aba = 'profissionais' | 'clinicas' | 'sus';
type Props = { searchParams: Promise<ParametrosBusca> };

const MODALIDADES: Record<string, string> = { PRESENCIAL: 'Presencial', ONLINE: 'Online', HIBRIDO: 'Híbrido' };
const nomeServico = (tipo: string) =>
  ({
    CAPS_I: 'CAPS I', CAPS_II: 'CAPS II', CAPS_III: 'CAPS III', CAPS_AD: 'CAPS AD',
    CAPS_AD_III: 'CAPS AD III', CAPS_I_INFANTIL: 'CAPS i infantil', UBS: 'UBS', UPA: 'UPA',
    CLINICA_PRIVADA: 'clínica privada', CLINICA_POPULAR: 'clínica popular', CONSULTORIO: 'consultório'
  })[tipo] ?? tipo.replaceAll('_', ' ').toLowerCase();

export default async function Busca({ searchParams }: Props) {
  const parametros = await searchParams;
  const informada = texto(parametros, 'aba');
  const aba: Aba = ['profissionais', 'clinicas', 'sus'].includes(informada)
    ? (informada as Aba)
    : texto(parametros, 'tipo').toUpperCase() === 'CAPS' ? 'sus' : 'profissionais';
  const pagina = Math.max(1, Number.parseInt(texto(parametros, 'pagina') || '1', 10) || 1);
  const opcoes = await obterOpcoesBusca();

  let profissionais: Pagina<Profissional> | null = null;
  let clinicas: Pagina<Clinica> | null = null;
  let servicos: ServicoSus[] | null = null;
  let erro = false;

  try {
    if (aba === 'profissionais') {
      const precoMax = Number(texto(parametros, 'precoMax').replace(',', '.'));
      profissionais = await consultarApi<Pagina<Profissional>>('/busca/profissionais', {
        q: texto(parametros, 'q'),
        especialidade: texto(parametros, 'especialidade'),
        modalidade: texto(parametros, 'modalidade'),
        cidade: texto(parametros, 'cidade'),
        uf: texto(parametros, 'uf').toUpperCase(),
        convenio: texto(parametros, 'convenio'),
        financiamento: texto(parametros, 'financiamento'),
        precoMaxCentavos: Number.isFinite(precoMax) && precoMax > 0 ? String(Math.round(precoMax * 100)) : '',
        ordenar: texto(parametros, 'ordenar') === 'preco' ? 'preco' : 'nome',
        pagina: String(pagina),
        porPagina: '20'
      });
    } else if (aba === 'clinicas') {
      clinicas = await consultarApi<Pagina<Clinica>>('/busca/clinicas', {
        q: texto(parametros, 'q'), cidade: texto(parametros, 'cidade'),
        uf: texto(parametros, 'uf').toUpperCase(), tipo: texto(parametros, 'tipo').toUpperCase(),
        pagina: String(pagina), porPagina: '20'
      });
    } else {
      servicos = await consultarApi<ServicoSus[]>('/sus/estabelecimentos', {
        cidade: texto(parametros, 'cidade'), uf: texto(parametros, 'uf').toUpperCase(),
        tipo: texto(parametros, 'tipo').toUpperCase(), somente24h: texto(parametros, 'somente24h')
      });
    }
  } catch {
    erro = true;
  }

  const total = profissionais?.total ?? clinicas?.total ?? servicos?.length ?? 0;
  const porPagina = profissionais?.porPagina ?? clinicas?.porPagina ?? 20;
  const paginas = Math.max(1, Math.ceil(total / porPagina));

  return (
    <div className="mx-auto w-full max-w-[1120px] px-6 py-10 lg:px-12 lg:py-14">
      <h1 className="font-display text-[30px] font-semibold tracking-[-0.02em] sm:text-[32px]">Resultados da busca</h1>
      <p className="mt-2 text-grafite">
        {erro ? 'Não foi possível concluir a consulta.' : `${total} ${total === 1 ? 'resultado' : 'resultados'} · sem ordem promocional`}
      </p>

      <nav aria-label="Tipo de resultado" className="mt-6 overflow-x-auto border-b border-borda">
        <ul className="flex min-w-max gap-6">
          {(['profissionais', 'clinicas', 'sus'] as const).map((item) => (
            <li key={item}>
              <Link
                href={`/busca?aba=${item}`}
                aria-current={aba === item ? 'page' : undefined}
                className={`inline-flex min-h-12 items-center border-b-2 font-medium ${aba === item ? 'border-terracota text-tinta' : 'border-transparent text-grafite'}`}
              >
                {item === 'sus' ? 'SUS' : item[0].toUpperCase() + item.slice(1)}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="mt-8 grid gap-10 md:grid-cols-12">
        <aside className="md:col-span-3">
          <h2 className="mb-4 text-[18px] font-semibold">Filtros</h2>
          <FiltrosBusca aba={aba} parametros={parametros} opcoes={opcoes} />
        </aside>

        <section className="md:col-span-9" aria-live="polite" aria-busy="false">
          {aba === 'sus' && (
            <p className="mb-5 border-l-2 border-verde pl-3 text-[14px] text-grafite">
              Diretório de serviços; não reserva vaga nem garante atendimento imediato.
            </p>
          )}
          {erro ? (
            <div role="alert" className="border-l-2 border-vermelho pl-4">
              <h2 className="font-semibold">Não foi possível carregar os resultados.</h2>
              <p className="mt-2 text-grafite">Seus filtros foram preservados.</p>
              <Link href={urlBusca(parametros, {})} className="mt-3 inline-flex min-h-11 items-center font-semibold text-terracota">Tentar de novo</Link>
            </div>
          ) : total === 0 ? (
            <div className="border-t border-borda py-8">
              <h2 className="text-[20px] font-semibold">Nenhum resultado com estes filtros.</h2>
              <Link href={`/busca?aba=${aba}`} className="mt-3 inline-flex min-h-11 items-center font-semibold text-terracota">Limpar filtros</Link>
            </div>
          ) : (
            <ul className="border-t border-borda">
              {profissionais?.itens.map((profissional) => (
                <li key={profissional.id} className="border-b border-borda py-6">
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <h2 className="text-[20px] font-semibold">
                      <Link href={`/profissional/${profissional.id}`}>{profissional.nomePublico}</Link>
                    </h2>
                    <Link href="/confiavel" className="text-[13px] font-semibold text-verde">✓ Registro verificado</Link>
                  </div>
                  <p className="mt-1 text-[15px] text-grafite">
                    {rotuloTipo(profissional.tipo)}
                    {profissional.tipoConselho && ` · ${profissional.tipoConselho} ${profissional.numeroRegistro ?? ''}${profissional.ufRegistro ? `/${profissional.ufRegistro}` : ''}`}
                  </p>
                  <p className="mt-3">{profissional.especialidades.join(' · ')}</p>
                  <p className="mt-1 text-[15px] text-grafite">
                    {profissional.modalidades.map((item) => MODALIDADES[item] ?? item).join(' · ')}
                    {profissional.cidade && ` · ${profissional.cidade}/${profissional.cidadeUf}`}
                  </p>
                  <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[15px]">
                    <span className="font-semibold">{preco(profissional.precoMinCentavos)}</span>
                    {profissional.mediaAvaliacoes !== null && (
                      <span className="text-grafite">{profissional.mediaAvaliacoes.toLocaleString('pt-BR', { maximumFractionDigits: 2 })} ({profissional.qtdAvaliacoes} avaliações)</span>
                    )}
                  </div>
                </li>
              ))}
              {clinicas?.itens.map((clinica) => (
                <li key={clinica.id} className="border-b border-borda py-6">
                  <h2 className="text-[20px] font-semibold">{clinica.nomeFantasia ?? clinica.razaoSocial}</h2>
                  <p className="mt-1 text-[15px] text-grafite">{nomeServico(clinica.tipo)} · {clinica.cidade}/{clinica.uf}</p>
                  <p className="mt-3 text-[15px]">{clinica.atendeSus ? 'Atende SUS' : 'Serviço particular'}{clinica.funcionamento24h ? ' · 24 horas' : ''}</p>
                </li>
              ))}
              {servicos?.map((servico) => (
                <li key={servico.id} className="border-b border-borda py-6">
                  <h2 className="text-[20px] font-semibold">{servico.nomeFantasia ?? servico.razaoSocial}</h2>
                  <p className="mt-1 text-[15px] text-grafite">{nomeServico(servico.tipo)} · {servico.cidade}/{servico.uf}</p>
                  <p className="mt-3 text-[15px]">CNES {servico.cnes}{servico.funcionamento24h ? ' · 24 horas' : ''}</p>
                  <p className="mt-1 text-[13px] text-grafite-claro">
                    Fonte {servico.fonte} · {servico.dataAtualizacao
                      ? `atualizado em ${new Date(servico.dataAtualizacao).toLocaleDateString('pt-BR', { timeZone: 'UTC' })}`
                      : 'data de atualização não informada'}
                  </p>
                </li>
              ))}
            </ul>
          )}

          {!erro && aba !== 'sus' && paginas > 1 && (
            <nav aria-label="Paginação" className="mt-6 flex items-center justify-between gap-4 text-[15px]">
              {pagina > 1 ? <Link className="inline-flex min-h-11 items-center" href={urlBusca(parametros, { pagina: String(pagina - 1) })}>‹ Anterior</Link> : <span />}
              <span>Página {pagina} de {paginas}</span>
              {pagina < paginas ? <Link className="inline-flex min-h-11 items-center" href={urlBusca(parametros, { pagina: String(pagina + 1) })}>Próxima ›</Link> : <span />}
            </nav>
          )}
        </section>
      </div>
    </div>
  );
}
