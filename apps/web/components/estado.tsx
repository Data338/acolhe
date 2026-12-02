import { Badge } from '@/components/ui/card';

export function Carregando({ texto = 'Carregando...' }: { texto?: string }) {
  return (
    <p role="status" className="py-8 text-center text-muted-foreground">
      {texto}
    </p>
  );
}

export function Erro({ mensagem }: { mensagem: string }) {
  return (
    <p role="alert" className="rounded-xl border border-danger bg-warning-bg p-4 text-sm text-danger">
      {mensagem}
    </p>
  );
}

export function Vazio({ texto }: { texto: string }) {
  return <p className="py-8 text-center text-muted-foreground">{texto}</p>;
}

export function SeloVerificado() {
  return <Badge tom="verificado">Registro verificado</Badge>;
}
