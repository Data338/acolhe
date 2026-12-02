'use client';

import { Badge, Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { formatarCentavos } from '@/lib/api';

export type AgendamentoItem = {
  id: string;
  inicio: string;
  fim: string;
  status: string;
  modalidade: string;
  preco_centavos: number;
};

type Props = {
  itens: AgendamentoItem[];
  papel: 'PACIENTE' | 'PROFISSIONAL';
  onAcao: (id: string, status: 'CONFIRMADO' | 'CANCELADO') => void;
  ocupado?: boolean;
};

export function ListaAgendamentos({ itens, papel, onAcao, ocupado = false }: Props) {
  if (itens.length === 0) {
    return <p className="py-6 text-center text-muted-foreground">Nenhum agendamento por aqui ainda.</p>;
  }
  return (
    <div className="flex flex-col gap-3">
      {itens.map((item) => (
        <Card key={item.id} className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="font-medium">
              {new Date(item.inicio).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}
            </p>
            <p className="text-sm text-muted-foreground">
              {item.modalidade === 'ONLINE' ? 'Teleconsulta' : 'Presencial'} ·{' '}
              {formatarCentavos(item.preco_centavos)}
            </p>
            <p className="text-xs text-muted-foreground">Protocolo {item.id}</p>
          </div>
          <div className="flex items-center gap-2">
            <Badge tom={item.status === 'CANCELADO' ? 'alerta' : 'neutro'}>{item.status}</Badge>
            {papel === 'PROFISSIONAL' && item.status === 'SOLICITADO' ? (
              <Button disabled={ocupado} onClick={() => onAcao(item.id, 'CONFIRMADO')}>
                Confirmar
              </Button>
            ) : null}
            {item.status === 'SOLICITADO' || item.status === 'CONFIRMADO' ? (
              <Button variante="secundario" disabled={ocupado} onClick={() => onAcao(item.id, 'CANCELADO')}>
                Cancelar
              </Button>
            ) : null}
          </div>
        </Card>
      ))}
    </div>
  );
}
