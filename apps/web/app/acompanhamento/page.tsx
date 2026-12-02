import Link from 'next/link';
import { Card } from '@/components/ui/card';

export const metadata = { title: 'Acompanhamento | Acolhe' };

const PREVISTO = [
  'Relato do cotidiano pelo paciente, com finalidade de uso bem definida.',
  'Resumo assistido por IA sempre como RASCUNHO: a IA nao diagnostica, nao faz triagem e nao aconselha.',
  'Aprovar, editar ou rejeitar cada resumo antes de qualquer compartilhamento.',
  'Conceder e revogar acesso do profissional, com leitura auditada e falha fechada.'
];

/**
 * Tela prevista no PRD §9 (RF012/RF013). O backend desta fase (F5) ainda nao
 * existe; em vez de simular dados, a pagina explica o contrato e aponta o que ja
 * funciona hoje. Sem fetch, sem mock.
 */
export default function AcompanhamentoPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Acompanhamento entre consultas</h1>
      <Card>
        <h2 className="font-semibold">Em implementacao (fase F5 da API)</h2>
        <p className="text-sm text-muted-foreground">
          Esta area ainda nao esta conectada ao backend. Preferimos nao exibir dados de exemplo para
          nao sugerir uma funcionalidade que nao esta ativa.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {PREVISTO.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
      <p className="text-sm">
        Ja disponivel: <Link className="font-medium text-primary" href="/painel">suas consultas</Link> e{' '}
        <Link className="font-medium text-primary" href="/busca">busca de profissionais</Link>.
      </p>
    </div>
  );
}
