import { Card } from '@/components/ui/card';

export const metadata = { title: 'Administracao | Acolhe' };

const PREVISTO = [
  'Fila de verificacao de registros profissionais (CRP/CRM/RQE e evidencias).',
  'Moderacao de avaliacoes: apenas estrelas anonimas, sem texto publico e sem ranking.',
  'Catalogo de especialidades, operadoras e servicos SUS (diretorio read-only).',
  'Trilha de auditoria de leituras sensiveis, em conexao separada com a role acolhe_admin.'
];

/** Painel administrativo do PRD §9. Depende da fase F6 da API; sem dados simulados. */
export default function AdminPage() {
  return (
    <div className="flex max-w-2xl flex-col gap-6">
      <h1 className="text-2xl font-semibold">Administracao</h1>
      <Card>
        <h2 className="font-semibold">Em implementacao (fase F6 da API)</h2>
        <p className="text-sm text-muted-foreground">
          O acesso administrativo exige conexao com role propria e autorizacao no banco, nao apenas uma
          tela protegida. Ate la, esta rota serve apenas para documentar o escopo previsto.
        </p>
        <ul className="mt-3 list-disc space-y-1 pl-5 text-sm">
          {PREVISTO.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
