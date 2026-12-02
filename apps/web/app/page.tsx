import Link from 'next/link';
import { Card } from '@/components/ui/card';
import { FormBusca } from '@/components/form-busca';

const ATALHOS = [
  { href: '/busca?q=psicologo', titulo: 'Psicologo', texto: 'Psicoterapia com registro CRP verificado.' },
  { href: '/busca?q=psiquiatra', titulo: 'Psiquiatra', texto: 'Avaliacao medica com CRM e RQE.' },
  { href: '/busca?atendeSus=true', titulo: 'CAPS e rede SUS', texto: 'Servicos publicos de saude mental.' }
];

export default function Home() {
  return (
    <div className="flex flex-col gap-10">
      <section className="flex flex-col gap-5 py-6">
        <h1 className="max-w-2xl text-3xl font-semibold tracking-tight sm:text-4xl">
          Encontre um profissional de saude mental com registro verificado
        </h1>
        <p className="max-w-2xl text-muted-foreground">
          Busque por especialidade, cidade, preco e convenio. Voce ve quem atende, quanto cobra e como
          agendar — sem letra miuda e sem ranking pago.
        </p>
        <Card className="max-w-3xl">
          <FormBusca />
        </Card>
      </section>

      <section aria-labelledby="atalhos" className="grid gap-4 sm:grid-cols-3">
        <h2 id="atalhos" className="sr-only">
          Atalhos de busca
        </h2>
        {ATALHOS.map((atalho) => (
          <Link key={atalho.href} href={atalho.href}>
            <Card className="h-full transition-colors hover:border-primary">
              <h3 className="font-medium text-primary-hover">{atalho.titulo}</h3>
              <p className="text-sm text-muted-foreground">{atalho.texto}</p>
            </Card>
          </Link>
        ))}
      </section>

      <section aria-labelledby="selo" className="max-w-3xl">
        <h2 id="selo" className="text-xl font-semibold">
          O que significa o selo de registro verificado
        </h2>
        <p className="text-muted-foreground">
          Exibimos apenas profissionais com registro ativo no conselho competente (CRP para psicologos,
          CRM com RQE para psiquiatras). A verificacao confirma habilitacao legal para atender — nao e
          promessa de resultado nem avaliacao de qualidade.
        </p>
      </section>

      <section className="rounded-xl border border-danger bg-warning-bg p-5">
        <h2 className="font-semibold text-danger">Em crise, nao espere uma resposta da plataforma</h2>
        <p className="text-sm">
          Ligue <a className="font-medium" href="tel:188">188 (CVV, 24h)</a> ou{' '}
          <a className="font-medium" href="tel:192">192 (SAMU)</a>.{' '}
          <Link className="font-medium text-primary" href="/crise">
            Ver todas as orientacoes
          </Link>
        </p>
      </section>
    </div>
  );
}
