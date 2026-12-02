'use client';

import { useId, type InputHTMLAttributes, type SelectHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';

const ESTILO_CAMPO =
  'min-h-11 w-full rounded-xl border bg-card px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground';

type PropsInput = InputHTMLAttributes<HTMLInputElement> & { rotulo: string; dica?: string };

export function Input({ rotulo, dica, className, id, ...props }: PropsInput) {
  const gerado = useId();
  const campoId = id ?? gerado;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={campoId} className="text-sm font-medium">
        {rotulo}
      </label>
      <input id={campoId} className={cn(ESTILO_CAMPO, className)} {...props} />
      {dica ? <p className="text-xs text-muted-foreground">{dica}</p> : null}
    </div>
  );
}

type PropsSelect = SelectHTMLAttributes<HTMLSelectElement> & { rotulo: string };

export function Select({ rotulo, className, id, children, ...props }: PropsSelect) {
  const gerado = useId();
  const campoId = id ?? gerado;
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={campoId} className="text-sm font-medium">
        {rotulo}
      </label>
      <select id={campoId} className={cn(ESTILO_CAMPO, className)} {...props}>
        {children}
      </select>
    </div>
  );
}
