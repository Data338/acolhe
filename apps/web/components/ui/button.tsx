import type { ButtonHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

export type VarianteBotao = 'primario' | 'secundario' | 'fantasma' | 'perigo';

const VARIANTES: Record<VarianteBotao, string> = {
  primario: 'bg-primary text-primary-foreground hover:bg-primary-hover',
  secundario: 'bg-card text-foreground border hover:bg-muted',
  fantasma: 'text-primary hover:bg-muted',
  perigo: 'bg-danger text-white hover:opacity-90'
};

type Props = ButtonHTMLAttributes<HTMLButtonElement> & { variante?: VarianteBotao };

export function Button({ variante = 'primario', className, type = 'button', ...props }: Props) {
  return (
    <button
      type={type}
      className={cn(
        'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50',
        VARIANTES[variante],
        className
      )}
      {...props}
    />
  );
}
