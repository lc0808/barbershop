import type { ReactNode } from 'react';

/** Campo com rótulo acima (ligado pelo id) e dica opcional abaixo, com id `${id}-hint` para o aria-describedby. */
export function Field({
  id,
  label,
  hint,
  children,
}: {
  id: string;
  label: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="grid min-w-0 content-start gap-2">
      <label htmlFor={id} className="text-sm font-semibold">
        {label}
      </label>
      {children}
      {hint && (
        <p id={`${id}-hint`} className="m-0 text-[14px] text-muted">
          {hint}
        </p>
      )}
    </div>
  );
}

/** Caixa de marcar com o texto clicável, no tamanho de toque do painel. */
export function CheckOption({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex min-h-12 min-w-0 cursor-pointer items-center gap-3 rounded-[10px] border border-line px-4 has-checked:border-brand">
      <input
        type="checkbox"
        checked={checked}
        onChange={(event) => onChange(event.target.checked)}
        className="size-5 shrink-0 accent-[var(--color-brand)]"
      />
      <span className="min-w-0 text-[15px]">{label}</span>
    </label>
  );
}

/** Grupo de caixas de marcar com legenda e dica. */
export function CheckGroup({
  legend,
  hint,
  children,
}: {
  legend: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <fieldset className="m-0 grid min-w-0 gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-sm font-semibold">{legend}</legend>
      {hint && <p className="m-0 text-[14px] text-muted">{hint}</p>}
      <div className="grid gap-2 sm:grid-cols-2">{children}</div>
    </fieldset>
  );
}
