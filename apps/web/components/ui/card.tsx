import type { HTMLAttributes, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export function Card({ className, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <div
      className={cn('rounded-xl border bg-card p-5 shadow-[0_1px_2px_rgba(28,25,23,0.04)]', className)}
      {...props}
    />
  );
}

export type TomBadge = 'neutro' | 'verificado' | 'alerta';

const TONS: Record<TomBadge, string> = {
  neutro: 'bg-muted text-muted-foreground',
  verificado: 'bg-primary/10 text-primary-hover',
  alerta: 'bg-warning-bg text-[#9a3412]'
};

export function Badge({ tom = 'neutro', children }: { tom?: TomBadge; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium', TONS[tom])}>
      {children}
    </span>
  );
}
