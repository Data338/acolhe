import type { Metadata } from 'next';
import { Card } from '@/components/ui/card';

export const metadata: Metadata = { title: 'Precisa de ajuda agora? | Acolhe' };

const CONTATOS = [
  {
    nome: 'CVV — Centro de Valorizacao da Vida',
    numero: '188',
    detalhe: 'Apoio emocional e prevencao do suicidio, 24 horas, todos os dias. Ligacao gratuita.',
    extra: 'Chat e e-mail em cvv.org.br'
  },
  {
    nome: 'SAMU — Servico de Atendimento Movel de Urgencia',
    numero: '192',
    detalhe: 'Emergencias medicas, inclusive risco a vida ou a terceiros. 24 horas, gratuito.',
    extra: 'Em risco imediato, nao aguarde retorno de mensagens.'
  }
];

/**
 * Conteudo 100% estatico por decisao de produto (PRD §9 "Crise"): nao depende de
 * login, banco, localizacao ou diretorio — precisa abrir mesmo com a API fora do ar.
 */
export default function Crise() {
  return (
    <div className="flex max-w-3xl flex-col gap-6">
      <h1 className="text-3xl font-semibold">Se voce esta em crise, procure ajuda agora</h1>
      <p className="text-muted-foreground">
        Voce nao precisa de cadastro para usar esta pagina. Estes canais sao publicos, gratuitos e nao
        dependem do Acolhe.
      </p>

      {CONTATOS.map((contato) => (
        <Card key={contato.numero}>
          <h2 className="text-xl font-semibold">{contato.nome}</h2>
          <p className="my-2">
            <a
              href={`tel:${contato.numero}`}
              className="inline-flex min-h-11 items-center rounded-xl bg-primary px-6 text-2xl font-semibold text-primary-foreground"
            >
              Ligar {contato.numero}
            </a>
          </p>
          <p>{contato.detalhe}</p>
          <p className="text-sm text-muted-foreground">{contato.extra}</p>
        </Card>
      ))}

      <Card>
        <h2 className="text-xl font-semibold">CAPS — Centro de Atencao Psicossocial</h2>
        <p>
          O CAPS e o servico publico de saude mental do SUS e funciona com atendimento 24h em muitas
          cidades. Procure a unidade mais proxima no endereco da prefeitura da sua cidade ou ligue para
          o SAMU (192) e peca orientacao sobre a unidade de referencia.
        </p>
      </Card>

      <Card>
        <h2 className="text-xl font-semibold">Se for por outra pessoa</h2>
        <p>
          Fique com ela, retire objetos que possam causar ferimentos e ligue para os canais acima. Nao
          prometa sigilo e nao tente resolver sozinho uma situacao de risco.
        </p>
      </Card>
    </div>
  );
}
